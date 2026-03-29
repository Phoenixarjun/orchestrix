import time
import uuid
import tiktoken
import os
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from langchain_core.messages import HumanMessage

from app.core.database import get_db
from app.core.security import PromptInterceptor
from app.core.cache import ai_cache
from app.models.schemas import ChatRequest, ChatResponse
from app.models.domain import AITelemetryLog
from app.agents.graph import app_graph

import json
import asyncio
from fastapi.responses import StreamingResponse

from langfuse.langchain import CallbackHandler
from app.core.config import settings

from logging import getLogger

logger = getLogger(__name__)    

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
        
        # ==========================================
        # 3. SEMANTIC CACHE INTERCEPT
        # ==========================================
        cached_data = await ai_cache.get_cached_response(request.role, compressed_prompt)
        if cached_data:
            latency_ms = int((time.time() - start_time) * 1000)
            telemetry.latency_ms = latency_ms
            telemetry.intent_classified = cached_data.get("routed_agent", "unknown")
            await db.commit()
            
            # Override with current interaction metadata
            cached_data["interaction_id"] = interaction_id
            cached_data["latency_ms"] = latency_ms
            return ChatResponse(**cached_data)

        # ==========================================
        # 4. EXECUTE GRAPH (Cache Miss)
        # ==========================================
        initial_state = {
            "messages": [HumanMessage(content=compressed_prompt)],
            "next_agent": "",
            "sender": "user",
            "errors": [],
            "user_id": request.user_id,
            "role": request.role
        }
        
        # 1. Explicitly inject credentials into the system environment for Langfuse
        os.environ["LANGFUSE_PUBLIC_KEY"] = settings.LANGFUSE_PUBLIC_KEY
        os.environ["LANGFUSE_SECRET_KEY"] = settings.LANGFUSE_SECRET_KEY
        os.environ["LANGFUSE_HOST"] = settings.LANGFUSE_HOST
        
        # 2. Initialize the handler with NO arguments
        langfuse_handler = CallbackHandler()

        # 3. Pass the handler AND the metadata into LangGraph via the config parameter
        final_state = await app_graph.ainvoke(
            initial_state, 
            config={
                "callbacks": [langfuse_handler],
                "metadata": {
                    "langfuse_session_id": request.session_id,
                    "langfuse_user_id": request.user_id,
                }
            }
        )
        
        # Extract Results
        last_message = final_state["messages"][-1].content
        routed_agent = final_state.get("next_agent", "unknown")
        latency_ms = int((time.time() - start_time) * 1000)
        
        # Update Telemetry
        telemetry.latency_ms = latency_ms
        telemetry.intent_classified = routed_agent
        await db.commit()
        
        response_data = {
            "response": last_message,
            "routed_agent": routed_agent,
            "latency_ms": latency_ms,
            "interaction_id": interaction_id
        }

        # ==========================================
        # 5. CACHE THE RESULT (If Safe)
        # ==========================================
        # We only cache knowledge (Catalog), NEVER transactional state (Tools/Orders)
        if routed_agent == "catalog_agent":
            await ai_cache.set_cached_response(request.role, compressed_prompt, response_data)
        
        return ChatResponse(**response_data)
        
    except Exception as e:
        # 1. Log the real issue securely where attackers can't see it (local container logs / Datadog)
        logger.exception("CRITICAL ORCHESTRATOR CRASH:")
        
        # 2. Update telemetry
        telemetry.severity_level = "CRITICAL"
        telemetry.guardrail_triggered = True
        await db.commit()
        
        # 3. Fail gracefully to the user
        raise HTTPException(
            status_code=500, 
            detail="The AI routing engine is currently experiencing degraded performance. Please try again later."
        )

@router.post("/chat/stream")
async def chat_stream_endpoint(request: ChatRequest, db: AsyncSession = Depends(get_db)):
    """
    Server-Sent Events (SSE) endpoint for streaming AI responses.
    """
    start_time = time.time()
    interaction_id = str(uuid.uuid4())
    
    async def event_generator():
        try:
            # Yield: Acknowledged
            yield f"data: {json.dumps({'status': 'processing', 'message': 'Analyzing request...'})}\n\n"
            await asyncio.sleep(0.1) # Micro-pause for UI rendering
            
            # 1. Guardrails & Compression
            is_safe, _ = PromptInterceptor.run_guardrails(request.message)
            if not is_safe:
                yield f"data: {json.dumps({'status': 'completed', 'response': 'I cannot assist with that request.', 'agent': 'BLOCKED'})}\n\n"
                return

            compressed_prompt = PromptInterceptor.apply_toon_compression(request.message)
            
            # Yield: Routing
            yield f"data: {json.dumps({'status': 'processing', 'message': 'Routing to specialist...'})}\n\n"
            
            # 2. Cache Check
            cached_data = await ai_cache.get_cached_response(request.role, compressed_prompt)
            if cached_data:
                # If cached, we simulate a fast typing stream
                yield f"data: {json.dumps({'status': 'processing', 'message': 'Retrieving from semantic memory...'})}\n\n"
                await asyncio.sleep(0.2)
                
                final_text = cached_data["response"]
                # Stream the text in chunks
                words = final_text.split(" ")
                for word in words:
                    yield f"data: {json.dumps({'status': 'streaming', 'chunk': word + ' '})}\n\n"
                    await asyncio.sleep(0.02) # Typing speed
                    
                yield f"data: {json.dumps({'status': 'completed', 'agent': cached_data['routed_agent'], 'interaction_id': interaction_id})}\n\n"
                return

            # 3. LangGraph Execution (Cache Miss)
            initial_state = {
                "messages": [HumanMessage(content=compressed_prompt)],
                "next_agent": "",
                "sender": "user",
                "errors": [],
                "user_id": request.user_id,
                "role": request.role
            }
            
            # 1. Explicitly inject credentials into the system environment for Langfuse
            os.environ["LANGFUSE_PUBLIC_KEY"] = settings.LANGFUSE_PUBLIC_KEY
            os.environ["LANGFUSE_SECRET_KEY"] = settings.LANGFUSE_SECRET_KEY
            os.environ["LANGFUSE_HOST"] = settings.LANGFUSE_HOST
            
            # 2. Fully isolate Langfuse CallbackHandler initialization and execution
            # inside an internal coroutine. This ensures OTEL context variables are instantiated
            # and finalized strictly inside a single asyncio task, bypassing the generator context entirely.
            async def execute_graph_with_telemetry():
                langfuse_handler = CallbackHandler()
                return await app_graph.ainvoke(
                    initial_state,
                    config={
                        "callbacks": [langfuse_handler],
                        "metadata": {
                            "langfuse_session_id": request.session_id,
                            "langfuse_user_id": request.user_id,
                        }
                    }
                )
                
            invoke_task = asyncio.create_task(execute_graph_with_telemetry())
            final_state = await invoke_task
            
            last_message = final_state["messages"][-1].content
            routed_agent = final_state.get("next_agent", "unknown")
            
            # Yield: Graph Finished, Start Typing
            yield f"data: {json.dumps({'status': 'processing', 'message': f'{routed_agent} formulating response...'})}\n\n"
            
            # Stream the generated text chunk by chunk to the UI
            chunk_size = 4
            words = last_message.split(" ")
            for i in range(0, len(words), chunk_size):
                chunk = " ".join(words[i:i+chunk_size]) + " "
                yield f"data: {json.dumps({'status': 'streaming', 'chunk': chunk})}\n\n"
                await asyncio.sleep(0.05) # Smooth typing delay
                
            # Yield: Done
            yield f"data: {json.dumps({'status': 'completed', 'agent': routed_agent, 'interaction_id': interaction_id})}\n\n"

            # Cache the result in the background
            if routed_agent == "catalog_agent":
                latency_ms = int((time.time() - start_time) * 1000)
                await ai_cache.set_cached_response(request.role, compressed_prompt, {
                    "response": last_message,
                    "routed_agent": routed_agent,
                    "latency_ms": latency_ms,
                    "interaction_id": interaction_id
                })

        except Exception as e:
            logger.exception("CRITICAL STREAMING ORCHESTRATOR CRASH:")
            yield f"data: {{json.dumps({{'status': 'error', 'message': 'The AI routing engine is currently experiencing degraded performance. Please try again later.'}})}}\n\n"

    # Return the StreamingResponse with the correct SSE media type
    return StreamingResponse(event_generator(), media_type="text/event-stream")