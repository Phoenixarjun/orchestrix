import asyncio
import logging
from aiokafka import AIOKafkaConsumer
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.services.event_handler import CatalogEventHandler

logger = logging.getLogger(__name__)

class KafkaConsumerService:
    def __init__(self):
        self.consumer = None
        self.consume_task = None

    async def start(self):
        """Starts the Kafka consumer in the background."""
        self.consumer = AIOKafkaConsumer(
            settings.KAFKA_CATALOG_TOPIC,
            bootstrap_servers=settings.KAFKA_BROKER_URL,
            group_id=settings.KAFKA_CONSUMER_GROUP,
            auto_offset_reset="earliest"
        )
        await self.consumer.start()
        logger.info(f"Started Kafka Consumer on topic: {settings.KAFKA_CATALOG_TOPIC}")
        
        # Run the listening loop as an asyncio background task
        self.consume_task = asyncio.create_task(self._consume_loop())

    async def _consume_loop(self):
        try:
            async for msg in self.consumer:
                raw_message = msg.value.decode("utf-8")
                logger.debug(f"Received message: {raw_message}")
                
                # Use a fresh DB session for each event to prevent transaction locking
                async with AsyncSessionLocal() as db:
                    await CatalogEventHandler.process_product_event(raw_message, db)
        except asyncio.CancelledError:
            logger.info("Kafka consume loop cancelled.")
        except Exception as e:
            logger.error(f"Kafka consumer crashed: {str(e)}")

    async def stop(self):
        """Gracefully shuts down the consumer."""
        if self.consume_task:
            self.consume_task.cancel()
        if self.consumer:
            await self.consumer.stop()
            logger.info("Kafka Consumer stopped.")

# Global instance to be managed by FastAPI
kafka_service = KafkaConsumerService()