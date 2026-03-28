import asyncio
from sqlalchemy import text
from app.core.database import engine, Base
from app.models.domain import ProductEmbedding, AITelemetryLog

async def setup_database():
    async with engine.begin() as conn:
        print("Enabling pgvector extension...")
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        
        print("Creating tables...")
        await conn.run_sync(Base.metadata.create_all)
        
    print("Database initialized successfully!")

if __name__ == "__main__":
    asyncio.run(setup_database())