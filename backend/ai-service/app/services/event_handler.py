import asyncio
import json
import logging
import uuid
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.cache import ai_cache
from app.core.llm_factory import EmbeddingFactory
from app.models.domain import ProductEmbedding

logger = logging.getLogger(__name__)

embeddings = EmbeddingFactory.get_embeddings("nvidia")


def _normalize_product_event(event: dict) -> tuple[str | None, dict]:
    event_type = event.get("eventType") or event.get("event_type")
    if isinstance(event.get("payload"), dict):
        payload = dict(event["payload"])
    else:
        payload = dict(event)

    product_id = payload.get("productId") or payload.get("product_id") or payload.get("id")
    if product_id:
        payload["product_id"] = str(product_id)

    return event_type, payload


class CatalogEventHandler:

    @staticmethod
    async def process_product_event(raw_event: str, db: AsyncSession):
        try:
            event = json.loads(raw_event)
            event_type, payload = _normalize_product_event(event)
            product_id = payload.get("product_id")

            if not product_id:
                logger.warning("Event missing product_id. Skipping.")
                return

            if event_type in ["PRODUCT_CREATED", "PRODUCT_UPDATED"]:
                logger.info(f"Processing UPSERT for product: {product_id}")
                await CatalogEventHandler._upsert_vector(payload, db)
                await ai_cache.invalidate_catalog_cache()

            elif event_type == "PRODUCT_DELETED":
                logger.info(f"Processing DELETE for product: {product_id}")
                await CatalogEventHandler._delete_vector(product_id, db)
                await ai_cache.invalidate_catalog_cache()

            else:
                logger.warning(f"Unknown event type: {event_type}")

        except json.JSONDecodeError:
            logger.error("Failed to decode Kafka event. Invalid JSON.")
        except Exception as e:
            logger.error(f"Error processing event: {str(e)}")

    @staticmethod
    async def _upsert_vector(product_data: dict, db: AsyncSession):
        product_id = product_data["product_id"]
        name = product_data.get("name", "Unknown Product")
        brand = product_data.get("brand", "")
        description = product_data.get("description", "")
        price = product_data.get("price", 0.0)
        page_content = f"Product: {name}\nBrand: {brand}\nDescription: {description}\nPrice: ${price}"

        try:
            vector = await asyncio.to_thread(embeddings.embed_query, page_content)
        except Exception as e:
            logger.error(f"Failed to generate embedding for {product_id}. Aborting DB execution: {e}")
            raise

        try:
            await db.execute(delete(ProductEmbedding).where(ProductEmbedding.product_id == product_id))

            new_record = ProductEmbedding(
                id=str(uuid.uuid4()),
                product_id=product_id,
                content=page_content,
                embedding=vector,
                metadata_blob={
                    "name": name,
                    "brand": brand,
                    "category": product_data.get("category"),
                    "price": price,
                    "inStock": product_data.get("inStock", product_data.get("in_stock", True)),
                    "imageUrl": product_data.get("imageUrl", product_data.get("image_url")),
                },
            )
            db.add(new_record)
            await db.commit()
        except Exception as e:
            await db.rollback()
            logger.error(f"Database transaction failed for {product_id}: {e}")
            raise

    @staticmethod
    async def _delete_vector(product_id: str, db: AsyncSession):
        await db.execute(delete(ProductEmbedding).where(ProductEmbedding.product_id == product_id))
        await db.commit()