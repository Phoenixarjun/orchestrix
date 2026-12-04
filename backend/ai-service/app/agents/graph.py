from langchain_core.messages import AIMessage
from langgraph.graph import StateGraph, END
from app.agents.state import AgentState
from app.agents.supervisor import supervisor_node
from app.agents.catalog import catalog_node
from app.agents.action import tool_node


def router_edge(state: AgentState) -> str:
    route = state.get("next_agent", "FINISH")
    if route == "FINISH":
        return "finish_node"
    return route


async def finish_node(state: AgentState) -> dict:
    return {
        "messages": [
            AIMessage(
                content="I can help you search our product catalog, check an order status, or assist with support tickets. What would you like to do?"
            )
        ],
        "sender": "supervisor",
    }


workflow = StateGraph(AgentState)

workflow.add_node("supervisor", supervisor_node)
workflow.add_node("catalog_agent", catalog_node)
workflow.add_node("tool_agent", tool_node)
workflow.add_node("finish_node", finish_node)

workflow.set_entry_point("supervisor")

workflow.add_conditional_edges("supervisor", router_edge)

workflow.add_edge("catalog_agent", END)
workflow.add_edge("tool_agent", END)
workflow.add_edge("finish_node", END)

app_graph = workflow.compile()