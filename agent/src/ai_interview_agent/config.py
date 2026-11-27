"""Environment configuration for the AI Interview Voice Agent Worker.

Uses pydantic-settings to validate required parameters while keeping
third-party provider credentials configurable and optional for development/test mode.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Literal, Optional
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_AGENT_DIR = Path(__file__).resolve().parent.parent.parent
_AGENT_ENV = _AGENT_DIR / ".env"
_BACKEND_ENV = _AGENT_DIR.parent / "backend" / ".env"


class Settings(BaseSettings):
    """Voice Agent Worker settings loaded from environment or .env file."""

    model_config = SettingsConfigDict(
        env_file=(str(_AGENT_ENV), ".env", str(_BACKEND_ENV)),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Core LiveKit SFU Connection
    LIVEKIT_URL: str = Field(
        default="http://localhost:7880",
        description="LiveKit SFU server URL (http://localhost:7880 or ws://...)",
    )
    LIVEKIT_API_KEY: str = Field(
        default="devkey",
        description="LiveKit server API key",
    )
    LIVEKIT_API_SECRET: str = Field(
        default="development_livekit_secret_at_least_32_chars_long",
        description="LiveKit server API secret",
    )
    AGENT_NAME: str = Field(
        default="interview-agent",
        description="LiveKit worker registered agent identifier",
    )

    # Express Backend S2S Integration
    BACKEND_INTERNAL_URL: str = Field(
        default="http://localhost:5001/api/v1/internal",
        description="Internal Express API base URL for session context and transcripts",
    )
    INTERNAL_SERVICE_SECRET: str = Field(
        default="development_internal_shared_secret_at_least_32_chars",
        description="Cryptographic shared secret for authenticating with Express S2S APIs",
    )

    # Speech-to-Text (STT) Configuration
    STT_PROVIDER: Literal["deepgram", "openai", "mock"] = Field(
        default="deepgram",
        description="Primary STT provider for candidate audio transcription",
    )
    DEEPGRAM_API_KEY: Optional[str] = Field(default=None)

    # Large Language Model (LLM) Configuration
    LLM_PROVIDER: Literal["anthropic", "openai", "gemini", "mock"] = Field(
        default="anthropic",
        description="Primary LLM provider for interviewer reasoning turns",
    )
    ANTHROPIC_API_KEY: Optional[str] = Field(default=None)
    OPENAI_API_KEY: Optional[str] = Field(default=None)
    GEMINI_API_KEY: Optional[str] = Field(default=None)
    GEMINI_MODEL: str = Field(default="gemini-1.5-flash")

    # Text-to-Speech (TTS) Configuration
    TTS_PROVIDER: Literal["cartesia", "elevenlabs", "openai", "mock"] = Field(
        default="cartesia",
        description="Primary streaming TTS provider for synthesized interviewer voice",
    )
    CARTESIA_API_KEY: Optional[str] = Field(default=None)
    ELEVENLABS_API_KEY: Optional[str] = Field(default=None)

    # Voice Activity Detection (VAD)
    VAD_PROVIDER: Literal["silero", "mock"] = Field(
        default="silero",
        description="Voice Activity Detection engine for sub-200ms interruption detection",
    )

    # Operational Observability
    LOG_LEVEL: str = Field(default="INFO")
    ENVIRONMENT: Literal["development", "test", "production"] = Field(default="development")

    @property
    def livekit_ws_url(self) -> str:
        """Returns standard WebSocket URL for LiveKit connection."""
        url = self.LIVEKIT_URL.strip()
        if url.startswith("http://"):
            return "ws://" + url[len("http://") :]
        elif url.startswith("https://"):
            return "wss://" + url[len("https://") :]
        return url


def get_settings() -> Settings:
    """Returns application settings instance."""
    return Settings()

