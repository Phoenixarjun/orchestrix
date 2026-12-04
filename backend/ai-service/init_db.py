import asyncio
from sqlalchemy import text
from app.core.database import engine, Base
from app.models.domain import ProductEmbedding, AITelemetryLog

async def setup_database():
    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_product_embeddings_hnsw "
                "ON product_embeddings USING hnsw (embedding vector_cosine_ops);"
            )
        )

if __name__ == "__main__":
    asyncio.run(setup_database())