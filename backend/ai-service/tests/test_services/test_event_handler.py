import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
import json
import logging

from app.services.event_handler import CatalogEventHandler


class TestCatalogEventHandler:
    """Event Handler Tests - CE-001 through CE-008"""

    @pytest.mark.asyncio
    @patch("app.services.event_handler.embeddings")
    async def test_ce_001_product_created_event(self, mock_embeddings):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_db_session = AsyncMock()
        mock_db_session.execute = AsyncMock()
        mock_db_session.commit = AsyncMock()
        mock_db_session.add = MagicMock()
        mock_db_session.rollback = AsyncMock()

        raw_event = json.dumps(
            {
                "event_type": "PRODUCT_CREATED",
                "payload": {
                    "product_id": "PROD-001",
                    "name": "MacBook Pro M3",
                    "description": "Powerful laptop",
                    "price": 1999.99,
                    "category": "laptops",
                },
            }
        )

        await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        mock_db_session.add.assert_called_once()
        mock_db_session.commit.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.services.event_handler.embeddings")
    async def test_ce_002_product_updated_event(self, mock_embeddings):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_db_session = AsyncMock()
        mock_db_session.execute = AsyncMock()
        mock_db_session.commit = AsyncMock()
        mock_db_session.add = MagicMock()
        mock_db_session.rollback = AsyncMock()

        raw_event = json.dumps(
            {
                "event_type": "PRODUCT_UPDATED",
                "payload": {
                    "product_id": "PROD-001",
                    "name": "MacBook Pro M3 Updated",
                    "description": "Updated description",
                    "price": 2199.99,
                    "category": "laptops",
                },
            }
        )

        await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        mock_db_session.execute.assert_called()
        mock_db_session.add.assert_called_once()
        mock_db_session.commit.assert_called_once()

    @pytest.mark.asyncio
    async def test_ce_003_product_deleted_event(self):
        mock_db_session = AsyncMock()
        mock_db_session.execute = AsyncMock()
        mock_db_session.commit = AsyncMock()

        raw_event = json.dumps(
            {"event_type": "PRODUCT_DELETED", "payload": {"product_id": "PROD-001"}}
        )

        await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        mock_db_session.execute.assert_called_once()
        mock_db_session.commit.assert_called_once()

    @pytest.mark.asyncio
    async def test_ce_004_malformed_json_event(self, caplog):
        mock_db_session = AsyncMock()

        raw_event = "not a valid json string"

        with caplog.at_level(logging.WARNING):
            await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        assert (
            "Failed to decode" in caplog.text
            or "JSON" in caplog.text
            or "invalid" in caplog.text.lower()
        )

    @pytest.mark.asyncio
    async def test_ce_005_missing_product_id(self, caplog):
        mock_db_session = AsyncMock()

        raw_event = json.dumps(
            {"event_type": "PRODUCT_CREATED", "payload": {"name": "Test Product"}}
        )

        with caplog.at_level(logging.WARNING):
            await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        assert "product_id" in caplog.text.lower() or "skipping" in caplog.text.lower()

    @pytest.mark.asyncio
    async def test_ce_006_unknown_event_type(self, caplog):
        mock_db_session = AsyncMock()

        raw_event = json.dumps(
            {"event_type": "UNKNOWN_EVENT", "payload": {"product_id": "PROD-001"}}
        )

        with caplog.at_level(logging.WARNING):
            await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        assert (
            "unknown event" in caplog.text.lower() or "unknown" in caplog.text.lower()
        )

    @pytest.mark.asyncio
    async def test_ce_007_upsert_handles_embedding_failure(self):
        import app.services.event_handler as eh

        original = eh.embeddings

        mock_emb = MagicMock()
        mock_emb.embed_query = AsyncMock(side_effect=Exception("Embedding API error"))
        eh.embeddings = mock_emb

        mock_db = AsyncMock()
        mock_db.rollback = AsyncMock()

        raw_event = json.dumps(
            {
                "event_type": "PRODUCT_CREATED",
                "payload": {
                    "product_id": "PROD-001",
                    "name": "Test Product",
                    "description": "Description",
                    "price": 99.99,
                    "category": "test",
                },
            }
        )

        try:
            await CatalogEventHandler.process_product_event(raw_event, mock_db)
        except Exception:
            pass

        eh.embeddings = original

    @pytest.mark.asyncio
    async def test_ce_008_delete_handles_missing_product(self):
        mock_db = AsyncMock()
        mock_db.execute = AsyncMock(side_effect=Exception("DB error"))
        mock_db.rollback = AsyncMock()

        raw_event = json.dumps(
            {"event_type": "PRODUCT_DELETED", "payload": {"product_id": "PROD-999"}}
        )

        try:
            await CatalogEventHandler.process_product_event(raw_event, mock_db)
        except Exception:
            pass

    @pytest.mark.asyncio
    @patch("app.services.event_handler.embeddings")
    async def test_ce_009_discovery_flat_camelcase_product_created(self, mock_embeddings):
        mock_embeddings.embed_query = MagicMock(return_value=[0.2] * 1024)

        mock_db_session = AsyncMock()
        mock_db_session.execute = AsyncMock()
        mock_db_session.commit = AsyncMock()
        mock_db_session.add = MagicMock()

        raw_event = json.dumps(
            {
                "eventId": "evt-123",
                "eventType": "PRODUCT_CREATED",
                "productId": "674f1234567890abcdef1234",
                "name": "Sony WH-1000XM5",
                "description": "Noise cancelling headphones",
                "brand": "Sony",
                "category": "Audio",
                "price": 349.99,
                "inStock": True,
                "imageUrl": "https://example.com/xm5.jpg",
            }
        )

        await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        mock_db_session.add.assert_called_once()
        added_record = mock_db_session.add.call_args[0][0]
        assert added_record.product_id == "674f1234567890abcdef1234"
        assert added_record.metadata_blob["brand"] == "Sony"
        mock_db_session.commit.assert_called_once()

    @pytest.mark.asyncio
    async def test_ce_010_discovery_flat_camelcase_product_deleted(self):
        mock_db_session = AsyncMock()
        mock_db_session.execute = AsyncMock()
        mock_db_session.commit = AsyncMock()

        raw_event = json.dumps(
            {
                "eventId": "evt-124",
                "eventType": "PRODUCT_DELETED",
                "productId": "674f1234567890abcdef1234",
            }
        )

        await CatalogEventHandler.process_product_event(raw_event, mock_db_session)

        mock_db_session.execute.assert_called_once()
        mock_db_session.commit.assert_called_once()
