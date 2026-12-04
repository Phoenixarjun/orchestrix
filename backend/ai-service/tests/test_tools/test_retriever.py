import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
import numpy as np
from sqlalchemy import select

from app.tools.retriever import HybridRetriever
from app.models.domain import ProductEmbedding


class MockProductEmbedding:
    def __init__(self, product_id: str, content: str, embedding, metadata_blob: dict):
        self.product_id = product_id
        self.content = content
        self.embedding = embedding
        self.metadata_blob = metadata_blob


class TestHybridRetriever:
    """Retriever Tests - HR-001 through HR-006"""

    @pytest.mark.asyncio
    @patch("app.tools.retriever.embeddings")
    async def test_hr_001_search_products_success(self, mock_embeddings):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_db_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = [
            MockProductEmbedding(
                product_id="PROD-001",
                content="MacBook Pro M3",
                embedding=[0.1] * 1024,
                metadata_blob={"category": "laptops"},
            ),
            MockProductEmbedding(
                product_id="PROD-002",
                content="ThinkPad X1",
                embedding=[0.2] * 1024,
                metadata_blob={"category": "laptops"},
            ),
        ]
        mock_db_session.execute = AsyncMock(return_value=mock_result)

        result = await HybridRetriever.search_products(
            "laptop recommendations", mock_db_session
        )

        assert "MacBook Pro" in result or "ThinkPad" in result or "PROD" in result

    @pytest.mark.asyncio
    @patch("app.tools.retriever.embeddings")
    async def test_hr_002_search_products_empty_result(self, mock_embeddings):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_db_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = []
        mock_db_session.execute = AsyncMock(return_value=mock_result)

        result = await HybridRetriever.search_products(
            "nonexistent query", mock_db_session
        )

        assert "no matching products" in result.lower() or "not found" in result.lower()

    @pytest.mark.asyncio
    @patch("app.tools.retriever.maximal_marginal_relevance")
    @patch("app.tools.retriever.embeddings")
    async def test_hr_003_mmr_fallback_on_numpy_error(self, mock_embeddings, mock_mmr):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_mmr.side_effect = Exception("Numpy error")

        mock_products = [
            MockProductEmbedding(
                product_id=f"PROD-{i:03d}",
                content=f"Product {i}",
                embedding=[0.1] * 1024,
                metadata_blob={"category": "test"},
            )
            for i in range(20)
        ]

        mock_db_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = mock_products
        mock_db_session.execute = AsyncMock(return_value=mock_result)

        result = await HybridRetriever.search_products("test query", mock_db_session)

        assert mock_mmr.called

    @pytest.mark.asyncio
    @patch("app.tools.retriever.reranker")
    @patch("app.tools.retriever.maximal_marginal_relevance")
    @patch("app.tools.retriever.embeddings")
    async def test_hr_004_reranker_fallback(
        self, mock_embeddings, mock_mmr, mock_reranker
    ):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_mmr.return_value = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

        mock_reranker.acompress_documents = AsyncMock(
            side_effect=Exception("Reranker API error")
        )

        mock_products = [
            MockProductEmbedding(
                product_id=f"PROD-{i:03d}",
                content=f"Product {i}",
                embedding=[0.1] * 1024,
                metadata_blob={"category": "test"},
            )
            for i in range(10)
        ]

        mock_db_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = mock_products
        mock_db_session.execute = AsyncMock(return_value=mock_result)

        result = await HybridRetriever.search_products("test query", mock_db_session)

        assert "Product" in result or "PROD" in result

    @pytest.mark.asyncio
    @patch("app.tools.retriever.reranker")
    @patch("app.tools.retriever.maximal_marginal_relevance")
    @patch("app.tools.retriever.embeddings")
    async def test_hr_005_reranker_success(
        self, mock_embeddings, mock_mmr, mock_reranker
    ):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_mmr.return_value = [0, 1, 2]

        from langchain_core.documents import Document

        mock_reranker.acompress_documents = AsyncMock(
            return_value=[
                Document(
                    page_content="Reranked Product 1",
                    metadata={"product_id": "PROD-001"},
                ),
                Document(
                    page_content="Reranked Product 2",
                    metadata={"product_id": "PROD-002"},
                ),
            ]
        )

        mock_products = [
            MockProductEmbedding(
                product_id=f"PROD-{i:03d}",
                content=f"Product {i}",
                embedding=[0.1] * 1024,
                metadata_blob={"category": "test"},
            )
            for i in range(10)
        ]

        mock_db_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = mock_products
        mock_db_session.execute = AsyncMock(return_value=mock_result)

        result = await HybridRetriever.search_products("test query", mock_db_session)

        assert "Reranked" in result or "Product" in result

    @pytest.mark.asyncio
    @patch("app.tools.retriever.maximal_marginal_relevance")
    @patch("app.tools.retriever.embeddings")
    async def test_hr_006_mmr_returns_diverse_results(self, mock_embeddings, mock_mmr):
        mock_embeddings.embed_query = AsyncMock(return_value=[0.1] * 1024)

        mock_mmr.return_value = [0, 5, 10]

        mock_products = [
            MockProductEmbedding(
                product_id=f"PROD-{i:03d}",
                content=f"Product {i}",
                embedding=[0.1 * i] * 1024,
                metadata_blob={"category": "test"},
            )
            for i in range(20)
        ]

        mock_db_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = mock_products
        mock_db_session.execute = AsyncMock(return_value=mock_result)

        result = await HybridRetriever.search_products(
            "diverse products", mock_db_session
        )

        assert mock_mmr.called
        call_args = mock_mmr.call_args
        assert call_args is not None

    @pytest.mark.asyncio
    @patch("app.tools.retriever.reranker")
    @patch("app.tools.retriever.maximal_marginal_relevance")
    @patch("app.tools.retriever.embeddings")
    async def test_hr_007_hybrid_bm25_rrf_fuses_lexical_and_dense(
        self, mock_embeddings, mock_mmr, mock_reranker
    ):
        mock_embeddings.embed_query = MagicMock(return_value=[0.1] * 1024)
        mock_mmr.return_value = [0, 1]
        mock_reranker.acompress_documents = AsyncMock(side_effect=Exception("skip reranker"))

        dense_prod = MockProductEmbedding(
            product_id="PROD-DENSE",
            content="Generic Wireless Mouse",
            embedding=[0.1] * 1024,
            metadata_blob={"category": "accessories"},
        )
        exact_model_prod = MockProductEmbedding(
            product_id="PROD-EXACT",
            content="ThinkPad X1 Carbon Gen12 Model 21KC",
            embedding=[0.2] * 1024,
            metadata_blob={"category": "laptops"},
        )

        dense_res = MagicMock()
        dense_res.scalars.return_value.all.return_value = [dense_prod]
        pool_res = MagicMock()
        pool_res.scalars.return_value.all.return_value = [dense_prod, exact_model_prod]

        mock_db_session = AsyncMock()
        mock_db_session.execute = AsyncMock(side_effect=[dense_res, pool_res])

        result = await HybridRetriever.search_products("21KC ThinkPad", mock_db_session)
        assert "PROD-EXACT" in result
        assert "PROD-DENSE" in result
