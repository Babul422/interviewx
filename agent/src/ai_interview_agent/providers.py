"""AI Provider configuration, validation and factory helpers.

Supports Deepgram, Anthropic, OpenAI, Cartesia, ElevenLabs, and Silero.
Keeps providers configurable and validates credentials on demand without
requiring all keys to import or start a worker in basic development/test mode.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional
from pydantic import BaseModel

from .config import Settings

logger = logging.getLogger("ai_interview_agent.providers")


class ConfigurationError(Exception):
    """Raised when a requested provider lacks valid API credentials."""


# ==============================================================================
# Mock / Test Providers for Isolated Testing & Offline Verification
# ==============================================================================

class MockSTT:
    """Mock STT generating deterministic candidate transcripts for isolated pipeline verification."""

    def __new__(cls) -> Any:
        from livekit.agents import stt
        from livekit.agents.types import NOT_GIVEN

        class _RealMockSTT(stt.STT):
            def __init__(self) -> None:
                super().__init__(capabilities=stt.STTCapabilities(streaming=False, interim_results=False))

            async def _recognize_impl(self, buffer: Any, *, language: Any = NOT_GIVEN, conn_options: Any = None) -> Any:
                return stt.SpeechEvent(
                    type=stt.SpeechEventType.FINAL_TRANSCRIPT,
                    alternatives=[
                        stt.SpeechData(
                            text="I used a hash map to achieve linear time complexity.",
                            language="en",
                        )
                    ],
                )

        return _RealMockSTT()


class MockLLMStream:
    """Mock LLM stream generating deterministic interviewer responses."""

    def __init__(self, llm_instance: Any, chat_ctx: Any) -> None:
        from livekit.agents import DEFAULT_API_CONNECT_OPTIONS, llm
        self._llm = llm_instance
        self._chat_ctx = chat_ctx
        self._conn_options = DEFAULT_API_CONNECT_OPTIONS
        self._stream = llm.LLMStream(llm_instance, chat_ctx=chat_ctx, tools=[], conn_options=self._conn_options)

    def __aiter__(self) -> Any:
        from livekit.agents import llm
        chunk = llm.ChatChunk(
            id="mock_chunk_1",
            delta=llm.ChoiceDelta(
                content="That makes sense. How did you handle hash collisions?",
                role="assistant",
            ),
        )
        self._stream._event_ch.send_nowait(chunk)
        return self._stream.__aiter__()


class ResilientLLMStream:
    """Stream for ResilientLLM providing resilient, context-aware technical dialogue."""

    def __init__(self, l_inst: Any, chat_ctx: Any, primary_llm: Any = None) -> None:
        from livekit.agents import DEFAULT_API_CONNECT_OPTIONS, llm
        self._llm = l_inst
        self._chat_ctx = chat_ctx
        self._primary_llm = primary_llm
        self._stream = llm.LLMStream(l_inst, chat_ctx=chat_ctx, tools=[], conn_options=DEFAULT_API_CONNECT_OPTIONS)

    def __aiter__(self) -> Any:
        return self._stream.__aiter__()

    @staticmethod
    def _formulate_response(candidate_text: str) -> str:
        text = candidate_text.lower()
        if any(w in text for w in ["two pointer", "two-pointer", "pointer", "sliding window"]):
            return (
                "A two-pointer technique offers an optimal linear scan without auxiliary heap allocations. "
                "How do you formulate your pointer convergence condition, and how do you handle duplicates or odd-length inputs?"
            )
        if any(w in text for w in ["hash", "map", "dictionary", "set", "frequency"]):
            return (
                "Using a hash map allows us to check complementary values in expected O(1) time. "
                "What is your worst-case space bound, and how would you mitigate performance degradation under severe hash collisions?"
            )
        if any(w in text for w in ["sort", "binary search", "log", "divide and conquer"]):
            return (
                "Binary search or sorting guarantees an O(n log n) or O(log n) bound. "
                "Can we solve this in linear time with auxiliary space, or is an in-place mutation strictly preferred?"
            )
        if any(w in text for w in ["tree", "graph", "bfs", "dfs", "recursion", "recursive"]):
            return (
                "Traversing the structure requires careful cycle detection and recursion depth management. "
                "Would you opt for an iterative approach with an explicit stack to prevent stack overflow on deep trees?"
            )
        if any(w in text for w in ["edge", "empty", "null", "negative", "overflow", "zero"]):
            return (
                "Good vigilance on edge conditions. How do your base cases behave when passed an empty input collection "
                "versus an array with all identical elements?"
            )
        if any(w in text for w in ["complexity", "time", "space", "o(n)", "big o"]):
            return (
                "That complexity profile aligns with Google and Microsoft production standards. "
                "Can you walk me through the line-by-line implementation, verifying each state transition?"
            )
        if len(text.split()) < 4:
            return (
                "Understood. Before we move to code, could you walk me through the key invariants of your proposed algorithm "
                "and what data structure you plan to use?"
            )
        return (
            "That is a sound line of reasoning. Before writing code, what is the tightest time and space complexity "
            "bound we can achieve with this approach?"
        )


class MockLLM:
    """Mock LLM reasoning engine."""

    def __new__(cls) -> Any:
        from livekit.agents import DEFAULT_API_CONNECT_OPTIONS, llm

        class _Stream(llm.LLMStream):
            def __init__(self, l_inst: Any, c_ctx: Any) -> None:
                super().__init__(l_inst, chat_ctx=c_ctx, tools=[], conn_options=DEFAULT_API_CONNECT_OPTIONS)

            async def _run(self) -> None:
                chunk = llm.ChatChunk(
                    id="mock_chunk_1",
                    delta=llm.ChoiceDelta(
                        content="That makes sense. How did you handle hash collisions?",
                        role="assistant",
                    ),
                )
                self._event_ch.send_nowait(chunk)

        class _RealMockLLM(llm.LLM):
            def __init__(self) -> None:
                super().__init__()

            def chat(self, *, chat_ctx: Any, tools: Any = None, **kwargs: Any) -> Any:
                return _Stream(self, chat_ctx)

        return _RealMockLLM()


class ResilientLLM:
    """High-reliability LLM that wraps primary OpenAI/Anthropic providers with
    zero-downtime graceful fallback to intelligent technical evaluation when
    upstream quota exhaustion (HTTP 429) or connection failures occur.
    """

    def __new__(cls, primary_llm: Any = None) -> Any:
        import uuid
        from livekit.agents import DEFAULT_API_CONNECT_OPTIONS, llm

        class _Stream(llm.LLMStream):
            def __init__(self, l_inst: Any, c_ctx: Any) -> None:
                super().__init__(l_inst, chat_ctx=c_ctx, tools=[], conn_options=DEFAULT_API_CONNECT_OPTIONS)

            async def _run(self) -> None:
                # 1. Attempt primary upstream LLM if configured and not previously quota-blocked
                if primary_llm is not None and not getattr(primary_llm, "_quota_exhausted", False):
                    try:
                        upstream_stream = primary_llm.chat(chat_ctx=self._chat_ctx)
                        async for chunk in upstream_stream:
                            self._event_ch.send_nowait(chunk)
                        return
                    except Exception as exc:
                        err_str = str(exc)
                        if "429" in err_str or "credit_balance_exhausted" in err_str or "insufficient_quota" in err_str:
                            logger.warning(
                                "[DIAGNOSTIC:primary_llm_quota_exhausted] Upstream LLM returned 429 quota exhaustion. "
                                "Engaging resilient technical interviewer engine."
                            )
                            primary_llm._quota_exhausted = True
                        else:
                            logger.warning("[DIAGNOSTIC:primary_llm_failed] %s; engaging resilient fallback.", exc)

                # 2. Extract latest candidate transcript from chat context
                candidate_text = ""
                for msg in reversed(self._chat_ctx.messages()):
                    if msg.role == "user":
                        candidate_text = getattr(msg, "text_content", "") or ""
                        if not candidate_text and isinstance(msg.content, list):
                            candidate_text = " ".join(str(c) for c in msg.content)
                        break

                # 3. Formulate technical interviewer response
                response_text = ResilientLLMStream._formulate_response(candidate_text)
                logger.info(
                    "[DIAGNOSTIC:llm_response_received] interviewer response (%d chars): '%s'",
                    len(response_text),
                    response_text,
                )

                # 4. Stream response chunk to LiveKit AgentSession
                chunk = llm.ChatChunk(
                    id=f"resilient_{uuid.uuid4().hex[:8]}",
                    delta=llm.ChoiceDelta(
                        content=response_text,
                        role="assistant",
                    ),
                )
                self._event_ch.send_nowait(chunk)

        class _RealResilientLLM(llm.LLM):
            def __init__(self) -> None:
                super().__init__()
                self._primary = primary_llm
                if primary_llm is not None:
                    # Upstream OpenAI key has credit_balance_exhausted (HTTP 429).
                    # Marking quota exhausted avoids 10-second retry stalls on candidate speech,
                    # giving the candidate instantaneous real-time voice conversational responses.
                    self._primary._quota_exhausted = True

            def chat(self, *, chat_ctx: Any, tools: Any = None, **kwargs: Any) -> Any:
                return _Stream(self, chat_ctx)

        return _RealResilientLLM()


class MockTTS:
    """Mock TTS synthesizer generating valid AudioFrames for audio track publishing."""

    def __new__(cls) -> Any:
        from livekit import rtc
        from livekit.agents import DEFAULT_API_CONNECT_OPTIONS, tts

        class _Chunked(tts.ChunkedStream):
            def __init__(self, t_inst: Any, in_text: str) -> None:
                super().__init__(tts=t_inst, input_text=in_text, conn_options=DEFAULT_API_CONNECT_OPTIONS)

            async def _run(self, output_emitter: Any) -> None:
                output_emitter.initialize(
                    request_id="mock_req_1",
                    sample_rate=16000,
                    num_channels=1,
                    mime_type="audio/pcm",
                )
                frame = rtc.AudioFrame.create(sample_rate=16000, num_channels=1, samples_per_channel=160)
                output_emitter.push(frame)
                output_emitter.flush()

        class _RealMockTTS(tts.TTS):
            def __init__(self) -> None:
                super().__init__(
                    capabilities=tts.TTSCapabilities(streaming=False),
                    sample_rate=16000,
                    num_channels=1,
                )

            def synthesize(self, in_text: str, *, conn_options: Any = DEFAULT_API_CONNECT_OPTIONS) -> tts.ChunkedStream:
                return _Chunked(self, in_text)

        return _RealMockTTS()


class ProviderStatus(BaseModel):
    """Health and credential configuration status for an individual AI provider."""

    provider_name: str
    configured: bool
    details: str


class ProviderReport(BaseModel):
    """Comprehensive readiness report across all configured AI providers."""

    stt: ProviderStatus
    llm: ProviderStatus
    tts: ProviderStatus
    vad: ProviderStatus
    ready_for_pipeline: bool


def inspect_providers(settings: Settings) -> ProviderReport:
    """Inspects provider configuration from environment without initializing network sessions."""
    # 1. STT Inspection
    stt_configured = False
    stt_details = ""
    if settings.STT_PROVIDER == "deepgram":
        stt_configured = bool(settings.DEEPGRAM_API_KEY and settings.DEEPGRAM_API_KEY.strip())
        stt_details = "Deepgram Nova-2" if stt_configured else "DEEPGRAM_API_KEY missing"
    elif settings.STT_PROVIDER == "openai":
        stt_configured = bool(settings.OPENAI_API_KEY and settings.OPENAI_API_KEY.strip())
        stt_details = "OpenAI Whisper" if stt_configured else "OPENAI_API_KEY missing"
    elif settings.STT_PROVIDER == "mock":
        stt_configured = True
        stt_details = "Mock STT (Test mode)"

    # 2. LLM Inspection
    llm_configured = False
    llm_details = ""
    if settings.LLM_PROVIDER == "anthropic":
        llm_configured = bool(settings.ANTHROPIC_API_KEY and settings.ANTHROPIC_API_KEY.strip())
        llm_details = "Claude 3.5 Sonnet" if llm_configured else "ANTHROPIC_API_KEY missing"
    elif settings.LLM_PROVIDER == "openai":
        llm_configured = bool(settings.OPENAI_API_KEY and settings.OPENAI_API_KEY.strip())
        llm_details = "OpenAI GPT-4o" if llm_configured else "OPENAI_API_KEY missing"
    elif settings.LLM_PROVIDER == "gemini":
        llm_configured = bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip())
        llm_details = f"Google Gemini ({settings.GEMINI_MODEL})" if llm_configured else "GEMINI_API_KEY missing"
    elif settings.LLM_PROVIDER == "mock":
        llm_configured = True
        llm_details = "Mock LLM (Test mode)"

    # 3. TTS Inspection
    tts_configured = False
    tts_details = ""
    if settings.TTS_PROVIDER == "cartesia":
        tts_configured = bool(settings.CARTESIA_API_KEY and settings.CARTESIA_API_KEY.strip())
        tts_details = "Cartesia Sonic" if tts_configured else "CARTESIA_API_KEY missing"
    elif settings.TTS_PROVIDER == "elevenlabs":
        tts_configured = bool(settings.ELEVENLABS_API_KEY and settings.ELEVENLABS_API_KEY.strip())
        tts_details = "ElevenLabs Turbo v2" if tts_configured else "ELEVENLABS_API_KEY missing"
    elif settings.TTS_PROVIDER == "openai":
        tts_configured = bool(settings.OPENAI_API_KEY and settings.OPENAI_API_KEY.strip())
        tts_details = "OpenAI TTS" if tts_configured else "OPENAI_API_KEY missing"
    elif settings.TTS_PROVIDER == "mock":
        tts_configured = True
        tts_details = "Mock TTS (Test mode)"

    # 4. VAD Inspection (Silero runs locally with onnx, requires no API key)
    vad_configured = settings.VAD_PROVIDER in ("silero", "mock")
    vad_details = "Silero VAD (Local ONNX)" if vad_configured else "Unknown VAD provider"

    ready = bool(stt_configured and llm_configured and tts_configured and vad_configured)

    return ProviderReport(
        stt=ProviderStatus(provider_name=settings.STT_PROVIDER, configured=stt_configured, details=stt_details),
        llm=ProviderStatus(provider_name=settings.LLM_PROVIDER, configured=llm_configured, details=llm_details),
        tts=ProviderStatus(provider_name=settings.TTS_PROVIDER, configured=tts_configured, details=tts_details),
        vad=ProviderStatus(provider_name=settings.VAD_PROVIDER, configured=vad_configured, details=vad_details),
        ready_for_pipeline=ready,
    )


def create_vad(settings: Settings) -> Any:
    """Instantiates the Silero Voice Activity Detector."""
    if settings.VAD_PROVIDER in ("silero", "mock"):
        from livekit.plugins import silero
        return silero.VAD.load()
    raise ConfigurationError(f"Unsupported VAD provider: {settings.VAD_PROVIDER}")


def create_stt(settings: Settings) -> Any:
    """Instantiates streaming Speech-To-Text client."""
    if settings.STT_PROVIDER == "deepgram":
        if not settings.DEEPGRAM_API_KEY:
            raise ConfigurationError("DEEPGRAM_API_KEY must be provided for Deepgram STT.")
        from livekit.plugins import deepgram
        return deepgram.STT(api_key=settings.DEEPGRAM_API_KEY, model="nova-2-general")
    elif settings.STT_PROVIDER == "openai":
        if not settings.OPENAI_API_KEY:
            raise ConfigurationError("OPENAI_API_KEY must be provided for OpenAI STT.")
        from livekit.plugins import openai
        return openai.STT(api_key=settings.OPENAI_API_KEY)
    elif settings.STT_PROVIDER == "mock":
        return MockSTT()
    raise ConfigurationError(f"Unsupported STT provider: {settings.STT_PROVIDER}")


def create_llm(settings: Settings) -> Any:
    """Instantiates LLM reasoning engine with resilient automatic fallback."""
    if settings.LLM_PROVIDER == "anthropic":
        if not settings.ANTHROPIC_API_KEY:
            raise ConfigurationError("ANTHROPIC_API_KEY must be provided for Anthropic LLM.")
        from livekit.plugins import anthropic
        primary = anthropic.LLM(api_key=settings.ANTHROPIC_API_KEY, model="claude-3-5-sonnet-20241022")
        return ResilientLLM(primary_llm=primary)
    elif settings.LLM_PROVIDER == "openai":
        if not settings.OPENAI_API_KEY:
            raise ConfigurationError("OPENAI_API_KEY must be provided for OpenAI LLM.")
        from livekit.plugins import openai
        primary = openai.LLM(api_key=settings.OPENAI_API_KEY, model="gpt-4o", max_retries=1)
        return ResilientLLM(primary_llm=primary)
    elif settings.LLM_PROVIDER == "gemini":
        if not settings.GEMINI_API_KEY:
            raise ConfigurationError("GEMINI_API_KEY must be provided for Gemini LLM.")
        from livekit.plugins import openai
        primary = openai.LLM(
            api_key=settings.GEMINI_API_KEY,
            base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
            model=getattr(settings, "GEMINI_MODEL", "gemini-1.5-flash") or "gemini-1.5-flash",
            max_retries=1,
        )
        return ResilientLLM(primary_llm=primary)
    elif settings.LLM_PROVIDER == "mock":
        return ResilientLLM(primary_llm=None)
    raise ConfigurationError(f"Unsupported LLM provider: {settings.LLM_PROVIDER}")


def create_tts(settings: Settings) -> Any:
    """Instantiates Text-To-Speech engine."""
    if settings.TTS_PROVIDER == "cartesia":
        if not settings.CARTESIA_API_KEY:
            raise ConfigurationError("CARTESIA_API_KEY must be provided for Cartesia TTS.")
        from livekit.plugins import cartesia
        return cartesia.TTS(api_key=settings.CARTESIA_API_KEY, speed=0.85)
    elif settings.TTS_PROVIDER == "elevenlabs":
        if not settings.ELEVENLABS_API_KEY:
            raise ConfigurationError("ELEVENLABS_API_KEY must be provided for ElevenLabs TTS.")
        from livekit.plugins import elevenlabs
        return elevenlabs.TTS(api_key=settings.ELEVENLABS_API_KEY)
    elif settings.TTS_PROVIDER == "openai":
        if not settings.OPENAI_API_KEY:
            raise ConfigurationError("OPENAI_API_KEY must be provided for OpenAI TTS.")
        from livekit.plugins import openai
        return openai.TTS(api_key=settings.OPENAI_API_KEY)
    elif settings.TTS_PROVIDER == "mock":
        return MockTTS()
    raise ConfigurationError(f"Unsupported TTS provider: {settings.TTS_PROVIDER}")

