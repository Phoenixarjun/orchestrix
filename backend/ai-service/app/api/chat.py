import asyncio
import json
import os
import time
import uuid
from logging import getLogger
from typing import Optional

import tiktoken
from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import StreamingResponse
from langchain_core.messages import HumanMessage
from langfuse.langchain import CallbackHandler
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.graph import app_graph
from app.core.cache import ai_cache
from app.core.config import settings
from app.core.database import get_db
from app.core.security import PromptInterceptor
from app.models.domain import AITelemetryLog
from app.models.schemas import ChatRequest, ChatResponse
from app.tools.retriever import embeddings

logger = getLogger(__name__)

router = APIRouter()
tokenizer = tiktoken.get_encoding("cl100k_base")


def _resolve_identity(
    request: ChatRequest,
    x_user_id: Optional[str],
    x_user_role: Optional[str],
) -> tuple[str, str]:
    user_id = x_user_id.strip() if x_user_id else request.user_id
    role = x_user_role.strip() if x_user_role else "ROLE_GUEST"
    return user_id, role


def _build_langfuse_config(session_id: str, user_id: str) -> dict:
    try:
        os.environ["LANGFUSE_PUBLIC_KEY"] = settings.LANGFUSE_PUBLIC_KEY
        os.environ["LANGFUSE_SECRET_KEY"] = settings.LANGFUSE_SECRET_KEY
        os.environ["LANGFUSE_HOST"] = settings.LANGFUSE_HOST
        langfuse_handler = CallbackHandler()
        return {
            "callbacks": [langfuse_handler],
            "metadata": {
                "langfuse_session_id": session_id,
                "langfuse_user_id": user_id,
            },
        }
    except Exception as exc:
        logger.warning(f"Langfuse callback unavailable: {exc}")
        return {}


def _format_cached_agent(agent_name: str) -> str:
    if "(Cached)" in agent_name:
        return agent_name
    return f"{agent_name} (Cached)"


async def _lookup_cache(role: str, compressed_prompt: str) -> dict | None:
    cached_data = await ai_cache.get_cached_response(role, compressed_prompt)
    if cached_data:
        return cached_data
    return await ai_cache.get_semantic_cached_response(
        role, compressed_prompt, embeddings.embed_query
    )


async def _store_catalog_cache(
    role: str, compressed_prompt: str, response_data: dict
) -> None:
    await ai_cache.set_cached_response(role, compressed_prompt, response_data)
    await ai_cache.set_semantic_cached_response(
        role, compressed_prompt, response_data, embeddings.embed_query
    )


def _chunk_words(text: str, chunk_size: int = 4) -> list[str]:
    words = text.split(" ")
    return [
        " ".join(words[i : i + chunk_size]) + " "
        for i in range(0, len(words), chunk_size)
    ]


@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(
    request: ChatRequest,
    x_user_id: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db),
):
    start_time = time.time()
    interaction_id = str(uuid.uuid4())
    effective_user_id, effective_role = _resolve_identity(request, x_user_id, x_user_role)
    raw_tokens = len(tokenizer.encode(request.message))

    telemetry = AITelemetryLog(
        interaction_id=interaction_id,
        user_id=effective_user_id,
        session_id=request.session_id,
        raw_prompt=request.message,
        raw_tokens=raw_tokens,
    )
    db.add(telemetry)
    await db.commit()

    try:
        is_safe, _ = PromptInterceptor.run_guardrails(request.message)
        if not is_safe:
            telemetry.guardrail_triggered = True
            telemetry.severity_level = "CRITICAL"
            await db.commit()
            return ChatResponse(
                response="I cannot assist with that request.",
                routed_agent="BLOCKED",
                latency_ms=0,
                interaction_id=interaction_id,
            )

        compressed_prompt = PromptInterceptor.apply_toon_compression(request.message)
        toon_tokens = len(tokenizer.encode(compressed_prompt))
        telemetry.compressed_prompt = compressed_prompt
        telemetry.toon_tokens = toon_tokens

        cached_data = await _lookup_cache(effective_role, compressed_prompt)
        if cached_data:
            latency_ms = int((time.time() - start_time) * 1000)
            routed_agent = _format_cached_agent(cached_data.get("routed_agent", "unknown"))
            telemetry.latency_ms = latency_ms
            telemetry.intent_classified = routed_agent
            await db.commit()

            return ChatResponse(
                response=PromptInterceptor.sanitize_output(cached_data["response"]),
                routed_agent=routed_agent,
                latency_ms=latency_ms,
                interaction_id=interaction_id,
            )

        initial_state = {
            "messages": [HumanMessage(content=compressed_prompt)],
            "next_agent": "",
            "sender": "user",
            "errors": [],
            "user_id": effective_user_id,
            "role": effective_role,
            "auth_token": authorization or "",
        }

        graph_config = _build_langfuse_config(request.session_id, effective_user_id)
        final_state = await app_graph.ainvoke(initial_state, config=graph_config)

        raw_response = final_state["messages"][-1].content
        last_message = PromptInterceptor.sanitize_output(str(raw_response))
        routed_agent = final_state.get("next_agent", "unknown")
        latency_ms = int((time.time() - start_time) * 1000)

        telemetry.latency_ms = latency_ms
        telemetry.intent_classified = routed_agent
        telemetry.routed_model = final_state.get("routed_model", "unknown")
        await db.commit()

        response_data = {
            "response": last_message,
            "routed_agent": routed_agent,
            "latency_ms": latency_ms,
            "interaction_id": interaction_id,
        }

        if routed_agent == "catalog_agent":
            await _store_catalog_cache(effective_role, compressed_prompt, response_data)

        return ChatResponse(**response_data)

    except Exception:
        logger.exception("CRITICAL ORCHESTRATOR CRASH:")
        telemetry.severity_level = "CRITICAL"
        telemetry.guardrail_triggered = True
        await db.commit()
        raise HTTPException(
            status_code=500,
            detail="The AI routing engine is currently experiencing degraded performance. Please try again later.",
        )


@router.post("/chat/stream")
async def chat_stream_endpoint(
    request: ChatRequest,
    x_user_id: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None),
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db),
):
    start_time = time.time()
    interaction_id = str(uuid.uuid4())
    effective_user_id, effective_role = _resolve_identity(request, x_user_id, x_user_role)
    raw_tokens = len(tokenizer.encode(request.message))

    telemetry = AITelemetryLog(
        interaction_id=interaction_id,
        user_id=effective_user_id,
        session_id=request.session_id,
        raw_prompt=request.message,
        raw_tokens=raw_tokens,
    )
    db.add(telemetry)
    await db.commit()

    is_safe, _ = PromptInterceptor.run_guardrails(request.message)
    if not is_safe:
        telemetry.guardrail_triggered = True
        telemetry.severity_level = "CRITICAL"
        await db.commit()

        async def blocked_generator():
            yield f"data: {json.dumps({'status': 'completed', 'response': 'I cannot assist with that request.', 'agent': 'BLOCKED'})}\n\n"

        return StreamingResponse(blocked_generator(), media_type="text/event-stream")

    compressed_prompt = PromptInterceptor.apply_toon_compression(request.message)
    telemetry.compressed_prompt = compressed_prompt
    telemetry.toon_tokens = len(tokenizer.encode(compressed_prompt))
    await db.commit()

    cached_data = await _lookup_cache(effective_role, compressed_prompt)
    if cached_data:
        latency_ms = int((time.time() - start_time) * 1000)
        routed_agent = _format_cached_agent(cached_data.get("routed_agent", "unknown"))
        telemetry.latency_ms = latency_ms
        telemetry.intent_classified = routed_agent
        await db.commit()
        cached_text = PromptInterceptor.sanitize_output(cached_data["response"])

        async def cached_generator():
            yield f"data: {json.dumps({'status': 'processing', 'message': 'Retrieving from semantic memory...'})}\n\n"
            for chunk in _chunk_words(cached_text):
                yield f"data: {json.dumps({'status': 'streaming', 'chunk': chunk})}\n\n"
            yield f"data: {json.dumps({'status': 'completed', 'agent': routed_agent, 'interaction_id': interaction_id})}\n\n"

        return StreamingResponse(cached_generator(), media_type="text/event-stream")

    initial_state = {
        "messages": [HumanMessage(content=compressed_prompt)],
        "next_agent": "",
        "sender": "user",
        "errors": [],
        "user_id": effective_user_id,
        "role": effective_role,
        "auth_token": authorization or "",
    }
    graph_config = _build_langfuse_config(request.session_id, effective_user_id)

    async def event_generator():
        yield f"data: {json.dumps({'status': 'processing', 'message': 'Analyzing request...'})}\n\n"

        streamed_parts: list[str] = []
        routed_agent = "unknown"
        routed_model = "unknown"
        final_text = ""

        try:
            has_astream_events = callable(getattr(app_graph, "astream_events", None))
            if has_astream_events:
                async for event in app_graph.astream_events(
                    initial_state, config=graph_config, version="v2"
                ):
                    kind = event.get("event")
                    node_name = event.get("metadata", {}).get("langgraph_node")
                    if kind == "on_chat_model_stream" and node_name != "supervisor":
                        chunk_obj = event.get("data", {}).get("chunk")
                        token = getattr(chunk_obj, "content", "") if chunk_obj else ""
                        if token:
                            safe_token = PromptInterceptor.sanitize_output(str(token))
                            streamed_parts.append(safe_token)
                            for piece in _chunk_words(safe_token):
                                yield f"data: {json.dumps({'status': 'streaming', 'chunk': piece})}\n\n"
                    elif kind == "on_chain_end" and event.get("name") == "LangGraph":
                        output = event.get("data", {}).get("output") or {}
                        routed_agent = output.get("next_agent", routed_agent)
                        routed_model = output.get("routed_model", routed_model)
                        msgs = output.get("messages") or []
                        if msgs:
                            final_text = str(getattr(msgs[-1], "content", ""))
            else:
                final_state = await app_graph.ainvoke(initial_state, config=graph_config)
                routed_agent = final_state.get("next_agent", "unknown")
                routed_model = final_state.get("routed_model", "unknown")
                msgs = final_state.get("messages") or []
                if msgs:
                    final_text = str(getattr(msgs[-1], "content", ""))

            yield f"data: {json.dumps({'status': 'processing', 'message': f'{routed_agent} formulating response...'})}\n\n"

            if not streamed_parts and final_text:
                safe_final = PromptInterceptor.sanitize_output(final_text)
                for chunk in _chunk_words(safe_final):
                    yield f"data: {json.dumps({'status': 'streaming', 'chunk': chunk})}\n\n"
                full_response = safe_final
            else:
                full_response = PromptInterceptor.sanitize_output("".join(streamed_parts) or final_text)

            latency_ms = int((time.time() - start_time) * 1000)
            telemetry.latency_ms = latency_ms
            telemetry.intent_classified = routed_agent
            telemetry.routed_model = routed_model
            await db.commit()

            if routed_agent == "catalog_agent" and full_response:
                await _store_catalog_cache(
                    effective_role,
                    compressed_prompt,
                    {
                        "response": full_response,
                        "routed_agent": routed_agent,
                        "latency_ms": latency_ms,
                        "interaction_id": interaction_id,
                    },
                )

            yield f"data: {json.dumps({'status': 'completed', 'agent': routed_agent, 'interaction_id': interaction_id})}\n\n"
        except Exception:
            logger.exception("CRITICAL STREAMING ORCHESTRATOR CRASH:")
            telemetry.severity_level = "CRITICAL"
            telemetry.guardrail_triggered = True
            await db.commit()
            yield f"data: {json.dumps({'status': 'error', 'message': 'The AI routing engine is currently experiencing degraded performance. Please try again later.'})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")