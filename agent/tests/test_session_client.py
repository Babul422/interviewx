"""Unit tests for BackendSessionClient S2S communication."""

import json
from unittest.mock import AsyncMock, MagicMock, patch
import pytest
from ai_interview_agent.config import Settings
from ai_interview_agent.models import TranscriptTurnPayload
from ai_interview_agent.session_client import (
    BackendError,
    BackendSessionClient,
    ConsentDeniedError,
    ConflictingTurnError,
    SessionConcludedError,
    SessionNotFoundError,
)


@pytest.fixture
def test_settings():
    return Settings(
        BACKEND_INTERNAL_URL="http://localhost:5001/api/v1/internal",
        INTERNAL_SERVICE_SECRET="test_secret_32_characters_minimum",
    )


def test_auth_headers_generation(test_settings):
    client = BackendSessionClient(test_settings)
    headers = client._generate_auth_headers()

    assert headers["X-Internal-Secret"] == "test_secret_32_characters_minimum"
    assert "X-Internal-Timestamp" in headers
    assert int(headers["X-Internal-Timestamp"]) > 0
    assert "X-Internal-Nonce" in headers
    assert len(headers["X-Internal-Nonce"]) >= 32


@pytest.mark.asyncio
async def test_fetch_session_context_success(test_settings):
    mock_payload = {
        "sessionId": "6ae762a2f797f87646c9403c",
        "companyId": "google",
        "roundType": "dsa",
        "difficulty": "easy",
        "language": "python",
        "interviewerPersona": "Arjun Verma",
        "candidate": {
            "givenName": "Alex",
            "targetRoles": ["Backend Engineer"],
            "verifiedSkills": ["Python", "FastAPI"],
        },
        "transcriptConsent": True,
        "transcriptConsentAt": "2026-11-02T00:00:00Z",
    }

    mock_resp = AsyncMock()
    mock_resp.status = 200
    mock_resp.json = AsyncMock(return_value=mock_payload)
    mock_resp.__aenter__.return_value = mock_resp

    mock_http_session = MagicMock()
    mock_http_session.get.return_value = mock_resp
    mock_http_session.closed = False

    client = BackendSessionClient(test_settings, session=mock_http_session)
    context = await client.fetch_session_context("6ae762a2f797f87646c9403c")

    assert context.sessionId == "6ae762a2f797f87646c9403c"
    assert context.candidate.givenName == "Alex"
    assert context.transcriptConsent is True


@pytest.mark.asyncio
async def test_fetch_session_context_404_not_found(test_settings):
    mock_resp = AsyncMock()
    mock_resp.status = 404
    mock_resp.__aenter__.return_value = mock_resp

    mock_http_session = MagicMock()
    mock_http_session.get.return_value = mock_resp
    mock_http_session.closed = False

    client = BackendSessionClient(test_settings, session=mock_http_session)
    with pytest.raises(SessionNotFoundError, match="Session .* not found"):
        await client.fetch_session_context("6ae762a2f797f87646c9403c")


@pytest.mark.asyncio
async def test_fetch_session_context_409_concluded(test_settings):
    mock_resp = AsyncMock()
    mock_resp.status = 409
    mock_resp.__aenter__.return_value = mock_resp

    mock_http_session = MagicMock()
    mock_http_session.get.return_value = mock_resp
    mock_http_session.closed = False

    client = BackendSessionClient(test_settings, session=mock_http_session)
    with pytest.raises(SessionConcludedError, match="has already concluded"):
        await client.fetch_session_context("6ae762a2f797f87646c9403c")


@pytest.mark.asyncio
async def test_post_transcript_consent_denied_skips_request(test_settings):
    mock_http_session = MagicMock()
    client = BackendSessionClient(test_settings, session=mock_http_session)

    turn = TranscriptTurnPayload(
        turnId="550e8400-e29b-41d4-a716-446655440000",
        seq=0,
        speaker="candidate",
        text="Candidate speaking",
    )

    # When consent_granted is False, no HTTP request should be sent
    res = await client.post_transcript_turn(
        "6ae762a2f797f87646c9403c", turn, consent_granted=False
    )

    assert res["status"] == "consent_denied_skipped"
    mock_http_session.post.assert_not_called()


@pytest.mark.asyncio
async def test_post_transcript_consent_granted_success(test_settings):
    mock_resp = AsyncMock()
    mock_resp.status = 201
    mock_resp.json = AsyncMock(return_value={"status": "recorded", "seq": 0})
    mock_resp.__aenter__.return_value = mock_resp

    mock_http_session = MagicMock()
    mock_http_session.post.return_value = mock_resp
    mock_http_session.closed = False

    client = BackendSessionClient(test_settings, session=mock_http_session)

    turn = TranscriptTurnPayload(
        turnId="550e8400-e29b-41d4-a716-446655440000",
        seq=0,
        speaker="candidate",
        text="Candidate speaking",
    )

    res = await client.post_transcript_turn(
        "6ae762a2f797f87646c9403c", turn, consent_granted=True
    )
    assert res["status"] == "recorded"
    mock_http_session.post.assert_called_once()

