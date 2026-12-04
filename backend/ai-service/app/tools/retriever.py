import asyncio
import json
import logging
import re
import numpy as np
from langchain_community.vectorstores.utils import maximal_marginal_relevance
from langchain_core.documents import Document
from langchain_nvidia_ai_endpoints import NVIDIARerank
from rank_bm25 import BM25Okapi
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.llm_factory import EmbeddingFactory
from app.models.domain import ProductEmbedding

logger = logging.getLogger(__name__)

embeddings = EmbeddingFactory.get_embeddings("nvidia")

reranker = NVIDIARerank(
    model="nvidia/llama-nemotron-rerank-1b-v2",
    nvidia_api_key=settings.NVIDIA_API_KEY,
    top_n=3,
)


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def _parse_embedding(raw_embedding) -> list[float]:
    if isinstance(raw_embedding, str):
        return [float(x) for x in json.loads(raw_embedding)]
    return [float(x) for x in raw_embedding]


def _reciprocal_rank_fusion(
    dense_items: list,
    lexical_items: list,
    k_constant: int = 60,
    limit: int = 20,
) -> list:
    scores: dict[str, float] = {}
    by_id: dict[str, object] = {}

    for rank, item in enumerate(dense_items):
        pid = item.product_id
        by_id[pid] = item
        scores[pid] = scores.get(pid, 0.0) + 1.0 / (k_constant + rank + 1)

    for rank, item in enumerate(lexical_items):
        pid = item.product_id
        by_id[pid] = item
        scores[pid] = scores.get(pid, 0.0) + 1.0 / (k_constant + rank + 1)

    ranked_ids = sorted(scores.keys(), key=lambda pid: scores[pid], reverse=True)
    return [by_id[pid] for pid in ranked_ids[:limit]]


class HybridRetriever:

    @staticmethod
    def _bm25_rank(query: str, candidates: list, limit: int) -> list:
        if not candidates:
            return []
        query_tokens = _tokenize(query)
        if not query_tokens:
            return []
        corpus = [_tokenize(getattr(c, "content", "") or "") for c in candidates]
        if not any(corpus):
            return []
        bm25 = BM25Okapi(corpus)
        scores = list(bm25.get_scores(query_tokens))
        if not any(s > 0 for s in scores):
            query_set = set(query_tokens)
            scores = [float(len(query_set.intersection(doc_tokens))) for doc_tokens in corpus]
        scored_pairs = sorted(
            zip(candidates, scores),
            key=lambda pair: pair[1],
            reverse=True,
        )
        return [item for item, score in scored_pairs[:limit] if score > 0]

    @staticmethod
    async def search_products(query: str, db: AsyncSession, fetch_k: int = 20) -> str:
        logger.info(f"Executing Hybrid Search for query: '{query}'")

        query_vector = await asyncio.to_thread(embeddings.embed_query, query)

        dense_stmt = (
            select(ProductEmbedding)
            .order_by(ProductEmbedding.embedding.cosine_distance(query_vector))
            .limit(fetch_k)
        )
        dense_result = await db.execute(dense_stmt)
        dense_products = list(dense_result.scalars().all())

        if not dense_products:
            return "No matching products found in the database."

        lexical_pool = list(dense_products)
        try:
            pool_stmt = select(ProductEmbedding).limit(200)
            pool_result = await db.execute(pool_stmt)
            extra_rows = list(pool_result.scalars().all())
            seen_ids = {p.product_id for p in lexical_pool}
            for row in extra_rows:
                if row.product_id not in seen_ids:
                    lexical_pool.append(row)
                    seen_ids.add(row.product_id)
        except Exception as exc:
            logger.debug(f"Lexical pool fallback to dense results: {exc}")

        bm25_products = HybridRetriever._bm25_rank(query, lexical_pool, limit=fetch_k)
        matched_products = _reciprocal_rank_fusion(
            dense_products, bm25_products, limit=fetch_k
        )

        embedding_list = [_parse_embedding(p.embedding) for p in matched_products]

        try:
            mmr_indices = maximal_marginal_relevance(
                np.array(query_vector),
                embedding_list,
                k=10,
                lambda_mult=0.5,
            )
            diverse_products = [matched_products[i] for i in mmr_indices]
            logger.info(
                f"MMR filtering complete. Selected {len(diverse_products)} diverse products out of {len(matched_products)}."
            )
        except Exception as e:
            logger.error(f"MMR execution failed, falling back to top 10 vectors: {e}")
            diverse_products = matched_products[:10]

        docs = [
            Document(
                page_content=p.content,
                metadata={
                    "product_id": p.product_id,
                    "category": (p.metadata_blob or {}).get("category", "Unknown"),
                },
            )
            for p in diverse_products
        ]

        logger.info(f"Passing {len(docs)} documents to NVIDIA Reranker...")

        try:
            reranked_docs = await reranker.acompress_documents(documents=docs, query=query)
            logger.info(f"Reranking complete. Kept top {len(reranked_docs)} documents.")
        except Exception as e:
            logger.error(f"NVIDIA Reranker failed, falling back to raw vector results: {str(e)}")
            reranked_docs = docs[:3]

        context_string = "\n\n".join([
            f"--- Product ID: {doc.metadata.get('product_id')} ---\n{doc.page_content}\nCategory: {doc.metadata.get('category')}"
            for doc in reranked_docs
        ])

        return context_string