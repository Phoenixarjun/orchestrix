import asyncio
import dspy
from app.core.config import settings
from app.core.llm_factory import LLMFactory
from app.agents.state import AgentState

# 1. Configure DSPy to use the LLMFactory
# We route through our FAANG-grade factory which handles LiteLLM prefixes
nvidia_router = LLMFactory.get_model("nvidia", "nvidia/nemotron-3.5-bolt-e4b")
dspy.settings.configure(lm=nvidia_router)

# 2. Define the DSPy Signature
class RouteQuery(dspy.Signature):
    """Route the user's query to the appropriate specialized expert."""
    
    user_query = dspy.InputField(desc="The latest message or intent from the user.")
    next_agent = dspy.OutputField(
        desc="MUST be exactly one of: 'catalog_agent', 'tool_agent', or 'FINISH'. "
             "Use 'catalog_agent' for product discovery, specs, or recommendations. "
             "Use 'tool_agent' for order status, user management, or system actions. "
             "Use 'FINISH' if the query is a greeting, unrelated, or already fully resolved."
    )

# 3. Create the DSPy Module
class SupervisorRouter(dspy.Module):
    def __init__(self):
        super().__init__()
        self.router = dspy.Predict(RouteQuery)
        
    def forward(self, user_query: str):
        return self.router(user_query=user_query)

# Instantiate the router once
supervisor_module = SupervisorRouter()

# 4. The LangGraph Node Execution
async def supervisor_node(state: AgentState) -> dict:
    """
    The Traffic Cop Node for LangGraph.
    Extracts the latest message and passes it to the DSPy router.
    """
    messages = state.get("messages", [])
    if not messages:
        return {"next_agent": "FINISH", "sender": "supervisor"}
        
    latest_query = messages[-1].content
    
    # Execute the DSPy programmatic router off the main thread
    prediction = await asyncio.to_thread(supervisor_module, user_query=latest_query)
    
    # Clean the output strictly
    raw_route = prediction.next_agent.strip().replace("'", "").replace('"', "")
    
    # Fallback safety (Graceful Degradation)
    valid_routes = ["catalog_agent", "tool_agent", "FINISH"]
    final_route = raw_route if raw_route in valid_routes else "FINISH"
    
    # Extract the active LLM model string from DSPy settings
    active_model = getattr(dspy.settings.lm, "kwargs", {}).get("model", "nvidia_nim/nvidia/nemotron-3.5-bolt-e4b")
    
    return {
        "next_agent": final_route,
        "sender": "supervisor",
        "routed_model": active_model
    }