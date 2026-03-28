import time
import uuid
import tiktoken
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from langchain_core.messages import HumanMessage

from app.core.database import get_db
from app.core.security import PromptInterceptor
from app.models.schemas import ChatRequest, ChatResponse
from app.models.domain import AITelemetryLog
from app.agents.graph import app_graph

router = APIRouter()
tokenizer = tiktoken.get_encoding("cl100k_base")

@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(request: ChatRequest, db: AsyncSession = Depends(get_db)):
    start_time = time.time()
    interaction_id = str(uuid.uuid4())
    raw_tokens = len(tokenizer.encode(request.message))
    
    # 1. Create Initial Telemetry Log (Pre-LLM)
    telemetry = AITelemetryLog(
        interaction_id=interaction_id,
        user_id=request.user_id,
        session_id=request.session_id,
        raw_prompt=request.message,
        raw_tokens=raw_tokens
    )
    db.add(telemetry)
    await db.commit() # Commit so we have a record even if the LLM crashes

    try:
        # 1. Run Guardrails
        is_safe, security_msg = PromptInterceptor.run_guardrails(request.message)
        if not is_safe:
            telemetry.guardrail_triggered = True
            telemetry.severity_level = "CRITICAL"
            await db.commit()
            return ChatResponse(response="I cannot assist with that request.", routed_agent="BLOCKED", latency_ms=0, interaction_id=interaction_id)

        # 2. TOON Compression
        compressed_prompt = PromptInterceptor.apply_toon_compression(request.message)
        toon_tokens = len(tokenizer.encode(compressed_prompt))
        
        # Log the savings!
        telemetry.compressed_prompt = compressed_prompt
        telemetry.toon_tokens = toon_tokens
        await db.commit()
        
        # 3. NOW we execute the graph, passing the COMPRESSED prompt to the Intent Classifier
        initial_state = {
            "messages": [HumanMessage(content=compressed_prompt)],
            "next_agent": "",
            "sender": "user",
            "errors": [],
            "user_id": request.user_id,
            "role": request.role
        }
        
        # Invoke the graph
        final_state = await app_graph.ainvoke(initial_state)
        
        # 3. Extract Results
        last_message = final_state["messages"][-1].content
        routed_agent = final_state.get("next_agent", "unknown")
        
        # 4. Update Telemetry
        latency_ms = int((time.time() - start_time) * 1000)
        telemetry.latency_ms = latency_ms
        telemetry.intent_classified = routed_agent
        
        await db.commit()
        
        return ChatResponse(
            response=last_message,
            routed_agent=routed_agent,
            latency_ms=latency_ms,
            interaction_id=interaction_id
        )
        
    except Exception as e:
        # Log failure
        telemetry.severity_level = "CRITICAL"
        telemetry.guardrail_triggered = True
        await db.commit()
        raise HTTPException(status_code=500, detail=str(e))