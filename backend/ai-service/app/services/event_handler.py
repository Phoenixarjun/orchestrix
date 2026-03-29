import json
import logging
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from langchain_nvidia_ai_endpoints import NVIDIAEmbeddings
from app.models.domain import ProductEmbedding
from app.core.config import settings
from app.core.llm_factory import EmbeddingFactory
import asyncio

logger = logging.getLogger(__name__)

# Load the same NVIDIA model used in your search
embeddings = EmbeddingFactory.get_embeddings("nvidia")

class CatalogEventHandler:
    """Processes Kafka events from the Go Catalog Service to keep pgvector in sync."""
    
    @staticmethod
    async def process_product_event(raw_event: str, db: AsyncSession):
        try:
            event = json.loads(raw_event)
            event_type = event.get("event_type")
            payload = event.get("payload", {})
            product_id = payload.get("product_id")
            
            if not product_id:
                logger.warning("Event missing product_id. Skipping.")
                return

            if event_type in ["PRODUCT_CREATED", "PRODUCT_UPDATED"]:
                logger.info(f"Processing UPSERT for product: {product_id}")
                await CatalogEventHandler._upsert_vector(payload, db)
                
            elif event_type == "PRODUCT_DELETED":
                logger.info(f"Processing DELETE for product: {product_id}")
                await CatalogEventHandler._delete_vector(product_id, db)
                
            else:
                logger.warning(f"Unknown event type: {event_type}")
                
        except json.JSONDecodeError:
            logger.error("Failed to decode Kafka event. Invalid JSON.")
        except Exception as e:
            logger.error(f"Error processing event: {str(e)}")

    @staticmethod
    async def _upsert_vector(product_data: dict, db: AsyncSession):
        """Idempotent Upsert: Guarantee network success before modifying the DB."""
        product_id = product_data["product_id"]
        page_content = f"Product: {product_data.get('name')}\nDescription: {product_data.get('description')}\nPrice: ${product_data.get('price')}"
        
        # 1. External IO first! Offload blocking call to thread
        try:
            vector = await asyncio.to_thread(embeddings.embed_query, page_content)
        except Exception as e:
            logger.error(f"Failed to generate embedding for {product_id}. Aborting DB execution: {e}")
            raise # Let Kafka dead-letter this or retry. Do not touch the DB.

        # 2. Atomic Database Transaction
        try:
            await db.execute(delete(ProductEmbedding).where(ProductEmbedding.product_id == product_id))
            
            new_record = ProductEmbedding(
                id=str(uuid.uuid4()),
                product_id=product_id,
                content=page_content,
                embedding=vector,
                metadata_blob={"category": product_data.get("category"), "price": product_data.get("price")}
            )
            db.add(new_record)
            await db.commit()
        except Exception as e:
            await db.rollback()
            logger.error(f"Database transaction failed for {product_id}: {e}")
            raise

    @staticmethod
    async def _delete_vector(product_id: str, db: AsyncSession):
        """Removes a product from the AI's memory if it's deleted from the main catalog."""
        await db.execute(delete(ProductEmbedding).where(ProductEmbedding.product_id == product_id))
        await db.commit()