import asyncio
import dspy
from app.agents.state import AgentState
from app.tools.retriever import HybridRetriever
from app.core.database import AsyncSessionLocal
from langchain_core.messages import AIMessage

# 1. Define the DSPy Signature for Product Recommendations
class ProductQA(dspy.Signature):
    """Answer the user's e-commerce question strictly using the retrieved product context."""
    
    context = dspy.InputField(desc="Relevant product data retrieved from the database.")
    question = dspy.InputField(desc="The user's specific request or question.")
    answer = dspy.OutputField(
        desc="A helpful, sales-oriented response. Compare specs or prices if multiple products are found. "
             "Do NOT hallucinate features or prices not present in the context."
    )

# 2. Create the DSPy Module
class CatalogSynthesizer(dspy.Module):
    def __init__(self):
        super().__init__()
        # We use ChainOfThought here instead of Predict. 
        # This forces the LLM to "think" step-by-step before answering, drastically reducing hallucinations.
        self.generator = dspy.ChainOfThought(ProductQA)
        
    def forward(self, context: str, question: str):
        return self.generator(context=context, question=question)

catalog_module = CatalogSynthesizer()

# 3. The LangGraph Node Execution
async def catalog_node(state: AgentState) -> dict:
    """
    The Hybrid RAG Specialist Node.
    Retrieves context and generates a grounded response.
    """
    messages = state.get("messages", [])
    latest_query = messages[-1].content
    
    # 1. Retrieve Data (In production, this passes the DB session)
    # Using a fresh async session just for this tool retrieval
    async with AsyncSessionLocal() as db:
        retrieved_context = await HybridRetriever.search_products(latest_query, db)
    
    # 2. Generate the grounded response using DSPy offloaded to a thread pool
    prediction = await asyncio.to_thread(
        catalog_module, 
        context=retrieved_context, 
        question=latest_query
    )
    
    return {
        # Append the new AI response to the message history
        "messages": [AIMessage(content=prediction.answer)],
        "sender": "catalog_agent"
    }