from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from langchain_core.documents import Document
from langchain_nvidia_ai_endpoints import NVIDIAEmbeddings, NVIDIARerank
from app.models.domain import ProductEmbedding
from app.core.config import settings
from app.core.llm_factory import EmbeddingFactory
import logging
import asyncio
import numpy as np
from langchain_community.vectorstores.utils import maximal_marginal_relevance

logger = logging.getLogger(__name__)

# 1. Load the NVIDIA Embedding Model (For the initial wide-net vector search)
embeddings = EmbeddingFactory.get_embeddings("nvidia")

# 2. Load the NVIDIA Reranker Model (For precision filtering)
reranker = NVIDIARerank(
    model="nvidia/llama-nemotron-rerank-1b-v2",
    nvidia_api_key=settings.NVIDIA_API_KEY,
    top_n=3 # Only keep the top 3 best results after scoring
)

class HybridRetriever:
    """
    Executes a two-stage Hybrid Search:
    Stage 1: Fast Semantic Vector Search against pgvector (Broad match).
    Stage 2: Precision Re-Ranking using NVIDIA Nemotron (Exact relevance).
    """
    
    @staticmethod
    async def search_products(query: str, db: AsyncSession, fetch_k: int = 20) -> str:
        """
        Embeds the query, fetches top 10 vector matches, reranks them using an LLM,
        and returns the top 3 contextual matches.
        """
        logger.info(f"Executing Vector Search for query: '{query}'")
        
        # ==========================================
        # STAGE 1: Fast Vector Retrieval (Wide Net)
        # ==========================================
        query_vector = await asyncio.to_thread(embeddings.embed_query, query)
        
        stmt = (
            select(ProductEmbedding)
            .order_by(ProductEmbedding.embedding.cosine_distance(query_vector))
            .limit(fetch_k) # Fetching 10 to give the reranker options
        )
        
        result = await db.execute(stmt)
        matched_products = result.scalars().all()
        
        if not matched_products:
            return "No matching products found in the database."

        # ==========================================
        # STAGE 1.5: MMR Diversity Filtering
        # ==========================================
        # 1. Convert PgVector outputs to a clean list of lists for Numpy
        # SQLAlchemy returns vectors as strings or numpy rows depending on the driver
        # We ensure they are lists of floats
        embedding_list = [
            list(p.embedding) if not isinstance(p.embedding, str) else list(eval(p.embedding)) 
            for p in matched_products
        ]
        
        # 2. Run MMR Matrix Math (Numpy)
        try:
            mmr_indices = maximal_marginal_relevance(
                np.array(query_vector),
                embedding_list,
                k=10, # Reduce from 20 -> 10 most diverse
                lambda_mult=0.5 # Perfect balance of similarity vs diversity
            )
            # 3. Filter the DB results down to the MMR subset
            diverse_products = [matched_products[i] for i in mmr_indices]
            logger.info(f"MMR filtering complete. Selected {len(diverse_products)} diverse products out of {len(matched_products)}.")
        except Exception as e:
            logger.error(f"MMR execution failed, falling back to top 10 vectors: {e}")
            diverse_products = matched_products[:10]

        # ==========================================
        # STAGE 2: LLM Precision Re-Ranking
        # ==========================================
        # Wrap our database rows into LangChain Document objects for the Reranker
        docs = [
            Document(
                page_content=p.content,
                metadata={"product_id": p.product_id, "category": p.metadata_blob.get('category', 'Unknown')}
            ) for p in diverse_products
        ]
        
        logger.info(f"Passing {len(docs)} documents to NVIDIA Reranker...")
        
        # Use acompress_documents for async, non-blocking execution
        try:
            reranked_docs = await reranker.acompress_documents(documents=docs, query=query)
            logger.info(f"Reranking complete. Kept top {len(reranked_docs)} documents.")
        except Exception as e:
            logger.error(f"NVIDIA Reranker failed, falling back to raw vector results: {str(e)}")
            # Fallback: If the API fails, just use the top 3 from the vector search
            reranked_docs = docs[:3] 

        # ==========================================
        # STAGE 3: Format the Output
        # ==========================================
        context_string = "\n\n".join([
            f"--- Product ID: {doc.metadata.get('product_id')} ---\n{doc.page_content}\nCategory: {doc.metadata.get('category')}" 
            for doc in reranked_docs
        ])
        
        return context_string