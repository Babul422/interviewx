"""Data models and validation schemas for LiveKit Agent Worker.

Enforces strict session validation, payload schemas, and zero PII exposure.
"""

from __future__ import annotations

import json
import re
from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


OBJECT_ID_REGEX = re.compile(r"^[0-9a-fA-F]{24}$")


class DispatchMetadata(BaseModel):
    """Metadata dispatched from Express backend via LiveKit AgentDispatchClient."""

    sessionId: str = Field(..., description="24-character hexadecimal MongoDB ObjectId")
    personaId: Literal["arjun", "tanya", "samarth", "riddhi", "vivan", "shreya"] = Field(
        ..., description="Selected interviewer persona identifier"
    )
    companyId: str = Field(..., min_length=1, description="Target company track")
    roundType: Literal["dsa", "resume", "behavioral", "system_design"] = Field(
        ..., description="Interview round type"
    )
    difficulty: Literal["easy", "medium", "hard"] = Field(
        ..., description="Difficulty tier"
    )
    language: Literal["python", "javascript", "typescript", "cpp", "java"] = Field(
        ..., description="Target programming language"
    )

    @field_validator("sessionId")
    @classmethod
    def validate_session_id(cls, v: str) -> str:
        if not OBJECT_ID_REGEX.match(v):
            raise ValueError(f"Invalid sessionId format: {v}. Expected 24-char hex ObjectId.")
        return v

    @classmethod
    def from_raw_metadata(cls, raw: str | None) -> DispatchMetadata:
        """Parses and validates JSON metadata string emitted by LiveKit dispatch."""
        if not raw or not raw.strip():
            raise ValueError("Dispatch metadata is empty or missing.")
        try:
            data = json.loads(raw)
        except Exception as err:
            raise ValueError(f"Dispatch metadata is not valid JSON: {err}") from err

        if not isinstance(data, dict):
            raise ValueError("Dispatch metadata must be a JSON object.")

        return cls.model_validate(data)

    def expected_room_name(self) -> str:
        """Returns the deterministic room name associated with this session."""
        return f"room_{self.sessionId}"


class CandidateContext(BaseModel):
    """Sanitized candidate context. Strictly zero PII."""

    givenName: str = Field(default="Candidate")
    targetRoles: List[str] = Field(default_factory=list)
    verifiedSkills: List[str] = Field(default_factory=list)


class InternalSessionContext(BaseModel):
    """Session context retrieved from Express backend authenticated S2S API."""

    sessionId: str
    companyId: str
    roundType: str
    difficulty: str
    language: str
    interviewerPersona: str
    candidate: CandidateContext
    transcriptConsent: bool = Field(
        default=False,
        description="Whether candidate has explicitly consented to transcription recording",
    )
    transcriptConsentAt: Optional[str] = None


class TranscriptTurnPayload(BaseModel):
    """Finalized conversational turn to be persisted via Express S2S API."""

    turnId: str = Field(..., description="UUIDv4 identifier for the turn")
    seq: int = Field(..., ge=0, description="Strictly non-negative turn sequence index")
    speaker: Literal["candidate", "interviewer"]
    text: str = Field(..., min_length=1, max_length=10000)
    timestamp: Optional[str] = None
    latencyMs: Optional[float] = Field(default=None, ge=0)

