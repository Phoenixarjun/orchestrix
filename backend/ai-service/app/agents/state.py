import operator
from typing import Annotated, TypedDict
from langchain_core.messages import BaseMessage

class AgentState(TypedDict):
    """
    The shared memory payload passed between all agents in the LangGraph.
    """
    # operator.add ensures we append to the list rather than overwriting it
    messages: Annotated[list[BaseMessage], operator.add]
    
    # Tracks the current routing decision made by the Supervisor
    next_agent: str
    
    # Tracks which specific agent authored the last message
    sender: str
    
    # Holds execution errors for the Evaluator node to self-correct
    errors: list[str]
    
    # Add Identity Tracking
    user_id: str
    role: str
    
    # Telemetry Tracking
    routed_model: str