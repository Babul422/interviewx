"""Unit tests for AI provider configuration and inspection."""

import pytest
from ai_interview_agent.config import Settings
from ai_interview_agent.providers import (
    ConfigurationError,
    create_llm,
    create_stt,
    create_tts,
    create_vad,
    inspect_providers,
)


def test_inspect_providers_missing_keys():
    settings = Settings(
        STT_PROVIDER="deepgram",
        LLM_PROVIDER="anthropic",
        TTS_PROVIDER="cartesia",
        VAD_PROVIDER="silero",
        DEEPGRAM_API_KEY=None,
        ANTHROPIC_API_KEY=None,
        CARTESIA_API_KEY=None,
    )

    report = inspect_providers(settings)
    assert report.stt.configured is False
    assert report.llm.configured is False
    assert report.tts.configured is False
    assert report.vad.configured is True  # Silero is local ONNX
    assert report.ready_for_pipeline is False


def test_inspect_providers_configured():
    settings = Settings(
        STT_PROVIDER="deepgram",
        LLM_PROVIDER="anthropic",
        TTS_PROVIDER="cartesia",
        VAD_PROVIDER="silero",
        DEEPGRAM_API_KEY="dg_test_key",
        ANTHROPIC_API_KEY="ant_test_key",
        CARTESIA_API_KEY="cart_test_key",
    )

    report = inspect_providers(settings)
    assert report.stt.configured is True
    assert report.llm.configured is True
    assert report.tts.configured is True
    assert report.vad.configured is True
    assert report.ready_for_pipeline is True


def test_create_providers_missing_credentials_raises():
    settings = Settings(
        STT_PROVIDER="deepgram",
        LLM_PROVIDER="anthropic",
        TTS_PROVIDER="cartesia",
        DEEPGRAM_API_KEY=None,
        ANTHROPIC_API_KEY=None,
        CARTESIA_API_KEY=None,
    )

    with pytest.raises(ConfigurationError, match="DEEPGRAM_API_KEY"):
        create_stt(settings)

    with pytest.raises(ConfigurationError, match="ANTHROPIC_API_KEY"):
        create_llm(settings)

    with pytest.raises(ConfigurationError, match="CARTESIA_API_KEY"):
        create_tts(settings)


def test_inspect_and_create_gemini_provider():
    settings_missing = Settings(
        LLM_PROVIDER="gemini",
        GEMINI_API_KEY=None,
    )
    report_missing = inspect_providers(settings_missing)
    assert report_missing.llm.configured is False
    assert "GEMINI_API_KEY missing" in report_missing.llm.details

    with pytest.raises(ConfigurationError, match="GEMINI_API_KEY"):
        create_llm(settings_missing)

    settings_configured = Settings(
        LLM_PROVIDER="gemini",
        GEMINI_API_KEY="test_gemini_key",
    )
    report_configured = inspect_providers(settings_configured)
    assert report_configured.llm.configured is True
    assert "Google Gemini" in report_configured.llm.details


def test_mock_providers_instantiation():
    settings = Settings(
        STT_PROVIDER="mock",
        LLM_PROVIDER="mock",
        TTS_PROVIDER="mock",
        VAD_PROVIDER="mock",
    )

    report = inspect_providers(settings)
    assert report.ready_for_pipeline is True
    assert create_stt(settings) is not None
    assert create_llm(settings) is not None
    assert create_tts(settings) is not None
    assert create_vad(settings) is not None

