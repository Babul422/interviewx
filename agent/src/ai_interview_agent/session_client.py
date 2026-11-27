"""Authenticated Service-to-Service (S2S) client for Express backend integration.

Manages candidate context retrieval and idempotent transcript turn persistence
with timestamp-based replay protection and single-use cryptographic nonces.
"""

from __future__ import annotations

import logging
import secrets
import time
from typing import Any, Dict, Optional
import aiohttp

from .config import Settings
from .models import InternalSessionContext, TranscriptTurnPayload


logger = logging.getLogger("ai_interview_agent.session_client")


class BackendError(Exception):
    """Base error for internal backend communication."""

    def __init__(self, message: str, status_code: Optional[int] = None) -> None:
        super().__init__(message)
        self.status_code = status_code


class SessionNotFoundError(BackendError):
    """Session was not found in the backend."""


class SessionConcludedError(BackendError):
    """Session has already completed or been abandoned."""


class ConsentDeniedError(BackendError):
    """Candidate has not granted transcript recording consent."""


class ConflictingTurnError(BackendError):
    """Transcript turn sequence or payload conflicts with existing records."""


class BackendConnectionError(BackendError):
    """Network connection to Express backend failed or timed out."""


class BackendSessionClient:
    """Async HTTP client for secure service-to-service communication with Express."""

    def __init__(self, settings: Settings, session: Optional[aiohttp.ClientSession] = None) -> None:
        self._settings = settings
        self._session = session
        self._owns_session = session is None

    async def _get_session(self) -> aiohttp.ClientSession:
        if self._session is None or self._session.closed:
            timeout = aiohttp.ClientTimeout(total=5.0)
            self._session = aiohttp.ClientSession(timeout=timeout)
        return self._session

    def _generate_auth_headers(self) -> Dict[str, str]:
        """Generates single-use authenticated headers for S2S requests."""
        timestamp_ms = str(int(time.time() * 1000))
        nonce = secrets.token_hex(16)
        return {
            "Content-Type": "application/json",
            "X-Internal-Secret": self._settings.INTERNAL_SERVICE_SECRET,
            "X-Internal-Timestamp": timestamp_ms,
            "X-Internal-Nonce": nonce,
        }

    async def fetch_session_context(self, session_id: str) -> InternalSessionContext:
        """Fetches grounded candidate context and consent status for an active session.

        Raises:
            SessionNotFoundError: If session does not exist (404).
            SessionConcludedError: If session is already completed or abandoned (409).
            BackendError: On authentication, authorization, or server failure.
        """
        url = f"{self._settings.BACKEND_INTERNAL_URL.rstrip('/')}/sessions/{session_id}/context"
        headers = self._generate_auth_headers()
        http_session = await self._get_session()

        try:
            async with http_session.get(url, headers=headers) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    return InternalSessionContext.model_validate(data)
                elif resp.status == 404:
                    raise SessionNotFoundError(f"Session {session_id} not found.", status_code=404)
                elif resp.status == 409:
                    raise SessionConcludedError(
                        f"Session {session_id} has already concluded.", status_code=409
                    )
                elif resp.status in (401, 403):
                    body = await resp.text()
                    raise BackendError(
                        f"Backend rejected S2S authentication (HTTP {resp.status}): {body}",
                        status_code=resp.status,
                    )
                else:
                    body = await resp.text()
                    raise BackendError(
                        f"Backend context request failed (HTTP {resp.status}): {body}",
                        status_code=resp.status,
                    )
        except aiohttp.ClientError as err:
            logger.error("Failed to connect to backend at %s: %s", url, err)
            raise BackendConnectionError(f"Could not connect to backend: {err}") from err

    async def post_transcript_turn(
        self, session_id: str, turn: TranscriptTurnPayload, consent_granted: bool
    ) -> Dict[str, Any]:
        """Persists a finalized conversational turn to the Express backend.

        If consent_granted is False, skips sending immediately without storing content.
        """
        if not consent_granted:
            logger.debug(
                "Skipping transcript persistence for session %s: consent was not granted.",
                session_id,
            )
            return {"status": "consent_denied_skipped", "turnId": turn.turnId, "seq": turn.seq}

        url = f"{self._settings.BACKEND_INTERNAL_URL.rstrip('/')}/sessions/{session_id}/transcript"
        headers = self._generate_auth_headers()
        http_session = await self._get_session()
        payload = turn.model_dump(exclude_none=True)

        try:
            async with http_session.post(url, headers=headers, json=payload) as resp:
                if resp.status in (200, 201):
                    return await resp.json()
                elif resp.status == 403:
                    raise ConsentDeniedError(
                        "Backend rejected transcript: candidate consent not granted.",
                        status_code=403,
                    )
                elif resp.status == 409:
                    raise ConflictingTurnError(
                        f"Conflict persisting turn {turn.turnId} (seq {turn.seq})",
                        status_code=409,
                    )
                else:
                    body = await resp.text()
                    raise BackendError(
                        f"Failed to persist transcript turn (HTTP {resp.status}): {body}",
                        status_code=resp.status,
                    )
        except aiohttp.ClientError as err:
            logger.error("Failed to post transcript turn to backend: %s", err)
            raise BackendConnectionError(f"Transcript persistence failed: {err}") from err

    async def close(self) -> None:
        """Closes the underlying HTTP session if owned by this client."""
        if self._owns_session and self._session and not self._session.closed:
            await self._session.close()

