from pydantic import BaseModel, Field
from typing import Optional

class ChatRequest(BaseModel):
    user_id: str = Field(..., description="The ID of the user making the request")
    role: str = Field(..., description="The user's role (e.g., ROLE_CUSTOMER, ROLE_ADMIN)")
    session_id: str = Field(..., description="The current chat session ID")
    message: str = Field(..., description="The actual user prompt")

class ChatResponse(BaseModel):
    response: str
    routed_agent: str
    latency_ms: int
    interaction_id: str