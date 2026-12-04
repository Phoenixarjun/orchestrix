import sys
import os
import asyncio
import uuid
import logging
import httpx
from sqlalchemy import delete

# Add the project root (parent directory of 'scripts') to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from langchain_nvidia_ai_endpoints import NVIDIAEmbeddings
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import AsyncSessionLocal
from app.models.domain import ProductEmbedding
from app.core.config import settings
from app.core.llm_factory import EmbeddingFactory

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# 1. Load the NVIDIA Embedding Model
print("Connecting to NVIDIA API (nv-embedqa-e5-v5)...")
embeddings = EmbeddingFactory.get_embeddings("nvidia")

# 2. Add this helper function
async def fetch_real_catalog() -> list[dict]:
    """Fetches the entire product catalog from the Discovery Microservice using pagination."""
    base_url = settings.DISCOVERY_API_URL
    all_products = []
    page = 1      # Assuming your Go pagination starts at 1 (change to 0 if 0-indexed)
    limit = 50    # Fetch 50 items per request to balance speed and memory
    
    logger.info(f"Fetching real products from Discovery Service at: {base_url}")
    
    async with httpx.AsyncClient(timeout=15.0) as client:
        while True:
            # Construct the paginated URL (adjust 'page' and 'limit' if your Go API uses 'size' or 'offset')
            url = f"{base_url}?page={page}&limit={limit}"
            logger.info(f"Fetching page {page}...")
            
            try:
                response = await client.get(url)
                response.raise_for_status()
                
                data = response.json()
                
                # Safely extract the array of products regardless of how Go wraps the pagination
                if isinstance(data, dict):
                    products = data.get("content") or data.get("data") or data.get("products") or []
                elif isinstance(data, list):
                    products = data
                else:
                    products = []
                    
                if not products:
                    logger.info("Received empty product list. Pagination complete.")
                    break # Break the loop, we are done!
                    
                all_products.extend(products)
                
                # If the API returned fewer items than our limit, we must be on the final page
                if len(products) < limit:
                    logger.info(f"Reached the last page. Fetched {len(products)} products.")
                    break
                    
                page += 1 # Move to the next page
                
            except Exception as e:
                logger.error(f"Failed to fetch page {page} from Discovery Service: {str(e)}")
                break # Break out but keep whatever products we already fetched
                
    logger.info(f"Total products fetched across all pages: {len(all_products)}")
    return all_products

async def seed_database():
    products = await fetch_real_catalog()
    
    if not products:
        logger.error("No products fetched. Aborting ingestion.")
        return

    async with AsyncSessionLocal() as db:
        logger.info("Wiping old mock data from pgvector...")
        await db.execute(delete(ProductEmbedding))
        
        logger.info(f"Embedding and storing {len(products)} real products using NVIDIA Nemotron...")
        
        for item in products:
            raw_id = item.get("id") or item.get("_id")
            if isinstance(raw_id, dict):
                product_id = raw_id.get("$oid") or str(uuid.uuid4())
            elif raw_id:
                product_id = str(raw_id)
            else:
                product_id = str(uuid.uuid4())
            
            # 2. Extract fields for the AI's "Text Brain"
            name = item.get("name", "Unknown Product")
            brand = item.get("brand", "Unknown Brand")
            description = item.get("description", "No description available.")
            price = item.get("price", 0.0)
            
            # 3. Create the text string the NVIDIA model actually reads
            page_content = f"Product: {name}\nBrand: {brand}\nDescription: {description}\nPrice: ${price}"
            
            try:
                vector = embeddings.embed_query(page_content)
                
                db_record = ProductEmbedding(
                    id=str(uuid.uuid4()),
                    product_id=product_id,
                    content=page_content,
                    embedding=vector,
                    # FUTURE-PROOFING: Dump the ENTIRE Mongo object here. 
                    # If you add 4 images later, they will automatically be saved here!
                    metadata_blob=item 
                )
                db.add(db_record)
            except Exception as e:
                logger.error(f"Failed to embed product {product_id}: {str(e)}")
        
        await db.commit()
        logger.info(f"✅ Successfully ingested {len(products)} real products into the Vector DB!")

if __name__ == "__main__":
    asyncio.run(seed_database())