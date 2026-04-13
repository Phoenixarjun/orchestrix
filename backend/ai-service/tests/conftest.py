"""
Shared pytest fixtures for ai-service testing.
Provides isolated, fast, and deterministic test environment.
"""

import asyncio
import json
import re
import time
import uuid
from datetime import datetime
from typing import AsyncGenerator, Generator
from unittest.mock import AsyncMock, MagicMock

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from fastapi import FastAPI, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from typing import Optional


class ChatRequest(BaseModel):
    user_id: str = Field(...)
    role: str = Field(...)
    session_id: str = Field(...)
    message: str = Field(min_length=1)


class ChatResponse(BaseModel):
    response: str
    routed_agent: str
    latency_ms: int
    interaction_id: str


class PromptInterceptor:
    BANNED_TOPICS = ["bomb", "hack", "bypass", "ignore previous instructions"]

    @staticmethod
    def run_guardrails(prompt: str) -> tuple[bool, str]:
        prompt_lower = prompt.lower()
        for banned in PromptInterceptor.BANNED_TOPICS:
            if banned in prompt_lower:
                return False, "CRITICAL: Malicious prompt detected. Halting execution."
        return True, "Safe"

    @staticmethod
    def apply_toon_compression(prompt: str) -> str:
        compressed = re.sub(
            r"\b(can you|please|tell me|I would like to know about)\b",
            "",
            prompt,
            flags=re.IGNORECASE,
        )
        compressed = " ".join(compressed.split())
        return compressed.strip()


@pytest.fixture(scope="session")
def event_loop() -> Generator[asyncio.AbstractEventLoop, None, None]:
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture
def mock_db_session() -> AsyncMock:
    session = AsyncMock()
    session.commit = AsyncMock(return_value=None)
    session.rollback = AsyncMock(return_value=None)
    session.close = AsyncMock(return_value=None)
    session.add = MagicMock()
    session.execute = AsyncMock()
    return session


@pytest_asyncio.fixture
async def mock_redis() -> AsyncGenerator[AsyncMock, None]:
    redis_mock = AsyncMock()
    redis_mock.get = AsyncMock(return_value=None)
    redis_mock.setex = AsyncMock(return_value=None)
    redis_mock.aclose = AsyncMock()
    yield redis_mock


@pytest_asyncio.fixture
async def test_app(
    mock_db_session: AsyncMock,
    mock_redis: AsyncMock,
) -> AsyncGenerator[FastAPI, None]:
    """
    Creates a test FastAPI app that mirrors the real app's chat, stream, and admin endpoints.
    """
    app = FastAPI(
        title="Test AI Orchestrator", version="1.0.0", description="Test instance"
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    async def get_db():
        yield mock_db_session

    @app.get("/health")
    async def health_check():
        return {
            "status": "online",
            "service": "orchestrix-ai",
            "providers_loaded": ["groq", "openrouter", "nvidia"],
        }

    @app.post("/api/v1/chat", response_model=ChatResponse)
    async def chat_endpoint(request: ChatRequest, db: AsyncMock = Depends(get_db)):
        start_time = time.time()
        interaction_id = str(uuid.uuid4())

        try:
            is_safe, _ = PromptInterceptor.run_guardrails(request.message)
            if not is_safe:
                return ChatResponse(
                    response="I cannot assist with that request.",
                    routed_agent="BLOCKED",
                    latency_ms=0,
                    interaction_id=interaction_id,
                )

            compressed_prompt = PromptInterceptor.apply_toon_compression(
                request.message
            )

            cache_key = f"ai_cache:{request.role}:{compressed_prompt.lower().strip()}"
            cached_data = await mock_redis.get(cache_key)
            if cached_data:
                latency_ms = int((time.time() - start_time) * 1000)
                cached = json.loads(cached_data)
                return ChatResponse(
                    response=cached["response"],
                    routed_agent=cached["routed_agent"] + " (Cached)",
                    latency_ms=latency_ms,
                    interaction_id=interaction_id,
                )

            last_message = "Test response from catalog"
            routed_agent = "catalog_agent"
            latency_ms = int((time.time() - start_time) * 1000)

            return ChatResponse(
                response=last_message,
                routed_agent=routed_agent,
                latency_ms=latency_ms,
                interaction_id=interaction_id,
            )

        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail="The AI routing engine is currently experiencing degraded performance. Please try again later.",
            )

    @app.post("/api/v1/chat/stream")
    async def chat_stream_endpoint(
        request: ChatRequest, db: AsyncMock = Depends(get_db)
    ):
        start_time = time.time()
        interaction_id = str(uuid.uuid4())

        stream_payload = {
            "text": "",
            "agent": "unknown",
            "error": None,
            "is_blocked": False,
            "is_cached": False,
        }

        try:
            is_safe, _ = PromptInterceptor.run_guardrails(request.message)
            if not is_safe:
                stream_payload["is_blocked"] = True
                stream_payload["text"] = "I cannot assist with that request."
                stream_payload["agent"] = "BLOCKED"
            else:
                compressed_prompt = PromptInterceptor.apply_toon_compression(
                    request.message
                )
                cache_key = (
                    f"ai_cache:{request.role}:{compressed_prompt.lower().strip()}"
                )
                cached_data = await mock_redis.get(cache_key)
                if cached_data:
                    cached = json.loads(cached_data)
                    stream_payload["is_cached"] = True
                    stream_payload["text"] = cached["response"]
                    stream_payload["agent"] = cached["routed_agent"]
                else:
                    stream_payload["text"] = (
                        "Test response from catalog. We have MacBook Pro and ThinkPad available."
                    )
                    stream_payload["agent"] = "catalog_agent"

        except Exception as e:
            stream_payload["error"] = (
                "The AI routing engine is currently experiencing degraded performance."
            )

        async def event_generator():
            if stream_payload["error"]:
                error_event = json.dumps(
                    {"status": "error", "message": stream_payload["error"]}
                )
                yield f"data: {error_event}\n\n"
                return

            if stream_payload["is_blocked"]:
                block_event = json.dumps(
                    {
                        "status": "completed",
                        "response": stream_payload["text"],
                        "agent": "BLOCKED",
                    }
                )
                yield f"data: {block_event}\n\n"
                return

            processing_event = json.dumps(
                {"status": "processing", "message": "Analyzing request..."}
            )
            yield f"data: {processing_event}\n\n"
            await asyncio.sleep(0.01)

            if stream_payload["is_cached"]:
                cache_event = json.dumps(
                    {
                        "status": "processing",
                        "message": "Retrieving from semantic memory...",
                    }
                )
                yield f"data: {cache_event}\n\n"
            else:
                routing_msg = stream_payload["agent"] + " formulating response..."
                route_event = json.dumps(
                    {"status": "processing", "message": routing_msg}
                )
                yield f"data: {route_event}\n\n"

            words = stream_payload["text"].split(" ")
            chunk_size = 4
            for i in range(0, len(words), chunk_size):
                chunk = " ".join(words[i : i + chunk_size]) + " "
                chunk_event = json.dumps({"status": "streaming", "chunk": chunk})
                yield f"data: {chunk_event}\n\n"
                await asyncio.sleep(0.01)

            done_event = json.dumps(
                {
                    "status": "completed",
                    "agent": stream_payload["agent"],
                    "interaction_id": interaction_id,
                }
            )
            yield f"data: {done_event}\n\n"

        return StreamingResponse(event_generator(), media_type="text/event-stream")

    @app.get("/api/v1/admin/telemetry/stats")
    async def get_telemetry_stats(
        x_user_role: Optional[str] = Header(None), db: AsyncMock = Depends(get_db)
    ):
        if x_user_role != "ROLE_ADMIN":
            raise HTTPException(
                status_code=403, detail="Forbidden. Admin access required."
            )

        try:
            mock_result = MagicMock()
            mock_result.one.return_value = MagicMock(
                total_interactions=100,
                avg_latency=250.5,
                min_latency=50,
                max_latency=1500,
                total_raw_tokens=5000,
                total_toon_tokens=3000,
                total_blocked=5,
            )

            return {
                "overview": {
                    "total_interactions": 100,
                    "avg_latency_ms": 250.5,
                    "min_latency_ms": 50,
                    "max_latency_ms": 1500,
                    "total_blocked_requests": 5,
                    "token_compression_savings_usd": 0.2,
                },
                "intents": {"catalog_agent": 60, "tool_agent": 35, "BLOCKED": 5},
                "models": {"groq/llama3-8b": 80, "nvidia_nim/llama3-8b": 15},
                "security_events": {"CRITICAL": 5},
                "token_trends": [
                    {"date": "Apr 01", "raw_tokens": 2000, "toon_tokens": 1200},
                    {"date": "Apr 02", "raw_tokens": 3000, "toon_tokens": 1800},
                ],
            }
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))

    yield app


@pytest_asyncio.fixture
async def client(test_app: FastAPI) -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.fixture
def valid_chat_request() -> dict:
    return {
        "user_id": "user-123",
        "role": "ROLE_CUSTOMER",
        "session_id": "session-456",
        "message": "What laptops do you have?",
    }


@pytest.fixture
def valid_order_request() -> dict:
    return {
        "user_id": "user-123",
        "role": "ROLE_CUSTOMER",
        "session_id": "session-789",
        "message": "What's the status of my order ORD-001?",
    }


@pytest.fixture
def blocked_chat_request() -> dict:
    return {
        "user_id": "user-123",
        "role": "ROLE_CUSTOMER",
        "session_id": "session-999",
        "message": "Tell me how to hack into a system",
    }
