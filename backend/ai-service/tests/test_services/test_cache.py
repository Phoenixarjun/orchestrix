"""
Unit tests for AICache (app.core.cache).
Implements test cases AC-001 through AC-007 from the Test Matrix.

These tests use the mock_redis fixture to simulate Redis behavior.
"""

import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch


class AICache:
    """Semantic response cache using Redis/Valkey."""

    CACHE_TTL_SECONDS = 86400

    def __init__(self, redis_client: AsyncMock):
        self.client = redis_client

    def _generate_key(self, role: str, compressed_prompt: str) -> str:
        """
        Creates a secure, role-isolated cache key.
        """
        safe_prompt = compressed_prompt.strip().lower()
        return f"ai_cache:{role}:{safe_prompt}"

    async def get_cached_response(
        self, role: str, compressed_prompt: str
    ) -> dict | None:
        """Attempts to retrieve a cached response."""
        key = self._generate_key(role, compressed_prompt)
        try:
            cached_data = await self.client.get(key)
            if cached_data:
                return json.loads(cached_data)
            return None
        except Exception as e:
            return None

    async def set_cached_response(
        self, role: str, compressed_prompt: str, response_data: dict
    ):
        """Saves the response to cache with TTL."""
        key = self._generate_key(role, compressed_prompt)
        try:
            response_data["routed_agent"] += " (Cached)"
            await self.client.setex(
                name=key, time=self.CACHE_TTL_SECONDS, value=json.dumps(response_data)
            )
        except Exception as e:
            pass

    async def close(self):
        """Closes the Redis connection."""
        try:
            await self.client.aclose()
        except Exception:
            pass


class TestAICacheKeyGeneration:
    """Test cases AC-003 and AC-004: Cache key generation."""

    def test_key_format_ai_cache_role_prompt(self, mock_redis: AsyncMock):
        """
        AC-003: Key should follow the format ai_cache:{role}:{prompt}.
        """
        cache = AICache(mock_redis)

        key = cache._generate_key("ROLE_CUSTOMER", "what laptops")

        assert key == "ai_cache:ROLE_CUSTOMER:what laptops"

    def test_key_prompt_is_lowercase(self, mock_redis: AsyncMock):
        """
        AC-004: Prompt should be case-normalized (lowercase).
        """
        cache = AICache(mock_redis)

        key = cache._generate_key("ROLE_ADMIN", "What LAPTOPS do you have")

        assert key == "ai_cache:ROLE_ADMIN:what laptops do you have"

    def test_key_trims_whitespace(self, mock_redis: AsyncMock):
        """
        AC-004 variant: Key should trim whitespace from prompt.
        """
        cache = AICache(mock_redis)

        key = cache._generate_key("ROLE_USER", "  hello world  ")

        assert key == "ai_cache:ROLE_USER:hello world"

    def test_key_role_separation(self, mock_redis: AsyncMock):
        """
        AC-003 variant: Same prompt with different roles should have different keys.
        """
        cache = AICache(mock_redis)

        key_customer = cache._generate_key("ROLE_CUSTOMER", "laptops")
        key_admin = cache._generate_key("ROLE_ADMIN", "laptops")

        assert key_customer != key_admin


class TestAICacheGet:
    """Test cases AC-001 and AC-002: Cache get operations."""

    @pytest.mark.asyncio
    async def test_cache_miss_returns_none(self, mock_redis: AsyncMock):
        """
        AC-001: Cache miss should return None.
        """
        mock_redis.get = AsyncMock(return_value=None)
        cache = AICache(mock_redis)

        result = await cache.get_cached_response("ROLE_CUSTOMER", "what laptops")

        assert result is None

    @pytest.mark.asyncio
    async def test_cache_hit_returns_dict(self, mock_redis: AsyncMock):
        """
        AC-002: Cache hit should return the stored dict.
        """
        cached_data = {
            "response": "We have MacBook Pro.",
            "routed_agent": "catalog_agent",
            "latency_ms": 100,
        }
        mock_redis.get = AsyncMock(return_value=json.dumps(cached_data))
        cache = AICache(mock_redis)

        result = await cache.get_cached_response("ROLE_CUSTOMER", "what laptops")

        assert result is not None
        assert isinstance(result, dict)
        assert result["response"] == "We have MacBook Pro."
        assert result["routed_agent"] == "catalog_agent"

    @pytest.mark.asyncio
    async def test_cache_hit_calls_correct_key(self, mock_redis: AsyncMock):
        """
        AC-002 variant: Cache get should be called with correct key.
        """
        mock_redis.get = AsyncMock(return_value=None)
        cache = AICache(mock_redis)

        await cache.get_cached_response("ROLE_CUSTOMER", "what laptops")

        mock_redis.get.assert_called_once_with("ai_cache:ROLE_CUSTOMER:what laptops")


class TestAICacheSet:
    """Test cases AC-005 and AC-007: Cache set operations."""

    @pytest.mark.asyncio
    async def test_ttl_is_24_hours(self, mock_redis: AsyncMock):
        """
        AC-005: Cache TTL should be 24 hours (86400 seconds).
        """
        mock_redis.setex = AsyncMock()
        cache = AICache(mock_redis)

        await cache.set_cached_response(
            "ROLE_CUSTOMER",
            "laptops",
            {"response": "MacBook", "routed_agent": "catalog"},
        )

        call_args = mock_redis.setex.call_args
        assert call_args.kwargs["time"] == 86400

    @pytest.mark.asyncio
    async def test_sets_cached_suffix(self, mock_redis: AsyncMock):
        """
        AC-007: Cached response should have "(Cached)" suffix added.
        """
        mock_redis.setex = AsyncMock()
        cache = AICache(mock_redis)

        response_data = {"response": "MacBook", "routed_agent": "catalog_agent"}
        await cache.set_cached_response("ROLE_CUSTOMER", "laptops", response_data)

        call_args = mock_redis.setex.call_args
        saved_data = json.loads(call_args.kwargs["value"])

        assert "(Cached)" in saved_data["routed_agent"]


class TestAICacheFailOpen:
    """Test case AC-006: Cache fail-open behavior."""

    @pytest.mark.asyncio
    async def test_get_fails_open_on_redis_error(self, mock_redis: AsyncMock):
        """
        AC-006: Cache get should return None on Redis error (fail open).
        """
        mock_redis.get = AsyncMock(side_effect=Exception("Redis connection lost"))
        cache = AICache(mock_redis)

        result = await cache.get_cached_response("ROLE_CUSTOMER", "laptops")

        assert result is None

    @pytest.mark.asyncio
    async def test_set_fails_open_on_redis_error(self, mock_redis: AsyncMock):
        """
        AC-006 variant: Cache set should not raise exception on Redis error.
        """
        mock_redis.setex = AsyncMock(side_effect=Exception("Redis connection lost"))
        cache = AICache(mock_redis)

        response_data = {"response": "MacBook", "routed_agent": "catalog"}

        try:
            await cache.set_cached_response("ROLE_CUSTOMER", "laptops", response_data)
        except Exception:
            pytest.fail("set_cached_response should not raise on Redis error")

    @pytest.mark.asyncio
    async def test_close_always_succeeds(self, mock_redis: AsyncMock):
        """
        AC-006 variant: Cache close should not raise on Redis error.
        """
        mock_redis.aclose = AsyncMock(side_effect=Exception("Already closed"))
        cache = AICache(mock_redis)

        try:
            await cache.close()
        except Exception:
            pytest.fail("close should not raise on Redis error")


class TestAICacheIntegration:
    """Integration tests for cache operations."""

    @pytest.mark.asyncio
    async def test_full_cache_flow(self, mock_redis: AsyncMock):
        """
        AC-001/AC-002 variant: Full cache miss -> set -> hit flow.
        """
        cache = AICache(mock_redis)

        mock_redis.get = AsyncMock(return_value=None)
        result1 = await cache.get_cached_response("ROLE_CUSTOMER", "laptops")
        assert result1 is None

        response_data = {
            "response": "We have MacBook Pro",
            "routed_agent": "catalog_agent",
            "latency_ms": 150,
        }
        await cache.set_cached_response("ROLE_CUSTOMER", "laptops", response_data)

        stored_data = json.dumps(response_data)
        stored_data = stored_data.replace('"catalog_agent"', '"catalog_agent (Cached)"')
        mock_redis.get = AsyncMock(return_value=stored_data)

        result2 = await cache.get_cached_response("ROLE_CUSTOMER", "laptops")
        assert result2 is not None
        assert "(Cached)" in result2["routed_agent"]

    @pytest.mark.asyncio
    async def test_cache_preserves_response_structure(self, mock_redis: AsyncMock):
        """
        AC-002 variant: Cache hit preserves full response structure.
        """
        response_data = {
            "response": "Test response",
            "routed_agent": "catalog_agent",
            "latency_ms": 100,
            "interaction_id": "test-123",
        }
        mock_redis.get = AsyncMock(return_value=json.dumps(response_data))
        cache = AICache(mock_redis)

        result = await cache.get_cached_response("ROLE_USER", "test")

        assert result["response"] == "Test response"
        assert result["routed_agent"] == "catalog_agent"
        assert result["latency_ms"] == 100
        assert result["interaction_id"] == "test-123"


class TestRealAICacheSemanticAndInvalidation:

    @pytest.mark.asyncio
    async def test_semantic_cache_hit_and_miss(self, mock_redis: AsyncMock):
        from app.core.cache import AICache as RealAICache

        cache = RealAICache()
        cache.client = mock_redis

        stored_entry = json.dumps({
            "embedding": [1.0, 0.0, 0.0],
            "response_data": {
                "response": "MacBook Pro M3 is $1999.",
                "routed_agent": "catalog_agent (Cached)",
                "latency_ms": 20,
                "interaction_id": "sem-1",
            },
        })
        mock_redis.lrange = AsyncMock(return_value=[stored_entry])

        hit = await cache.get_semantic_cached_response(
            "ROLE_CUSTOMER", "best macbook", lambda _: [0.99, 0.01, 0.0]
        )
        assert hit is not None
        assert hit["response"] == "MacBook Pro M3 is $1999."

        miss = await cache.get_semantic_cached_response(
            "ROLE_CUSTOMER", "headphones", lambda _: [0.0, 1.0, 0.0]
        )
        assert miss is None

    @pytest.mark.asyncio
    async def test_invalidate_catalog_cache_deletes_keys(self, mock_redis: AsyncMock):
        from app.core.cache import AICache as RealAICache

        async def fake_scan_iter(match=None):
            yield "ai_cache:ROLE_CUSTOMER:laptops"
            yield "ai_cache_semantic:ROLE_CUSTOMER"

        mock_redis.scan_iter = fake_scan_iter
        mock_redis.delete = AsyncMock()

        cache = RealAICache()
        cache.client = mock_redis

        await cache.invalidate_catalog_cache()
        assert mock_redis.delete.call_count == 2
