"""Sakshaat AI LiveKit Voice Agent Worker.

Implements LiveKit Agents 1.x explicit dispatch handling, session validation
against Express backend S2S APIs, candidate consent enforcement, and room lifecycle.
"""

from __future__ import annotations

import asyncio
import json
import logging
import sys
import uuid
from typing import Optional

from livekit import rtc
from livekit.agents import (
    Agent,
    AgentSession,
    AutoSubscribe,
    JobContext,
    JobRequest,
    WorkerOptions,
    cli,
)

from .config import Settings, get_settings
from .models import DispatchMetadata, InternalSessionContext, TranscriptTurnPayload
from .prompts import create_persona_prompt
from .providers import (
    ConfigurationError,
    create_llm,
    create_stt,
    create_tts,
    create_vad,
    inspect_providers,
)
from .session_client import (
    BackendError,
    BackendSessionClient,
    SessionConcludedError,
    SessionNotFoundError,
)

# Configure structured, PII-safe logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)
logger = logging.getLogger("ai_interview_agent")


class VoiceAgentWorker:
    """Manages worker lifecycle, dispatch validation, and room connections."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()
        self.session_client = BackendSessionClient(self.settings)

    async def handle_request(self, job_request: JobRequest) -> None:
        """Handles explicit LiveKit agent dispatch requests.

        Validates session authenticity, matching room identifiers, and candidate
        authorization against the Express REST API before accepting the job.
        """
        job = job_request.job
        raw_metadata = job.metadata
        room_name = job.room.name if job.room else ""
        job_id = job.id

        logger.info("Received dispatch job %s for room '%s'", job_id, room_name)

        # 1. Parse and validate dispatch metadata
        try:
            meta = DispatchMetadata.from_raw_metadata(raw_metadata)
        except Exception as err:
            logger.warning(
                "Rejecting job %s: Malformed dispatch metadata: %s", job_id, err
            )
            await job_request.reject()
            return

        # 2. Verify dispatched room name matches deterministic session room
        expected_room = meta.expected_room_name()
        if room_name != expected_room:
            logger.warning(
                "Rejecting job %s: Room mismatch (dispatched '%s', expected '%s')",
                job_id,
                room_name,
                expected_room,
            )
            await job_request.reject()
            return

        # 3. Verify session validity and authorization with Express backend S2S API
        try:
            session_context = await self.session_client.fetch_session_context(meta.sessionId)
        except SessionNotFoundError:
            logger.warning("Rejecting job %s: Session %s not found on backend", job_id, meta.sessionId)
            await job_request.reject()
            return
        except SessionConcludedError:
            logger.warning("Rejecting job %s: Session %s has already concluded", job_id, meta.sessionId)
            await job_request.reject()
            return
        except BackendError as err:
            logger.error("Rejecting job %s: Backend S2S validation failed: %s", job_id, err)
            await job_request.reject()
            return

        # 4. Determine agent identity and display name
        agent_identity = f"agent-interview-{meta.sessionId}"
        display_name = f"{session_context.interviewerPersona} (AI Interviewer)"

        logger.info(
            "Accepting job %s for session %s (Persona: %s, Consent: %s)",
            job_id,
            meta.sessionId,
            session_context.interviewerPersona,
            session_context.transcriptConsent,
        )

        # 5. Accept job with sanitized metadata
        agent_metadata = json.dumps(
            {
                "sessionId": meta.sessionId,
                "personaId": meta.personaId,
                "transcriptConsent": session_context.transcriptConsent,
            }
        )

        await job_request.accept(
            name=display_name,
            identity=agent_identity,
            metadata=agent_metadata,
        )

    async def handle_entrypoint(self, ctx: JobContext) -> None:
        """Deprecated bound method; entrypoint() is used as the top-level function."""
        await entrypoint(ctx)


async def entrypoint(ctx: JobContext) -> None:
    """Manages the full real-time conversational voice pipeline for an accepted interview job.

    Orchestrates AgentSession, STT streaming, VAD turn management, LLM persona responses,
    TTS audio generation, automatic opening greetings, and structured diagnostic event telemetry.
    """
    job = ctx.job
    room_name = job.room.name if job.room else "unknown"
    logger.info("[DIAGNOSTIC:agent_job_received] room=%s job_id=%s", room_name, job.id)

    settings = get_settings()
    session_client = BackendSessionClient(settings)

    # Register cleanup on shutdown
    async def on_shutdown() -> None:
        logger.info("[DIAGNOSTIC:agent_room_disconnected] room=%s", room_name)
        await session_client.close()

    ctx.add_shutdown_callback(on_shutdown)

    # 1. Parse dispatch metadata
    try:
        meta = DispatchMetadata.from_raw_metadata(job.metadata)
        session_id = meta.sessionId
    except Exception as err:
        logger.error("[DIAGNOSTIC:metadata_error] Failed to parse job metadata: %s", err)
        return

    # 2. Retrieve verified session context from backend
    try:
        session_context = await session_client.fetch_session_context(session_id)
    except Exception as err:
        logger.error("[DIAGNOSTIC:context_fetch_error] Failed to fetch session context for %s: %s", session_id, err)
        return

    # 3. Build persona prompt and opening greeting
    try:
        persona_prompt = create_persona_prompt(session_context)
        system_prompt = persona_prompt.build_system_prompt()
        initial_greeting = persona_prompt.build_initial_greeting()
    except Exception as err:
        logger.error("[DIAGNOSTIC:prompt_build_error] Failed to build persona prompt: %s", err)
        return

    # 4. Verify and instantiate AI providers
    provider_report = inspect_providers(settings)
    if not provider_report.ready_for_pipeline:
        missing_keys = []
        if not provider_report.stt.configured:
            missing_keys.append("DEEPGRAM_API_KEY")
        if not provider_report.llm.configured:
            missing_keys.append("ANTHROPIC_API_KEY / OPENAI_API_KEY")
        if not provider_report.tts.configured:
            missing_keys.append("CARTESIA_API_KEY / ELEVENLABS_API_KEY")
        logger.error(
            "[DIAGNOSTIC:pipeline_blocked] Cannot start voice pipeline. Missing credentials: %s",
            ", ".join(missing_keys),
        )
        # Connect to room so participant presence is maintained while reporting blocked pipeline
        await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
        logger.info("[DIAGNOSTIC:agent_room_connected] room=%s (awaiting provider credentials)", room_name)
        try:
            await asyncio.Event().wait()
        except asyncio.CancelledError:
            pass
        return

    try:
        stt_inst = create_stt(settings)
        llm_inst = create_llm(settings)
        tts_inst = create_tts(settings)
        vad_inst = create_vad(settings)
    except ConfigurationError as err:
        logger.error("[DIAGNOSTIC:provider_initialization_failed] %s", err)
        return

    # 5. Connect to LiveKit room
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    logger.info("[DIAGNOSTIC:agent_room_connected] room=%s", room_name)

    # 6. Instantiate AgentSession & Agent
    session = AgentSession(
        stt=stt_inst,
        llm=llm_inst,
        tts=tts_inst,
        vad=vad_inst,
        turn_handling={
            "turn_detection": "vad",
            "interruption": {
                "enabled": True,
                "mode": "vad",
                "min_duration": 0.8,
            },
            "endpointing": {
                "min_delay": 0.8,
                "max_delay": 3.0,
            },
        },
    )
    agent = Agent(
        instructions=system_prompt,
    )

    # 7. Register DataChannel handlers for real-time coding events
    candidate_code_snapshot = ""

    @ctx.room.on("data_received")
    def on_data_received(data_packet: rtc.DataPacket) -> None:
        nonlocal candidate_code_snapshot
        try:
            topic = getattr(data_packet, "topic", "")
            raw_payload = data_packet.data.decode("utf-8")
            payload = json.loads(raw_payload)
            sender_id = getattr(data_packet.participant, "identity", "unknown") if data_packet.participant else "unknown"
            logger.info("[DATA_CHANNEL] Received packet on topic='%s' from participant=%s", topic, sender_id)

            if topic in ("interview.code", "code"):
                code_text = payload.get("code", "")
                lang = payload.get("language", "python")
                candidate_code_snapshot = code_text
                logger.info("[DATA_CHANNEL:code_sync] Synchronized %d characters of %s draft code", len(code_text), lang)

            elif topic in ("interview.run", "run"):
                passed = payload.get("passedCount", payload.get("passed", 0))
                total = payload.get("totalCount", payload.get("total", 0))
                all_passed = payload.get("allPassed", payload.get("all_passed", False))
                logger.info("[DATA_CHANNEL:test_run] Candidate executed tests: passed=%d total=%d all_passed=%s", passed, total, all_passed)
                
                if all_passed and total > 0:
                    session.say(f"Nice work, all {total} sample test cases passed. Let's discuss your time and space complexity before submitting.", allow_interruptions=True)
                elif total > 0 and not all_passed:
                    session.say(f"I see {passed} of {total} test cases passed. Take a look at the failing input and check if there are edge cases or off-by-one conditions.", allow_interruptions=True)

            elif topic in ("interview.submit", "submit"):
                logger.info("[DATA_CHANNEL:submit] Candidate confirmed final solution submission")
                session.say("Thank you for submitting your solution. I am reviewing your implementation and evaluation results. Let's discuss your overall algorithmic trade-offs.", allow_interruptions=True)

            elif topic in ("interview.phase", "phase"):
                phase_name = payload.get("phase", "")
                logger.info("[DATA_CHANNEL:phase_update] Interview phase transitioned to: %s", phase_name)
                if phase_name in ("coding", "live_coding"):
                    session.say("Great, let's move on to the coding portion. Take a look at the problem statement on the left, and let me know your thoughts before you begin writing.", allow_interruptions=True)

            elif topic in ("interview.complete", "interview.closing", "complete", "closing"):
                logger.info("[DATA_CHANNEL:interview_complete] Candidate concluded interview session")
                session.say("That concludes our interview session today. Great effort on working through the problem. Please review your detailed scorecard and feedback report on screen.", allow_interruptions=True)

            elif topic in ("interview.speed", "speed"):
                new_speed = float(payload.get("speed", 0.85))
                clamped_speed = max(0.6, min(1.5, new_speed))
                logger.info("[DATA_CHANNEL:speed_update] Dynamically adjusting TTS rate to %0.2fx", clamped_speed)
                if hasattr(tts_inst, "update_options"):
                    try:
                        tts_inst.update_options(speed=clamped_speed)
                    except Exception as e:
                        logger.debug("TTS update_options notice: %s", e)
        except Exception as err:
            logger.warning("[DATA_CHANNEL:error] Could not process DataChannel message: %s", err)

    # 7. Register structured diagnostic events
    turn_sequence = 0

    @ctx.room.on("track_published")
    def on_track_published(publication: rtc.RemoteTrackPublication, participant: rtc.RemoteParticipant) -> None:
        if publication.kind == rtc.TrackKind.KIND_AUDIO:
            logger.info(
                "[DIAGNOSTIC:candidate_audio_track_detected] participant=%s track_sid=%s",
                participant.identity,
                publication.sid,
            )

    @ctx.room.on("local_track_published")
    def on_local_track_published(publication: rtc.LocalTrackPublication, track: rtc.Track) -> None:
        if publication.kind == rtc.TrackKind.KIND_AUDIO:
            logger.info(
                "[DIAGNOSTIC:agent_audio_track_published] track_sid=%s name=%s",
                publication.sid,
                publication.name,
            )

    @session.on("user_state_changed")
    def on_user_state_changed(event: Any) -> None:
        if getattr(event, "new_state", "") == "speaking":
            logger.info("[DIAGNOSTIC:vad_speech_started] candidate speech activity detected")
        elif getattr(event, "new_state", "") == "listening":
            logger.info("[DIAGNOSTIC:vad_speech_ended] candidate speech activity paused")

    @session.on("user_input_transcribed")
    def on_user_input_transcribed(event: Any) -> None:
        transcript = getattr(event, "transcript", "") or ""
        is_final = getattr(event, "is_final", False)
        if is_final:
            logger.info("[DIAGNOSTIC:stt_final_result] length=%d is_final=True", len(transcript))
        else:
            logger.info("[DIAGNOSTIC:stt_interim_result] length=%d is_final=False", len(transcript))

    @session.on("agent_state_changed")
    def on_agent_state_changed(event: Any) -> None:
        new_state = getattr(event, "new_state", "")
        if new_state == "thinking":
            logger.info("[DIAGNOSTIC:llm_generation_started] agent reasoning")
        elif new_state == "speaking":
            logger.info("[DIAGNOSTIC:agent_audio_playback_detected] agent speaking to room")
        elif new_state == "listening":
            logger.info("[DIAGNOSTIC:agent_turn_completed] agent listening for candidate")

    @session.on("speech_created")
    def on_speech_created(event: Any) -> None:
        logger.info("[DIAGNOSTIC:tts_generation_started] user_initiated=%s", getattr(event, "user_initiated", False))

    @session.on("conversation_item_added")
    def on_conversation_item_added(event: Any) -> None:
        nonlocal turn_sequence
        item = getattr(event, "item", None)
        if not item:
            return

        role = getattr(item, "role", "unknown")
        speaker = "interviewer" if role == "assistant" else "candidate"
        text = getattr(item, "text_content", "") or ""

        if role == "assistant":
            logger.info("[DIAGNOSTIC:llm_generation_completed] response_length=%d", len(text))
            logger.info("[DIAGNOSTIC:tts_generation_completed] synthesis complete")

        # Persist finalized turn idempotently if candidate granted consent
        if session_context.transcriptConsent and text.strip():
            turn_sequence += 1
            seq = turn_sequence
            turn_id = str(uuid.uuid4())
            turn_payload = TranscriptTurnPayload(
                turnId=turn_id,
                seq=seq,
                speaker=speaker,
                text=text.strip(),
            )
            async def _safe_post() -> None:
                try:
                    await session_client.post_transcript_turn(
                        session_id=session_id,
                        turn=turn_payload,
                        consent_granted=True,
                    )
                except Exception as err:
                    logger.debug("Transcript turn persistence notice: %s", err)

            asyncio.create_task(_safe_post())

    # 8. Wait for candidate participant to join the room before speaking
    logger.info("[DIAGNOSTIC:awaiting_candidate] Agent waiting for candidate to enter room '%s'...", room_name)
    candidate_participant = await ctx.wait_for_participant()
    logger.info(
        "[DIAGNOSTIC:candidate_joined_room] Candidate connected: identity=%s name=%s",
        candidate_participant.identity,
        candidate_participant.name,
    )

    # 9. Start AgentSession on ctx.room
    await session.start(agent, room=ctx.room)
    logger.info("[DIAGNOSTIC:agent_session_started] AgentSession bound to room '%s'", room_name)

    # 10. Speak initial greeting directly to the connected candidate
    logger.info(
        "[DIAGNOSTIC:initial_greeting_started] Speaking introductory prompt (%d chars) to %s via Cartesia TTS",
        len(initial_greeting),
        candidate_participant.identity,
    )
    try:
        session.say(initial_greeting, allow_interruptions=True)
    except Exception as err:
        logger.error("[DIAGNOSTIC:greeting_error] Failed to speak initial greeting: %s", err)

    # 10. Wait until room disconnection or cancellation
    try:
        await asyncio.Event().wait()
    except asyncio.CancelledError:
        logger.info("Room '%s' execution cancelled; disconnecting...", room_name)
    finally:
        await session.aclose()
        logger.info("Exiting entrypoint for room '%s'", room_name)


def create_worker_options(settings: Optional[Settings] = None) -> WorkerOptions:
    """Builds WorkerOptions configured for explicit 'interview-agent' dispatch."""
    cfg = settings or get_settings()
    worker = VoiceAgentWorker(cfg)

    report = inspect_providers(cfg)
    logger.info(
        "Voice Agent Worker initialized (STT: %s, LLM: %s, TTS: %s, VAD: %s, Pipeline Ready: %s)",
        report.stt.details,
        report.llm.details,
        report.tts.details,
        report.vad.details,
        report.ready_for_pipeline,
    )

    return WorkerOptions(
        agent_name=cfg.AGENT_NAME,
        request_fnc=worker.handle_request,
        entrypoint_fnc=entrypoint,
        ws_url=cfg.livekit_ws_url,
        api_key=cfg.LIVEKIT_API_KEY,
        api_secret=cfg.LIVEKIT_API_SECRET,
        log_level=cfg.LOG_LEVEL,
    )


def main() -> None:
    """Entrypoint CLI execution."""
    opts = create_worker_options()
    cli.run_app(opts)


if __name__ == "__main__":
    main()

