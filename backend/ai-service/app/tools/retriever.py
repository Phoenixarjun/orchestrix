from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from langchain_nvidia_ai_endpoints import NVIDIAEmbeddings
from app.models.domain import ProductEmbedding
from app.core.config import settings

# Load the exact same NVIDIA model used for ingestion
embeddings = NVIDIAEmbeddings(
    model="nvidia/nv-embedqa-e5-v5",
    nvidia_api_key=settings.NVIDIA_API_KEY,
    truncate="END"
)

class HybridRetriever:
    """
    Executes Semantic Vector Search against pgvector using NVIDIA Embeddings.
    """
    
    @staticmethod
    async def search_products(query: str, db: AsyncSession, top_k: int = 3) -> str:
        """
        Embeds the user query, calculates Cosine Distance against the database, 
        and returns the top matches as context for the LLM.
        """
        # 1. Call NVIDIA API to convert the user's text question into a vector
        query_vector = embeddings.embed_query(query)
        
        # 2. pgvector magic: Order by Cosine Distance
        stmt = (
            select(ProductEmbedding)
            .order_by(ProductEmbedding.embedding.cosine_distance(query_vector))
            .limit(top_k)
        )
        
        result = await db.execute(stmt)
        matched_products = result.scalars().all()
        
        if not matched_products:
            return "No matching products found in the database."
            
        # 3. Format the results for the DSPy Catalog Agent
        context_string = "\n\n".join([
            f"--- Product ID: {p.product_id} ---\n{p.content}\nCategory: {p.metadata_blob.get('category')}" 
            for p in matched_products
        ])
        
        return context_string