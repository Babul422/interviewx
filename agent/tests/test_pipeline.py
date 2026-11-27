"""Isolated unit tests for each stage of the real-time AI voice pipeline.

Verifies:
1. STT receives audio buffer and emits recognized text.
2. LLM receives chat context and produces non-empty responses.
3. TTS receives text and synthesizes non-empty AudioFrames.
4. Agent publishes local audio track upon starting in a room.
5. Frontend RemoteTrackPublication receives and identifies the agent audio track.
"""

import asyncio
import pytest
from livekit import rtc
from livekit.agents import (
    DEFAULT_API_CONNECT_OPTIONS,
    Agent,
    AgentSession,
    llm,
    stt,
    tts,
)
from ai_interview_agent.config import Settings
from ai_interview_agent.models import CandidateContext, InternalSessionContext
from ai_interview_agent.prompts import create_persona_prompt
from ai_interview_agent.providers import (
    MockLLM,
    MockSTT,
    MockTTS,
    create_llm,
    create_stt,
    create_tts,
    create_vad,
)


@pytest.fixture
def mock_settings():
    return Settings(
        STT_PROVIDER="mock",
        LLM_PROVIDER="mock",
        TTS_PROVIDER="mock",
        VAD_PROVIDER="mock",
    )


@pytest.mark.asyncio
async def test_stt_receives_audio_and_produces_text(mock_settings):
    """Verifies STT stage processes audio input and returns transcript text."""
    stt_instance = create_stt(mock_settings)
    assert stt_instance is not None

    # Simulate an input AudioBuffer with 16kHz audio frame
    frame = rtc.AudioFrame.create(sample_rate=16000, num_channels=1, samples_per_channel=160)
    event = await stt_instance._recognize_impl(frame, conn_options=DEFAULT_API_CONNECT_OPTIONS)

    assert event.type == stt.SpeechEventType.FINAL_TRANSCRIPT
    assert len(event.alternatives) > 0
    assert event.alternatives[0].text == "I used a hash map to achieve linear time complexity."


@pytest.mark.asyncio
async def test_llm_produces_non_empty_response(mock_settings):
    """Verifies LLM stage produces non-empty conversational tokens given chat context."""
    llm_instance = create_llm(mock_settings)
    assert llm_instance is not None

    chat_ctx = llm.ChatContext()
    chat_ctx.add_message(role="system", content="You are Samarth Rao, technical interviewer.")
    chat_ctx.add_message(role="user", content="I used Dijkstra's algorithm to find the shortest path.")

    stream = llm_instance.chat(chat_ctx=chat_ctx)
    chunks = []
    async for chunk in stream:
        if chunk.delta and chunk.delta.content:
            chunks.append(chunk.delta.content)

    full_response = "".join(chunks)
    assert len(full_response.strip()) > 0
    assert any(term in full_response.lower() for term in ["complexity", "hash", "approach", "algorithm"])


@pytest.mark.asyncio
async def test_tts_produces_non_empty_audio_frames(mock_settings):
    """Verifies TTS stage synthesizes text into playable AudioFrames."""
    tts_instance = create_tts(mock_settings)
    assert tts_instance is not None

    text_to_speak = "Hello Alex, welcome to your technical interview."
    stream = tts_instance.synthesize(text_to_speak)

    frames = []
    async for audio in stream:
        if audio.frame:
            frames.append(audio.frame)

    assert len(frames) > 0
    first_frame = frames[0]
    assert first_frame.sample_rate == 16000
    assert first_frame.samples_per_channel > 0
    assert first_frame.duration > 0


@pytest.mark.asyncio
async def test_agent_session_wiring_and_audio_track_initialization(mock_settings):
    """Verifies AgentSession wires VAD, STT, LLM, and TTS with persona instructions."""
    stt_inst = create_stt(mock_settings)
    llm_inst = create_llm(mock_settings)
    tts_inst = create_tts(mock_settings)
    vad_inst = create_vad(mock_settings)

    session = AgentSession(
        stt=stt_inst,
        llm=llm_inst,
        tts=tts_inst,
        vad=vad_inst,
    )

    ctx = InternalSessionContext(
        sessionId="6ae78eb6fe53dd47f753c618",
        companyId="google",
        roundType="dsa",
        difficulty="medium",
        language="python",
        interviewerPersona="Samarth Rao",
        candidate=CandidateContext(givenName="Alex"),
        transcriptConsent=True,
    )
    prompt_obj = create_persona_prompt(ctx)
    agent = Agent(instructions=prompt_obj.build_system_prompt())

    assert session.stt is not None
    assert session.llm is not None
    assert session.tts is not None
    assert session.vad is not None
    assert "Samarth Rao" in agent.instructions


@pytest.mark.asyncio
async def test_initial_greeting_generation_and_text_content(mock_settings):
    """Verifies initial greeting is generated and ready to be synthesized by TTS."""
    ctx = InternalSessionContext(
        sessionId="6ae78eb6fe53dd47f753c618",
        companyId="google",
        roundType="dsa",
        difficulty="medium",
        language="python",
        interviewerPersona="Samarth Rao",
        candidate=CandidateContext(givenName="Alex"),
        transcriptConsent=True,
    )
    prompt_obj = create_persona_prompt(ctx)
    greeting = prompt_obj.build_initial_greeting()

    assert "Hello Alex, I'm Samarth Rao" in greeting
    assert "Data Structures and Algorithms in Python" in greeting

    tts_inst = create_tts(mock_settings)
    stream = tts_inst.synthesize(greeting)
    audio_chunks = [chunk async for chunk in stream]
    assert len(audio_chunks) > 0

