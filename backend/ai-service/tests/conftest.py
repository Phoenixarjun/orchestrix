import asyncio
from datetime import date
from types import SimpleNamespace
from typing import AsyncGenerator, Generator
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from langchain_core.messages import AIMessage

from app.api.chat import router as chat_router
from app.core.cache import ai_cache
from app.core.database import get_db
from main import app as real_app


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

    stats_row = SimpleNamespace(
        total_interactions=5,
        avg_latency=120.5,
        min_latency=50,
        max_latency=300,
        total_raw_tokens=500,
        total_toon_tokens=350,
        total_blocked=1,
    )

    stats_result = MagicMock()
    stats_result.one.return_value = stats_row

    intent_result = MagicMock()
    intent_result.all.return_value = [("catalog_agent", 4), ("BLOCKED", 1)]

    model_result = MagicMock()
    model_result.all.return_value = [("nvidia_nim/meta/llama3-8b-instruct", 4)]

    security_result = MagicMock()
    security_result.all.return_value = [("CRITICAL", 1)]

    trends_result = MagicMock()
    trends_result.all.return_value = [(date(2026, 12, 1), 500, 350)]

    async def execute_side_effect(*args, **kwargs):
        call_index = session.execute.call_count
        mapping = {
            1: stats_result,
            2: intent_result,
            3: model_result,
            4: security_result,
            5: trends_result,
        }
        return mapping.get(((call_index - 1) % 5) + 1, stats_result)

    session.execute = AsyncMock(side_effect=execute_side_effect)
    return session


@pytest_asyncio.fixture
async def mock_redis() -> AsyncGenerator[AsyncMock, None]:
    redis_mock = AsyncMock()
    redis_mock.get = AsyncMock(return_value=None)
    redis_mock.setex = AsyncMock(return_value=None)
    redis_mock.lrange = AsyncMock(return_value=[])
    redis_mock.lpush = AsyncMock(return_value=1)
    redis_mock.ltrim = AsyncMock(return_value=None)
    redis_mock.expire = AsyncMock(return_value=None)
    redis_mock.aclose = AsyncMock()
    yield redis_mock


@pytest_asyncio.fixture
async def test_app(
    mock_db_session: AsyncMock,
    mock_redis: AsyncMock,
) -> AsyncGenerator[FastAPI, None]:
    async def override_get_db():
        yield mock_db_session

    async def fake_astream_events(initial_state, config=None, version="v2"):
        yield {
            "event": "on_chat_model_stream",
            "metadata": {"langgraph_node": "catalog_agent"},
            "data": {"chunk": SimpleNamespace(content="We have MacBook Pro laptops.")},
        }
        yield {
            "event": "on_chain_end",
            "name": "LangGraph",
            "data": {
                "output": {
                    "messages": [AIMessage(content="We have MacBook Pro laptops.")],
                    "next_agent": "catalog_agent",
                    "routed_model": "nvidia_nim/meta/llama3-8b-instruct",
                }
            },
        }

    mock_graph = MagicMock()
    mock_graph.ainvoke = AsyncMock(
        return_value={
            "messages": [AIMessage(content="Test response from catalog")],
            "next_agent": "catalog_agent",
            "routed_model": "nvidia_nim/meta/llama3-8b-instruct",
        }
    )
    mock_graph.astream_events = fake_astream_events

    mock_embeddings = MagicMock()
    mock_embeddings.embed_query = MagicMock(return_value=[0.1] * 1024)

    real_app.dependency_overrides[get_db] = override_get_db
    original_client = ai_cache.client
    ai_cache.client = mock_redis

    with patch("app.api.chat.app_graph", mock_graph), patch(
        "app.api.chat.embeddings", mock_embeddings
    ), patch("app.api.chat.CallbackHandler", return_value=MagicMock()):
        yield real_app

    ai_cache.client = original_client
    real_app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def client(test_app: FastAPI) -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
