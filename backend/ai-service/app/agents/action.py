import asyncio
import dspy
import json
from langchain_core.messages import AIMessage
from app.agents.state import AgentState
from app.tools.system_api import SystemAPI

# 1. Define the Action Signature
class SystemActionSignature(dspy.Signature):
    """Analyze the user query, determine the correct system action, and extract parameters."""
    
    user_query = dspy.InputField(desc="The user's request.")
    action_name = dspy.OutputField(
        desc="MUST be exactly one of: 'get_order_status', 'escalate_ticket', 'summarize_ticket', 'generate_product_from_image', or 'UNKNOWN'."
    )
    action_payload = dspy.OutputField(
        desc="A valid JSON object containing the required parameters (e.g., {'order_id': '123'}, {'ticket_id': '456'} for summarization, or {'image_url': 'https...'} for image generation). "
             "Output ONLY valid JSON."
    )

class ActionRouter(dspy.Module):
    def __init__(self):
        super().__init__()
        self.extractor = dspy.Predict(SystemActionSignature)
        
    def forward(self, user_query: str):
        return self.extractor(user_query=user_query)

action_module = ActionRouter()

# 2. The LangGraph Node
async def tool_node(state: AgentState) -> dict:
    """
    The Ops Executer Node.
    Determines the action, parses the JSON payload, and executes the system tool.
    """
    messages = state.get("messages", [])
    latest_query = messages[-1].content
    
    # 1. Ask DSPy to extract the action and payload asynchronously off the main thread
    prediction = await asyncio.to_thread(action_module, user_query=latest_query)
    
    action_name = prediction.action_name.strip().replace("'", "").replace('"', "")
    raw_payload = prediction.action_payload.strip()
    
    # Clean the JSON payload (LLMs sometimes wrap JSON in markdown blocks)
    if raw_payload.startswith("```json"):
        raw_payload = raw_payload[7:-3]
    elif raw_payload.startswith("```"):
        raw_payload = raw_payload[3:-3]
        
    try:
        payload = json.loads(raw_payload)
    except json.JSONDecodeError:
        payload = {} # Failsafe
        
    auth_token = state.get("auth_token") or None
    if action_name == "get_order_status":
        system_response = await SystemAPI.get_order_status(payload, state["user_id"], state["role"], auth_token)
    elif action_name == "escalate_ticket":
        system_response = await SystemAPI.escalate_ticket(payload, state["user_id"], state["role"], auth_token)
    elif action_name == "summarize_ticket":
        system_response = await SystemAPI.summarize_ticket(payload, state["user_id"], state["role"], auth_token)
    elif action_name == "generate_product_from_image":
        system_response = await SystemAPI.generate_product_from_image(payload, state["user_id"], state["role"])
    else:
        system_response = await SystemAPI.unknown_action(payload, state.get("user_id", ""), state.get("role", ""))
        
    # 3. Format a user-friendly response
    final_response = f"I have checked the system for you. {system_response}"
    
    return {
        "messages": [AIMessage(content=final_response)],
        "sender": "tool_agent"
    }
