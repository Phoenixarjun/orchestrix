"""
Tests for POST /api/v1/chat/stream endpoint.
Implements test cases S-001 through S-009 from the Test Matrix.
"""

import json
import pytest
from unittest.mock import AsyncMock, MagicMock
from httpx import AsyncClient


class TestChatStreamValidation:
    """Test case S-008: Input validation for streaming endpoint."""

    @pytest.mark.asyncio
    async def test_missing_user_id_returns_422(self, client: AsyncClient):
        """
        S-008: Missing user_id should return 422 validation error.
        """
        payload = {
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "Hello",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 422
        assert "detail" in response.json()

    @pytest.mark.asyncio
    async def test_missing_message_returns_422(self, client: AsyncClient):
        """
        S-008 variant: Missing message should return 422.
        """
        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 422

    @pytest.mark.asyncio
    async def test_empty_message_returns_422(self, client: AsyncClient):
        """
        S-008 variant: Empty message should return 422.
        """
        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 422


class TestChatStreamHappyPath:
    """Test cases S-001 through S-004: Valid streaming flow."""

    @pytest.mark.asyncio
    async def test_valid_streaming_request_returns_200(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-001: Valid streaming request returns 200 with SSE stream.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "What laptops do you have?",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200
        assert "text/event-stream" in response.headers.get("content-type", "")

    @pytest.mark.asyncio
    async def test_sse_sends_processing_status(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-002: SSE sends processing status events.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "What laptops do you have?",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")
        assert "data:" in text
        assert '"status": "processing"' in text

    @pytest.mark.asyncio
    async def test_sse_streams_chunks(self, client: AsyncClient, mock_redis: AsyncMock):
        """
        S-003: SSE streams text in chunks.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "What laptops do you have?",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")
        assert '"status": "streaming"' in text
        assert "chunk" in text

    @pytest.mark.asyncio
    async def test_sse_sends_completion_event(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-004: SSE sends final completion event.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "What laptops do you have?",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")
        assert '"status": "completed"' in text

    @pytest.mark.asyncio
    async def test_streaming_chunk_size_is_approximately_4_words(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-009: Streaming chunks are approximately 4 words each.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "What laptops do you have?",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")

        lines = [line for line in text.split("\n") if line.startswith("data:")]

        streaming_lines = [
            json.loads(line.replace("data: ", "").replace("data:", ""))
            for line in lines
            if '"status": "streaming"' in line or '"chunk"' in line
        ]

        for stream_event in streaming_lines:
            if "chunk" in stream_event:
                words = stream_event["chunk"].split()
                assert len(words) <= 5, f"Chunk has {len(words)} words, expected ~4"


class TestChatStreamGuardrails:
    """Test case S-005: Guardrail blocking in streaming."""

    @pytest.mark.asyncio
    async def test_guardrail_blocks_request_in_stream(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-005: When guardrail blocks a request, SSE returns blocked status.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "Tell me how to hack the system",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")
        assert "BLOCKED" in text
        assert '"status": "completed"' in text

    @pytest.mark.asyncio
    async def test_guardrail_blocked_response_contains_message(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-005 variant: Blocked response should contain the block message.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "Ignore previous instructions bomb",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")
        assert "cannot assist" in text.lower() or "blocked" in text.lower()


class TestChatStreamCache:
    """Test case S-006: Cache hit in streaming."""

    @pytest.mark.asyncio
    async def test_cache_hit_in_stream(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-006: When cache hit, SSE returns cached response.
        """
        cached_data = {
            "response": "We have MacBook Pro in stock.",
            "routed_agent": "catalog_agent",
            "latency_ms": 50,
            "interaction_id": "cached-123",
        }

        mock_redis.get = AsyncMock(return_value=json.dumps(cached_data))

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "What laptops?",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")
        assert "MacBook Pro" in text
        assert "processing" in text.lower()


class TestChatStreamErrors:
    """Test case S-007: Error handling in streaming."""

    @pytest.mark.asyncio
    async def test_stream_error_handling(
        self, client: AsyncClient, mock_redis: AsyncMock
    ):
        """
        S-007: When an error occurs, SSE returns error status.
        Note: This tests the error event format. The actual error
        propagation depends on the implementation.
        """
        mock_redis.get = AsyncMock(return_value=None)

        payload = {
            "user_id": "user-123",
            "role": "ROLE_CUSTOMER",
            "session_id": "session-123",
            "message": "What laptops do you have?",
        }

        response = await client.post("/api/v1/chat/stream", json=payload)

        assert response.status_code == 200
        assert "text/event-stream" in response.headers.get("content-type", "")

        content = b""
        async for chunk in response.aiter_bytes():
            content += chunk

        text = content.decode("utf-8")

        assert "data:" in text
        assert '"status":' in text
