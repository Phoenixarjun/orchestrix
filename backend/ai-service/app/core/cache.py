import asyncio
import json
import logging
import math
from redis.asyncio import ConnectionPool, Redis
from app.core.config import settings

logger = logging.getLogger(__name__)


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class AICache:
    SEMANTIC_SIMILARITY_THRESHOLD = 0.94
    MAX_SEMANTIC_ENTRIES = 100

    def __init__(self):
        self.pool = ConnectionPool.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            max_connections=50,
        )
        self.client = Redis(connection_pool=self.pool)
        self.CACHE_TTL_SECONDS = 86400

    def _generate_key(self, role: str, compressed_prompt: str) -> str:
        safe_prompt = compressed_prompt.strip().lower()
        return f"ai_cache:{role}:{safe_prompt}"

    def _semantic_key(self, role: str) -> str:
        return f"ai_cache_semantic:{role}"

    async def get_cached_response(self, role: str, compressed_prompt: str) -> dict | None:
        key = self._generate_key(role, compressed_prompt)
        try:
            cached_data = await self.client.get(key)
            if cached_data:
                logger.info(f"CACHE HIT for key: {key}")
                return json.loads(cached_data)

            logger.info(f"CACHE MISS for key: {key}")
            return None
        except Exception as e:
            logger.error(f"Valkey Cache Error (Get): {str(e)}")
            return None

    async def set_cached_response(self, role: str, compressed_prompt: str, response_data: dict):
        key = self._generate_key(role, compressed_prompt)
        try:
            payload = dict(response_data)
            if "(Cached)" not in payload.get("routed_agent", ""):
                payload["routed_agent"] = f"{payload.get('routed_agent', '')} (Cached)"

            await self.client.setex(
                name=key,
                time=self.CACHE_TTL_SECONDS,
                value=json.dumps(payload),
            )
            logger.debug(f"Saved response to cache: {key}")
        except Exception as e:
            logger.error(f"Valkey Cache Error (Set): {str(e)}")

    async def get_semantic_cached_response(
        self, role: str, compressed_prompt: str, embed_fn
    ) -> dict | None:
        sem_key = self._semantic_key(role)
        try:
            raw_entries = await self.client.lrange(sem_key, 0, self.MAX_SEMANTIC_ENTRIES - 1)
            if not raw_entries:
                return None

            query_vector = await asyncio.to_thread(embed_fn, compressed_prompt)
            best_score = 0.0
            best_response = None

            for raw_entry in raw_entries:
                entry = json.loads(raw_entry)
                score = _cosine_similarity(query_vector, entry.get("embedding", []))
                if score > best_score:
                    best_score = score
                    best_response = entry.get("response_data")

            if best_score >= self.SEMANTIC_SIMILARITY_THRESHOLD and best_response:
                logger.info(f"SEMANTIC CACHE HIT (score={best_score:.3f}) for role={role}")
                return dict(best_response)
            return None
        except Exception as e:
            logger.error(f"Semantic Cache Error (Get): {str(e)}")
            return None

    async def set_semantic_cached_response(
        self, role: str, compressed_prompt: str, response_data: dict, embed_fn
    ):
        sem_key = self._semantic_key(role)
        try:
            vector = await asyncio.to_thread(embed_fn, compressed_prompt)
            payload = dict(response_data)
            if "(Cached)" not in payload.get("routed_agent", ""):
                payload["routed_agent"] = f"{payload.get('routed_agent', '')} (Cached)"

            entry = json.dumps({"embedding": vector, "response_data": payload})
            await self.client.lpush(sem_key, entry)
            await self.client.ltrim(sem_key, 0, self.MAX_SEMANTIC_ENTRIES - 1)
            await self.client.expire(sem_key, self.CACHE_TTL_SECONDS)
        except Exception as e:
            logger.error(f"Semantic Cache Error (Set): {str(e)}")

    async def invalidate_catalog_cache(self):
        try:
            async for key in self.client.scan_iter(match="ai_cache*"):
                await self.client.delete(key)
            logger.info("Invalidated AI catalog cache entries after product event.")
        except Exception as e:
            logger.error(f"Cache invalidation failed: {str(e)}")

    async def close(self):
        await self.client.aclose()


ai_cache = AICache()