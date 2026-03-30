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
        telemetry.routed_model = final_state.get("routed_model", "unknown")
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
    
    ARCHITECTURE NOTE: All LLM/Langfuse/OTEL work is executed HERE in the
    endpoint body - NOT inside the async generator. This is mandatory because
    Python async generators maintain their own suspended execution frame,
    causing OpenTelemetry ContextVar tokens to fail detach with:
        ValueError: <Token ...> was created in a different Context
    By hoisting all OTEL-touching code out of the generator, we guarantee
    context tokens are created and detached in the same execution frame.
    """
    start_time = time.time()
    interaction_id = str(uuid.uuid4())
    
    # ==========================================
    # PHASE 1: Pre-compute EVERYTHING before streaming
    # (Runs in normal async context - no OTEL issues)
    # ==========================================
    raw_tokens = len(tokenizer.encode(request.message))
    telemetry = AITelemetryLog(
        interaction_id=interaction_id,
        user_id=request.user_id,
        session_id=request.session_id,
        raw_prompt=request.message,
        raw_tokens=raw_tokens
    )
    db.add(telemetry)
    await db.commit()

    # Result container that the generator will read from
    stream_payload = {
        "text": "",
        "agent": "unknown",
        "error": None,
        "is_blocked": False,
        "is_cached": False,
    }

    try:
        # 1. Guardrails
        is_safe, security_msg = PromptInterceptor.run_guardrails(request.message)
        if not is_safe:
            telemetry.guardrail_triggered = True
            telemetry.severity_level = "CRITICAL"
            await db.commit()
            stream_payload["is_blocked"] = True
            stream_payload["text"] = "I cannot assist with that request."
            stream_payload["agent"] = "BLOCKED"
        else:
            # 2. TOON Compression
            compressed_prompt = PromptInterceptor.apply_toon_compression(request.message)
            telemetry.compressed_prompt = compressed_prompt
            telemetry.toon_tokens = len(tokenizer.encode(compressed_prompt))
            await db.commit()

            # 3. Cache Check
            cached_data = await ai_cache.get_cached_response(request.role, compressed_prompt)
            if cached_data:
                latency_ms = int((time.time() - start_time) * 1000)
                telemetry.latency_ms = latency_ms
                telemetry.intent_classified = cached_data.get("routed_agent", "unknown")
                await db.commit()
                stream_payload["is_cached"] = True
                stream_payload["text"] = cached_data["response"]
                stream_payload["agent"] = cached_data.get("routed_agent", "unknown")
            else:
                # 4. LangGraph Execution (Cache Miss)
                # This is the OTEL-sensitive code - runs safely in the endpoint body
                initial_state = {
                    "messages": [HumanMessage(content=compressed_prompt)],
                    "next_agent": "",
                    "sender": "user",
                    "errors": [],
                    "user_id": request.user_id,
                    "role": request.role
                }

                os.environ["LANGFUSE_PUBLIC_KEY"] = settings.LANGFUSE_PUBLIC_KEY
                os.environ["LANGFUSE_SECRET_KEY"] = settings.LANGFUSE_SECRET_KEY
                os.environ["LANGFUSE_HOST"] = settings.LANGFUSE_HOST

                langfuse_handler = CallbackHandler()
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

                last_message = final_state["messages"][-1].content
                routed_agent = final_state.get("next_agent", "unknown")
                routed_model = final_state.get("routed_model", "unknown")
                latency_ms = int((time.time() - start_time) * 1000)

                # Persist telemetry
                telemetry.latency_ms = latency_ms
                telemetry.intent_classified = routed_agent
                telemetry.routed_model = routed_model
                await db.commit()

                stream_payload["text"] = last_message
                stream_payload["agent"] = routed_agent

                # Cache knowledge responses only
                if routed_agent == "catalog_agent":
                    await ai_cache.set_cached_response(request.role, compressed_prompt, {
                        "response": last_message,
                        "routed_agent": routed_agent,
                        "latency_ms": latency_ms,
                        "interaction_id": interaction_id
                    })

    except Exception as e:
        logger.exception("CRITICAL STREAMING ORCHESTRATOR CRASH:")
        telemetry.severity_level = "CRITICAL"
        telemetry.guardrail_triggered = True
        await db.commit()
        stream_payload["error"] = "The AI routing engine is currently experiencing degraded performance. Please try again later."

    # ==========================================
    # PHASE 2: Pure SSE streaming pump
    # (No OTEL, no Langfuse, no LLM calls - just yields pre-computed text)
    # ==========================================
    async def event_generator():
        # Handle errors
        if stream_payload["error"]:
            error_event = json.dumps({"status": "error", "message": stream_payload["error"]})
            yield f"data: {error_event}\n\n"
            return

        # Handle blocked requests
        if stream_payload["is_blocked"]:
            block_event = json.dumps({"status": "completed", "response": stream_payload["text"], "agent": "BLOCKED"})
            yield f"data: {block_event}\n\n"
            return

        # Status: Processing
        processing_event = json.dumps({"status": "processing", "message": "Analyzing request..."})
        yield f"data: {processing_event}\n\n"
        await asyncio.sleep(0.1)

        if stream_payload["is_cached"]:
            cache_event = json.dumps({"status": "processing", "message": "Retrieving from semantic memory..."})
            yield f"data: {cache_event}\n\n"
            await asyncio.sleep(0.15)
        else:
            routing_msg = stream_payload["agent"] + " formulating response..."
            route_event = json.dumps({"status": "processing", "message": routing_msg})
            yield f"data: {route_event}\n\n"

        # Stream the pre-computed text chunk by chunk
        chunk_size = 4
        words = stream_payload["text"].split(" ")
        for i in range(0, len(words), chunk_size):
            chunk = " ".join(words[i:i+chunk_size]) + " "
            chunk_event = json.dumps({"status": "streaming", "chunk": chunk})
            yield f"data: {chunk_event}\n\n"
            await asyncio.sleep(0.04)

        # Final completion event
        done_event = json.dumps({"status": "completed", "agent": stream_payload["agent"], "interaction_id": interaction_id})
        yield f"data: {done_event}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")