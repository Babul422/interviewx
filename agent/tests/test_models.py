"""Unit tests for models and dispatch metadata validation."""

import json
import pytest
from ai_interview_agent.models import (
    DispatchMetadata,
    CandidateContext,
    InternalSessionContext,
    TranscriptTurnPayload,
)


def test_valid_dispatch_metadata():
    raw = json.dumps(
        {
            "sessionId": "6ae762a2f797f87646c9403c",
            "personaId": "arjun",
            "companyId": "google",
            "roundType": "dsa",
            "difficulty": "easy",
            "language": "python",
        }
    )

    meta = DispatchMetadata.from_raw_metadata(raw)
    assert meta.sessionId == "6ae762a2f797f87646c9403c"
    assert meta.personaId == "arjun"
    assert meta.expected_room_name() == "room_6ae762a2f797f87646c9403c"


def test_invalid_session_id_format():
    raw = json.dumps(
        {
            "sessionId": "invalid-not-24-hex-chars",
            "personaId": "arjun",
            "companyId": "google",
            "roundType": "dsa",
            "difficulty": "easy",
            "language": "python",
        }
    )

    with pytest.raises(ValueError, match="Invalid sessionId format"):
        DispatchMetadata.from_raw_metadata(raw)


def test_empty_or_malformed_dispatch_metadata():
    with pytest.raises(ValueError, match="Dispatch metadata is empty or missing"):
        DispatchMetadata.from_raw_metadata("")

    with pytest.raises(ValueError, match="Dispatch metadata is not valid JSON"):
        DispatchMetadata.from_raw_metadata("{invalid_json:")

    with pytest.raises(ValueError, match="Dispatch metadata must be a JSON object"):
        DispatchMetadata.from_raw_metadata("[\"array_not_object\"]")


def test_sanitized_candidate_context():
    context = InternalSessionContext(
        sessionId="6ae762a2f797f87646c9403c",
        companyId="google",
        roundType="dsa",
        difficulty="easy",
        language="python",
        interviewerPersona="Arjun Verma",
        candidate=CandidateContext(
            givenName="Alex",
            targetRoles=["Backend Engineer"],
            verifiedSkills=["TypeScript", "Node.js"],
        ),
        transcriptConsent=True,
        transcriptConsentAt="2026-11-02T00:00:00Z",
    )

    data = context.model_dump()
    assert data["candidate"]["givenName"] == "Alex"
    assert "email" not in data["candidate"]
    assert "phone" not in data["candidate"]
    assert context.transcriptConsent is True


def test_transcript_turn_payload():
    payload = TranscriptTurnPayload(
        turnId="550e8400-e29b-41d4-a716-446655440000",
        seq=0,
        speaker="candidate",
        text="Hello world",
        latencyMs=150.5,
    )
    assert payload.seq == 0
    assert payload.speaker == "candidate"

    with pytest.raises(ValueError):
        TranscriptTurnPayload(
            turnId="550e8400-e29b-41d4-a716-446655440000",
            seq=-1,  # Negative seq not allowed
            speaker="candidate",
            text="text",
        )

