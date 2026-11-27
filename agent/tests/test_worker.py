"""Unit tests for VoiceAgentWorker dispatch handling and room lifecycle."""

import json
from unittest.mock import AsyncMock, MagicMock, patch
import pytest
from ai_interview_agent.config import Settings
from ai_interview_agent.main import VoiceAgentWorker, create_worker_options
from ai_interview_agent.models import CandidateContext, InternalSessionContext
from ai_interview_agent.session_client import (
    BackendError,
    SessionConcludedError,
    SessionNotFoundError,
)


@pytest.fixture
def test_worker():
    settings = Settings(
        LIVEKIT_URL="http://localhost:7880",
        LIVEKIT_API_KEY="devkey",
        LIVEKIT_API_SECRET="development_livekit_secret_at_least_32_chars_long",
        BACKEND_INTERNAL_URL="http://localhost:5001/api/v1/internal",
        INTERNAL_SERVICE_SECRET="development_internal_shared_secret",
        AGENT_NAME="interview-agent",
    )
    worker = VoiceAgentWorker(settings)
    worker.session_client = AsyncMock()
    return worker


def make_mock_job_request(room_name: str, metadata_dict: dict | None) -> MagicMock:
    job = MagicMock()
    job.id = "job_test_123"
    job.room = MagicMock()
    job.room.name = room_name
    job.metadata = json.dumps(metadata_dict) if metadata_dict is not None else ""

    job_request = MagicMock()
    job_request.job = job
    job_request.accept = AsyncMock()
    job_request.reject = AsyncMock()
    return job_request


@pytest.mark.asyncio
async def test_handle_request_accepts_valid_job(test_worker):
    session_id = "6ae762a2f797f87646c9403c"
    metadata = {
        "sessionId": session_id,
        "personaId": "arjun",
        "companyId": "google",
        "roundType": "dsa",
        "difficulty": "easy",
        "language": "python",
    }
    room_name = f"room_{session_id}"
    job_request = make_mock_job_request(room_name, metadata)

    test_worker.session_client.fetch_session_context.return_value = InternalSessionContext(
        sessionId=session_id,
        companyId="google",
        roundType="dsa",
        difficulty="easy",
        language="python",
        interviewerPersona="Arjun Verma",
        candidate=CandidateContext(givenName="Alex"),
        transcriptConsent=True,
    )

    await test_worker.handle_request(job_request)

    job_request.reject.assert_not_called()
    job_request.accept.assert_called_once()
    accept_kwargs = job_request.accept.call_args[1]
    assert accept_kwargs["identity"] == f"agent-interview-{session_id}"
    assert "Arjun Verma" in accept_kwargs["name"]


@pytest.mark.asyncio
async def test_handle_request_rejects_malformed_metadata(test_worker):
    job_request = make_mock_job_request("room_test", None)
    job_request.job.metadata = "not-valid-json{"

    await test_worker.handle_request(job_request)

    job_request.reject.assert_called_once()
    job_request.accept.assert_not_called()


@pytest.mark.asyncio
async def test_handle_request_rejects_room_session_mismatch(test_worker):
    session_id = "6ae762a2f797f87646c9403c"
    metadata = {
        "sessionId": session_id,
        "personaId": "arjun",
        "companyId": "google",
        "roundType": "dsa",
        "difficulty": "easy",
        "language": "python",
    }
    # Dispatched room does not match room_{session_id}
    job_request = make_mock_job_request("room_completely_different_id", metadata)

    await test_worker.handle_request(job_request)

    job_request.reject.assert_called_once()
    job_request.accept.assert_not_called()


@pytest.mark.asyncio
async def test_handle_request_rejects_nonexistent_session(test_worker):
    session_id = "6ae762a2f797f87646c9403c"
    metadata = {
        "sessionId": session_id,
        "personaId": "arjun",
        "companyId": "google",
        "roundType": "dsa",
        "difficulty": "easy",
        "language": "python",
    }
    job_request = make_mock_job_request(f"room_{session_id}", metadata)

    test_worker.session_client.fetch_session_context.side_effect = SessionNotFoundError("Not found", 404)

    await test_worker.handle_request(job_request)

    job_request.reject.assert_called_once()
    job_request.accept.assert_not_called()


@pytest.mark.asyncio
async def test_handle_request_rejects_concluded_session(test_worker):
    session_id = "6ae762a2f797f87646c9403c"
    metadata = {
        "sessionId": session_id,
        "personaId": "arjun",
        "companyId": "google",
        "roundType": "dsa",
        "difficulty": "easy",
        "language": "python",
    }
    job_request = make_mock_job_request(f"room_{session_id}", metadata)

    test_worker.session_client.fetch_session_context.side_effect = SessionConcludedError("Concluded", 409)

    await test_worker.handle_request(job_request)

    job_request.reject.assert_called_once()
    job_request.accept.assert_not_called()


@pytest.mark.asyncio
async def test_handle_request_rejects_on_backend_connection_failure(test_worker):
    session_id = "6ae762a2f797f87646c9403c"
    metadata = {
        "sessionId": session_id,
        "personaId": "arjun",
        "companyId": "google",
        "roundType": "dsa",
        "difficulty": "easy",
        "language": "python",
    }
    job_request = make_mock_job_request(f"room_{session_id}", metadata)

    test_worker.session_client.fetch_session_context.side_effect = BackendError("Server error", 500)

    await test_worker.handle_request(job_request)

    job_request.reject.assert_called_once()
    job_request.accept.assert_not_called()


def test_create_worker_options():
    settings = Settings(
        LIVEKIT_URL="http://localhost:7880",
        LIVEKIT_API_KEY="devkey",
        LIVEKIT_API_SECRET="development_livekit_secret_at_least_32_chars_long",
        AGENT_NAME="interview-agent",
    )
    opts = create_worker_options(settings)

    assert opts.agent_name == "interview-agent"
    assert opts.ws_url == "ws://localhost:7880"
    assert opts.api_key == "devkey"
    assert callable(opts.request_fnc)
    assert callable(opts.entrypoint_fnc)

