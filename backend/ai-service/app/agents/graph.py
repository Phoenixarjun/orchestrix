from langgraph.graph import StateGraph, END
from app.agents.state import AgentState
from app.agents.supervisor import supervisor_node
from app.agents.catalog import catalog_node
from app.agents.action import tool_node

# --- Routing Logic ---
def router_edge(state: AgentState) -> str:
    """Reads the 'next_agent' decision from the Supervisor and routes the graph."""
    route = state.get("next_agent", "FINISH")
    if route == "FINISH":
        return END
    return route

# --- Build the StateGraph ---
workflow = StateGraph(AgentState)

# Add our nodes
workflow.add_node("supervisor", supervisor_node)
workflow.add_node("catalog_agent", catalog_node)
workflow.add_node("tool_agent", tool_node)

# The entry point is ALWAYS the Supervisor
workflow.set_entry_point("supervisor")

# The Supervisor decides where to go next based on the DSPy output
workflow.add_conditional_edges("supervisor", router_edge)

# Once a specialist finishes, the graph ends (for now)
workflow.add_edge("catalog_agent", END)
workflow.add_edge("tool_agent", END)

# Compile the graph into an executable application
app_graph = workflow.compile()