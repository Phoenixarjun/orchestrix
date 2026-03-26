import dspy
from app.core.config import settings
from app.agents.state import AgentState

# 1. Configure DSPy to use Groq for blazing-fast routing
# We do this globally for DSPy so any module uses this LM by default
groq_lm = dspy.Groq(
    model="llama3-8b-8192", 
    api_key=settings.GROQ_API_KEY, 
    max_tokens=50
)
dspy.settings.configure(lm=groq_lm)

# 2. Define the DSPy Signature (Replacing the System Prompt!)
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
        # We use Predict (a straight zero-shot pass) because routing must be fast. 
        # For complex agents later, we will use dspy.ChainOfThought.
        self.router = dspy.Predict(RouteQuery)
        
    def forward(self, user_query: str):
        return self.router(user_query=user_query)

# Instantiate the router once
supervisor_module = SupervisorRouter()

# 4. The LangGraph Node Execution
def supervisor_node(state: AgentState) -> dict:
    """
    The Traffic Cop Node for LangGraph.
    Extracts the latest message and passes it to the DSPy router.
    """
    # Get the last message in the conversation
    messages = state.get("messages", [])
    if not messages:
        return {"next_agent": "FINISH", "sender": "supervisor"}
        
    latest_query = messages[-1].content
    
    # Execute the DSPy programmatic router
    prediction = supervisor_module(user_query=latest_query)
    
    # DSPy sometimes includes whitespace or extra quotes; we clean it strictly
    raw_route = prediction.next_agent.strip().replace("'", "").replace('"', "")
    
    # Fallback safety (Graceful Degradation)
    valid_routes = ["catalog_agent", "tool_agent", "FINISH"]
    final_route = raw_route if raw_route in valid_routes else "FINISH"
    
    return {
        "next_agent": final_route,
        "sender": "supervisor"
    }