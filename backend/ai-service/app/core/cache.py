import json
import logging
from redis.asyncio import Redis, ConnectionPool
from app.core.config import settings

logger = logging.getLogger(__name__)

class AICache:
    def __init__(self):
        # We use a connection pool to handle highly concurrent FastAPI requests
        self.pool = ConnectionPool.from_url(
            settings.REDIS_URL, 
            decode_responses=True,
            max_connections=50
        )
        self.client = Redis(connection_pool=self.pool)
        
        # TTL: How long a cached response lives before it expires (e.g., 24 hours)
        self.CACHE_TTL_SECONDS = 86400 

    def _generate_key(self, role: str, compressed_prompt: str) -> str:
        """
        Creates a secure, role-isolated cache key.
        Using the TOON-compressed prompt increases our cache hit rate.
        """
        # Example Key: cache:ROLE_CUSTOMER:best laptop for coding
        safe_prompt = compressed_prompt.strip().lower()
        return f"ai_cache:{role}:{safe_prompt}"

    async def get_cached_response(self, role: str, compressed_prompt: str) -> dict | None:
        """Attempts to retrieve a fully formatted ChatResponse from Valkey."""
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
            return None # Fail open: if cache dies, we just run the LLM normally

    async def set_cached_response(self, role: str, compressed_prompt: str, response_data: dict):
        """Saves the LLM response to Valkey."""
        key = self._generate_key(role, compressed_prompt)
        try:
            # We add a tag so the frontend knows it was served from memory
            response_data["routed_agent"] += " (Cached)"
            
            await self.client.setex(
                name=key,
                time=self.CACHE_TTL_SECONDS,
                value=json.dumps(response_data)
            )
            logger.debug(f"Saved response to cache: {key}")
        except Exception as e:
            logger.error(f"Valkey Cache Error (Set): {str(e)}")

    async def close(self):
        """Gracefully closes the connection pool."""
        await self.client.aclose()

# Global instance for FastAPI
ai_cache = AICache()