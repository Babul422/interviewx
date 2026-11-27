"""Unit tests for Voice Agent Worker configuration."""

import pytest
from ai_interview_agent.config import Settings


def test_default_settings():
    settings = Settings(
        _env_file=None,
        LIVEKIT_URL="http://localhost:7880",
        LIVEKIT_API_KEY="test_key",
        LIVEKIT_API_SECRET="test_secret_32_characters_minimum_length",
        BACKEND_INTERNAL_URL="http://localhost:5001/api/v1/internal",
        INTERNAL_SERVICE_SECRET="test_internal_secret",
    )

    assert settings.AGENT_NAME == "interview-agent"
    assert settings.livekit_ws_url == "ws://localhost:7880"
    assert settings.STT_PROVIDER == "deepgram"
    assert settings.LLM_PROVIDER == "anthropic"
    assert settings.TTS_PROVIDER == "cartesia"
    assert settings.VAD_PROVIDER == "silero"


def test_custom_settings_and_https_conversion():
    settings = Settings(
        _env_file=None,
        LIVEKIT_URL="https://rtc.example.com",
        LIVEKIT_API_KEY="custom_key",
        LIVEKIT_API_SECRET="custom_secret_32_characters_minimum_length",
        BACKEND_INTERNAL_URL="https://api.example.com/api/v1/internal",
        INTERNAL_SERVICE_SECRET="custom_secret",
        STT_PROVIDER="openai",
        LLM_PROVIDER="openai",
        TTS_PROVIDER="elevenlabs",
    )

    assert settings.livekit_ws_url == "wss://rtc.example.com"
    assert settings.STT_PROVIDER == "openai"
    assert settings.LLM_PROVIDER == "openai"
    assert settings.TTS_PROVIDER == "elevenlabs"

