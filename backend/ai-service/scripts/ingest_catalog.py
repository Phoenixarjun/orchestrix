import sys
import os
import asyncio
import uuid

# Add the project root (parent directory of 'scripts') to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from langchain_nvidia_ai_endpoints import NVIDIAEmbeddings
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import AsyncSessionLocal
from app.models.domain import ProductEmbedding
from app.core.config import settings

# 1. Load the NVIDIA Embedding Model
print("Connecting to NVIDIA API (nv-embedqa-e5-v5)...")
embeddings = NVIDIAEmbeddings(
    model="nvidia/nv-embedqa-e5-v5",
    nvidia_api_key=settings.NVIDIA_API_KEY,
    truncate="END" # Automatically handles text that is slightly too long
)

CATALOG_DATA = [
    {
        "product_id": "PROD-101",
        "name": "Orchestrix Pro Laptop 14-inch",
        "description": "High-performance laptop for software engineers. Features an M-class silicon chip, 32GB RAM, 1TB SSD, and a brilliant Retina display. Perfect for running Docker, Kubernetes, and local LLMs.",
        "category": "Electronics",
        "price": 1999.00
    },
    {
        "product_id": "PROD-102",
        "name": "ErgoMesh Office Chair",
        "description": "Premium ergonomic office chair with lumbar support, adjustable armrests, and a breathable mesh back. Designed for 8+ hours of comfortable coding.",
        "category": "Furniture",
        "price": 299.50
    },
    {
        "product_id": "PROD-103",
        "name": "Mechanical Keyboard - Tactile Brown",
        "description": "75% layout mechanical keyboard with tactile brown switches. Features customizable RGB backlighting, hot-swappable PCB, and PBT keycaps.",
        "category": "Accessories",
        "price": 129.99
    }
]

async def seed_database():
    async with AsyncSessionLocal() as db:
        print("Embedding and storing products using NVIDIA Nemotron...")
        
        for item in CATALOG_DATA:
            page_content = f"Product: {item['name']}\nDescription: {item['description']}\nPrice: ${item['price']}"
            
            # Make the API call to NVIDIA to get the 1024-dimensional vector
            vector = embeddings.embed_query(page_content)
            
            db_record = ProductEmbedding(
                id=str(uuid.uuid4()),
                product_id=item["product_id"],
                content=page_content,
                embedding=vector,
                metadata_blob={"category": item["category"], "price": item["price"]}
            )
            db.add(db_record)
            
        await db.commit()
        print(f"Successfully ingested {len(CATALOG_DATA)} products into the RAG database!")

if __name__ == "__main__":
    asyncio.run(seed_database())