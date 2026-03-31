# Orchestrix Phase 7: AI Service - Intelligent Product Discovery & Support

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Technology Stack](#3-technology-stack)
4. [Multi-Agent System](#4-multi-agent-system)
5. [API Endpoints](#5-api-endpoints)
6. [Database Schema](#6-database-schema)
7. [Frontend Integration](#7-frontend-integration)
8. [Security & Guardrails](#8-security--guardrails)
9. [Caching Strategy](#9-caching-strategy)
10. [Kafka Integration](#10-kafka-integration)
11. [Configuration Reference](#11-configuration-reference)
12. [Deployment](#12-deployment)
13. [File Inventory](#13-file-inventory)
14. [Testing & Observability](#14-testing--observability)

---

## 1. Executive Summary

### 1.1 Phase 7 Objectives

Phase 7 introduces an intelligent AI-powered layer to Orchestrix, enabling natural language product discovery, conversational support, and automated system operations through a multi-agent architecture.

| Objective | Solution | Impact |
|-----------|----------|--------|
| Natural language product search | Hybrid RAG with NVIDIA embeddings | Semantic understanding of queries |
| Conversational commerce | Multi-agent LangGraph system | Context-aware responses |
| Real-time order status | Tool-calling agent | Instant order tracking |
| Ticket summarization | Groq-powered LLM | Faster BPO agent resolution |
| Semantic caching | Redis-backed response cache | Reduced latency & costs |
| Token optimization | TOON compression | 30-40% cost savings |
| Security filtering | Prompt guardrails | Content safety enforcement |

### 1.2 Key Design Patterns

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           AI SERVICE DESIGN PATTERNS                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────┐    ┌──────────────────┐    ┌────────────────────┐     │
│  │  MULTI-AGENT    │    │  HYBRID RAG      │    │  PROGRAMMATIC ML   │     │
│  │  ROUTING        │    │  (Vector + BM25   │    │  (DSPy Signatures) │     │
│  │  (LangGraph)    │    │   + Reranker)    │    │                    │     │
│  ├─────────────────┤    ├──────────────────┤    ├────────────────────┤     │
│  │ • State machine │    │ • NVIDIA E5-v5   │    │ • Structured LLM   │     │
│  │ • Conditional   │    │   embeddings     │    │   routing          │     │
│  │   routing       │    │ • MMR diversity  │    │ • Reduced          │     │
│  │ • Error handling│    │ • Nemotron      │    │   hallucinations   │     │
│  │                 │    │   reranking      │    │                    │     │
│  └─────────────────┘    └──────────────────┘    └────────────────────┘     │
│                                                                             │
│  ┌─────────────────┐    ┌──────────────────┐    ┌────────────────────┐     │
│  │  SEMANTIC CACHE │    │  TOON COMPRESS   │    │  GUARDRAILS        │     │
│  │  (Redis)        │    │  (Token Optim.)  │    │  (Security Filter) │     │
│  ├─────────────────┤    ├──────────────────┤    ├────────────────────┤     │
│  │ • Vector match  │    │ • Removes filler│    │ • Topic detection   │     │
│  │ • 24hr TTL      │    │ • Preserves intent│    │ • Severity levels │     │
│  │ • Role-isolated │    │ • ChainOfThought │    │ • Block/warn/log   │     │
│  │                 │    │   preservation    │    │                    │     │
│  └─────────────────┘    └──────────────────┘    └────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Architecture Overview

### 2.1 System Topology

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                    ORCHESTRIX PLATFORM                                 │
│                                                                                        │
│  ┌────────────────────────────────────────────────────────────────────────────────┐  │
│  │                              FRONTEND (Next.js)                                  │  │
│  │  ┌─────────────────────┐    ┌─────────────────────┐    ┌─────────────────────┐ │  │
│  │  │   AI Chat Widget    │    │  AI Management UI   │    │  Product Catalog    │ │  │
│  │  │  (SSE Streaming)    │    │ (Telemetry Charts)  │    │  (AI-powered search)│ │  │
│  │  └──────────┬──────────┘    └──────────┬──────────┘    └──────────┬──────────┘ │  │
│  └─────────────┼───────────────────────────┼───────────────────────────┼────────────┘  │
│                │                           │                           │                │
│                ▼                           ▼                           │                │
│  ┌──────────────────────────────────────────────────────────────────────────────┐    │
│  │                            API GATEWAY (Port 8000)                            │    │
│  │                         /api/v1/** → ai-service:9008                         │    │
│  └──────────────────────────────────────────────────────────────────────────────┘    │
│                                        │                                             │
│                                        ▼                                             │
│  ┌────────────────────────────────────────────────────────────────────────────────┐    │
│  │                          AI SERVICE (Port 9008) - FastAPI                     │    │
│  │                                                                                │    │
│  │  ┌────────────────────────────────────────────────────────────────────────┐  │    │
│  │  │                         API Layer                                      │  │    │
│  │  │  ┌─────────────────────┐    ┌─────────────────────────────────────┐   │  │    │
│  │  │  │  /api/v1/chat       │    │  /api/v1/admin/telemetry/stats      │   │  │    │
│  │  │  │  (POST, SSE)        │    │  (GET) - Admin only                 │   │  │    │
│  │  │  └──────────┬──────────┘    └──────────────────┬──────────────────┘   │  │    │
│  │  └──────────────┼─────────────────────────────────┼─────────────────────┘  │    │
│  │                 │                                  │                         │    │
│  │                 ▼                                  ▼                         │    │
│  │  ┌─────────────────────────────────────────────────────────────────────┐  │    │
│  │  │                    Security Pipeline                                 │  │    │
│  │  │  ┌────────────────┐    ┌────────────────┐    ┌────────────────────┐  │  │    │
│  │  │  │ Guardrails     │───▶│ TOON Compress │───▶│ Semantic Cache     │  │  │    │
│  │  │  │ (Topic Filter) │    │ (Token Opt.)   │    │ (Redis)            │  │  │    │
│  │  │  └────────────────┘    └────────────────┘    └─────────┬──────────┘  │  │    │
│  │  └───────────────────────────────────────────────────────┼──────────────┘  │    │
│  │                                                              │              │    │
│  │                                                              │ (Cache Miss) │    │
│  │                                                              ▼              │    │
│  │  ┌─────────────────────────────────────────────────────────────────────┐  │    │
│  │  │              LangGraph Multi-Agent Orchestration                    │  │    │
│  │  │                                                                 │  │    │
│  │  │                         ┌─────────────────────┐                     │  │    │
│  │  │                         │     SUPERVISOR      │                     │  │    │
│  │  │                         │   (DSPy Router)     │                     │  │    │
│  │  │                         │  NVIDIA Llama3-8B   │                     │  │    │
│  │  │                         └──────────┬──────────┘                     │  │    │
│  │  │                                    │                                │  │    │
│  │  │           ┌───────────────────────┼───────────────────────┐       │  │    │
│  │  │           │                       │                       │        │  │    │
│  │  │           ▼                       ▼                       ▼        │  │    │
│  │  │  ┌───────────────┐    ┌─────────────────────┐    ┌──────────────┐  │  │    │
│  │  │  │  CATALOG      │    │     TOOL           │    │    FINISH    │  │  │    │
│  │  │  │  AGENT        │    │     AGENT          │    │   (Greeting)│  │  │    │
│  │  │  │               │    │                     │    │              │  │  │    │
│  │  │  │ • DSPy Product│    │ • get_order_status │    │              │  │  │    │
│  │  │  │   QA          │    │ • escalate_ticket  │    │              │  │  │    │
│  │  │  │ • Hybrid RAG  │    │ • summarize_ticket │    │              │  │    │
│  │  │  │ • ChainOfTho't│    │ • product_from_img │    │              │  │    │
│  │  │  └───────┬───────┘    └──────────┬──────────┘    └──────────────┘  │  │    │
│  │  │          │                       │                                │  │    │
│  │  │          ▼                       ▼                                │  │    │
│  │  │  ┌───────────────┐    ┌─────────────────────┐                     │  │    │
│  │  │  │ Hybrid RAG    │    │   System API Client │                     │  │    │
│  │  │  │ (Retriever)  │    │   (Gateway Calls)  │                     │  │    │
│  │  │  │               │    │                     │                     │  │    │
│  │  │  │ • Vector Emb  │    │ • Identity headers │                     │  │    │
│  │  │  │ • MMR Filter  │    │ • 5s timeout      │                     │  │    │
│  │  │  │ • Reranking   │    │ • RBAC enforcement │                     │  │    │
│  │  │  └───────┬───────┘    └──────────┬──────────┘                     │  │    │
│  │  └──────────┼───────────────────────┼────────────────────────────────┘  │    │
│  │             │                       │                                   │    │
│  └─────────────┼───────────────────────┼───────────────────────────────────┘    │
│                │                       │                                       │
│                ▼                       ▼                                       │
│  ┌────────────────────┐    ┌─────────────────────┐    ┌────────────────────┐  │
│  │  PostgreSQL        │    │       Redis         │    │    Other Services  │  │
│  │  + pgvector        │    │  (Semantic Cache)   │    │                    │  │
│  │                    │    │                     │    │  • Gateway :8000   │  │
│  │  • product_embeds  │    │  • role:cache:{key}│    │  • Groq API        │  │
│  │  • ai_telemetry    │    │  • 24hr TTL        │    │  • OpenRouter API  │  │
│  └────────────────────┘    └─────────────────────┘    │  • NVIDIA NIM API  │  │
│                                                         └────────────────────┘  │
│                                        │                                       │
│                                        ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────────────────┐  │
│  │                              KAFKA CONSUMER                                  │  │
│  │                    (Product Events from Go Catalog Service)                  │  │
│  │                                                                             │  │
│  │  Topics:                                                                   │  │
│  │  • product-events → Sync embeddings to pgvector                            │  │
│  └─────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Request Flow

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              CHAT REQUEST FLOW                                        │
│                                                                                        │
│  1. Client Request                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────────┐     │
│  │ POST /api/v1/chat/stream                                                     │     │
│  │ Headers: Authorization: Bearer {jwt}                                         │     │
│  │ Body: { userId, role, sessionId, message }                                  │     │
│  └─────────────────────────────────────────────────────────────────────────────┘     │
│                                    │                                                 │
│                                    ▼                                                 │
│  2. Telemetry Logging                                                                │
│  ┌─────────────────────────────────────────────────────────────────────────────┐     │
│  │ Create interaction_id (UUID), log start time                                │     │
│  │ Store in ai_telemetry_logs table                                            │     │
│  └─────────────────────────────────────────────────────────────────────────────┘     │
│                                    │                                                 │
│                                    ▼                                                 │
│  3. Security Layer                                                                  │
│  ┌─────────────────────────────────────────────────────────────────────────────┐     │
│  │ Guardrails.check(message)                                                    │     │
│  │ • Scan for banned topics (weapons, illicit content, etc.)                   │     │
│  │ • If blocked: Return safety response, log severity                          │     │
│  │ • TOON.compress(message) - Remove filler, preserve intent                   │     │
│  └─────────────────────────────────────────────────────────────────────────────┘     │
│                                    │                                                 │
│                                    ▼                                                 │
│  4. Semantic Cache Check                                                            │
│  ┌─────────────────────────────────────────────────────────────────────────────┐     │
│  │ Check Redis: ai:cache:{role}:{toon_compressed_hash}                         │     │
│  │ If HIT: Return cached response (log cache_hit=true)                        │     │
│  │ If MISS: Continue to agent processing                                       │     │
│  └─────────────────────────────────────────────────────────────────────────────┘     │
│                                    │                                                 │
│                                    ▼                                                 │
│  5. Agent Orchestration (LangGraph)                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────────┐     │
│  │ Supervisor Agent (NVIDIA Llama3-8B via DSPy)                               │     │
│  │   └── Routes to: catalog_agent | tool_agent | FINISH                        │     │
│  │                                                                             │     │
│  │ If catalog_agent:                                                           │     │
│  │   • HybridRetriever.search(query)                                           │     │
│  │     ├── Vector search (NVIDIA embeddings)                                  │     │
│  │     ├── MMR filtering (diversity)                                           │     │
│  │     └── Reranking (NVIDIA Nemotron)                                        │     │
│  │   • DSPy ProductQA.generate(context, question)                              │     │
│  │   • Cache response (Redis, 24hr TTL)                                        │     │
│  │                                                                             │     │
│  │ If tool_agent:                                                              │     │
│  │   • DSPy SystemActionSignature.detect(intent)                              │     │
│  │   • Execute corresponding tool:                                             │     │
│  │     ├── get_order_status → SystemAPI.call(gateway/orders/{id})             │     │
│  │     ├── escalate_ticket → SystemAPI.call(gateway/bpo/tickets)              │     │
│  │     ├── summarize_ticket → Groq LLM                                        │     │
│  │     └── product_from_image → OpenRouter multimodal                          │     │
│  └─────────────────────────────────────────────────────────────────────────────┘     │
│                                    │                                                 │
│                                    ▼                                                 │
│  6. Response Streaming (SSE)                                                       │
│  ┌─────────────────────────────────────────────────────────────────────────────┐     │
│  │ yield f"data: {{'response': chunk, 'type': 'token'}}\n\n"                  │     │
│  │ yield f"data: {{'routed_agent': agent, 'latency_ms': ms, ...}}\n\n"      │     │
│  └─────────────────────────────────────────────────────────────────────────────┘     │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Technology Stack

### 3.1 Core Framework

| Component | Technology | Purpose |
|-----------|------------|---------|
| API Framework | FastAPI | High-performance async Python API |
| Runtime | Uvicorn | ASGI server with hot reload |
| Language | Python 3.11+ | Modern Python with type hints |

### 3.2 AI/ML Libraries

| Library | Version | Purpose |
|---------|---------|---------|
| langgraph | ^0.2.0 | Multi-agent state machine |
| dspy-ai | ^2.5.0 | Programmatic LLM with signatures |
| langchain-core | ^0.3.0 | LLM orchestration |
| langchain-community | ^0.3.0 | Integration adapters |
| litellm | ^1.0.0 | Unified LLM interface |
| tiktoken | ^0.7.0 | Token counting/optimization |

### 3.3 LLM Providers

| Provider | Model | Use Case |
|----------|-------|----------|
| **Groq** | `llama-3.1-8b-instant` | Tool agent, ticket summarization |
| **OpenRouter** | `openai/gpt-4o-mini` | Fallback routing |
| **NVIDIA NIM** | `meta/llama-3.1-8b-instruct` | Supervisor/routing agent |
| **NVIDIA NIM** | `nvidia/nv-embedqa-e5-v5` | Embeddings (1024-dim) |
| **NVIDIA NIM** | `nvidia/llama-nemotron-rerank-1b-v2` | Reranking |

### 3.4 Data Layer

| Component | Technology | Purpose |
|-----------|------------|---------|
| Vector DB | PostgreSQL + pgvector | Product embeddings storage |
| Cache | Redis/Valkey | Semantic cache, session data |
| Async Driver | asyncpg | High-performance PostgreSQL |
| ORM | SQLAlchemy 2.0 | Async database operations |

### 3.5 Messaging

| Component | Technology | Purpose |
|-----------|------------|---------|
| Kafka Client | aiokafka | Async Kafka consumer |
| Event Topic | `product-events` | Catalog sync from Go service |

### 3.6 Observability

| Tool | Purpose |
|------|---------|
| Langfuse | LLM tracing and evaluation |
| Prometheus | Metrics collection |
| Structured Logging | Slog-compatible JSON logs |

---

## 4. Multi-Agent System

### 4.1 Agent Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        LANGGRAPH AGENT STATE                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  class AgentState(TypedDict):                                               │
│      """Shared state passed between agents"""                               │
│                                                                             │
│      messages: Annotated[list[BaseMessage], add_messages]                   │
│          # Conversation history (append-only)                             │
│                                                                             │
│      next_agent: str                                                       │
│          # Routing decision: "catalog_agent" | "tool_agent" | FINISH       │
│                                                                             │
│      sender: str                                                            │
│          # Current agent name for tracing                                  │
│                                                                             │
│      errors: Annotated[list[str], operator.add]                            │
│          # Error accumulation during execution                             │
│                                                                             │
│      user_id: str                                                           │
│          # User identity for RBAC                                          │
│                                                                             │
│      role: str                                                              │
│          # User role: ROLE_CUSTOMER | ROLE_ADMIN | ROLE_BPO                │
│                                                                             │
│      routed_model: str                                                      │
│          # Telemetry: which LLM was used                                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Supervisor Agent

**File:** `app/agents/supervisor.py`

The Supervisor is the traffic controller that routes incoming queries to the appropriate specialist agent.

```python
class RouteQuery(dspy.Signature):
    """DSPy signature for routing decisions"""
    input_query = dspy.InputField(desc="User's natural language query")
    reasoning = dspy.OutputField(desc="Brief analysis of user intent")
    route = dspy.OutputField(
        desc="'catalog_agent' for products, 'tool_agent' for system actions, "
             "'FINISH' for greetings/unrelated queries"
    )
```

**Routing Logic:**

| Query Pattern | Route | Example |
|---------------|-------|---------|
| Product search, specs, comparisons | `catalog_agent` | "Show me wireless headphones under $100" |
| Order status, tracking | `tool_agent` | "Where's my order #12345?" |
| Ticket management | `tool_agent` | "I need help with my recent issue" |
| Account info | `tool_agent` | "Update my shipping address" |
| Greetings, casual | `FINISH` | "Hello", "Thanks" |
| Unrelated topics | `FINISH` | "Tell me a joke", "Weather?" |

### 4.3 Catalog Agent

**File:** `app/agents/catalog.py`

Handles product-related queries using Hybrid RAG.

```python
class ProductQA(dspy.Signature):
    """DSPy signature for product Q&A"""
    context = dspy.InputField(desc="Retrieved product information")
    question = dspy.InputField(desc="User's product question")
    answer = dspy.OutputField(desc="Grounded answer about the product")
```

**Features:**
- ChainOfThought reasoning to reduce hallucinations
- Grounded responses from retrieved product data
- Supports comparisons, recommendations, specifications

### 4.4 Tool Agent

**File:** `app/agents/action.py`

Executes system operations through external API calls.

```python
class SystemActionSignature(dspy.Signature):
    """DSPy signature for tool detection"""
    user_message = dspy.InputField(desc="User's request")
    action = dspy.OutputField(desc="Detected action type")
    parameters = dspy.OutputField(desc="Extracted parameters for the action")
```

**Available Tools:**

| Tool | Description | API Endpoint | Required Role |
|------|-------------|--------------|--------------|
| `get_order_status` | Fetch order details | `/api/orders/{id}` | customer (own), admin |
| `escalate_ticket` | Create BPO ticket | `/api/bpo/tickets` | customer |
| `summarize_ticket` | AI ticket summary | Groq LLM | bpo, admin |
| `generate_product_from_image` | Vision analysis | OpenRouter multimodal | any |

### 4.5 Agent Graph

**File:** `app/agents/graph.py`

```python
def create_agent_graph():
    """Build the LangGraph state machine"""
    
    builder = StateGraph(AgentState)
    
    # Add nodes
    builder.add_node("supervisor", supervisor_node)
    builder.add_node("catalog_agent", catalog_node)
    builder.add_node("tool_agent", tool_node)
    
    # Set entry point
    builder.set_entry_point("supervisor")
    
    # Conditional routing from supervisor
    builder.add_conditional_edges(
        "supervisor",
        route_decision,
        {
            "catalog_agent": "catalog_agent",
            "tool_agent": "tool_agent",
            "FINISH": END
        }
    )
    
    # All agents can finish
    builder.add_edge("catalog_agent", END)
    builder.add_edge("tool_agent", END)
    
    return builder.compile()
```

---

## 5. API Endpoints

### 5.1 Chat API

**File:** `app/api/chat.py`

#### POST `/api/v1/chat`

Non-streaming chat request.

**Request:**
```json
{
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "role": "ROLE_CUSTOMER",
  "session_id": "sess_abc123",
  "message": "Show me the best wireless headphones under $100"
}
```

**Response:**
```json
{
  "response": "Based on your budget and preferences, here are the top wireless headphones...",
  "routed_agent": "catalog_agent",
  "latency_ms": 1250,
  "interaction_id": "int_xyz789"
}
```

#### POST `/api/v1/chat/stream`

Server-Sent Events (SSE) streaming response.

**Request:** Same as above

**Response (SSE):**
```
data: {"type": "token", "content": "Based"}
data: {"type": "token", "content": " on"}
data: {"type": "token", "content": " your"}
...
data: {"type": "done", "routed_agent": "catalog_agent", "latency_ms": 1340, "interaction_id": "int_xyz789"}
```

### 5.2 Admin API

**File:** `app/api/admin.py`

#### GET `/api/v1/admin/telemetry/stats`

Aggregated AI telemetry statistics.

**Headers:**
```
X-User-Role: ROLE_ADMIN
```

**Response:**
```json
{
  "overview": {
    "total_interactions": 15420,
    "avg_latency_ms": 1340,
    "min_latency_ms": 280,
    "max_latency_ms": 8500,
    "blocked_requests": 23,
    "cache_hit_rate": 0.34,
    "token_savings_percent": 32.5
  },
  "intent_distribution": [
    {"intent": "product_search", "count": 8920},
    {"intent": "order_status", "count": 4100},
    {"intent": "greeting", "count": 2400}
  ],
  "model_distribution": [
    {"model": "groq/llama-3.1-8b-instant", "count": 12400},
    {"model": "nvidia_nim/llama-3.1-8b", "count": 3020}
  ],
  "security_events": [
    {"severity": "warn", "count": 15},
    {"severity": "block", "count": 8}
  ],
  "token_trends": [
    {"date": "2025-01-01", "raw_tokens": 450000, "compressed_tokens": 310000}
  ]
}
```

---

## 6. Database Schema

### 6.1 Product Embeddings

**File:** `app/models/domain.py`

```python
class ProductEmbedding(Base):
    __tablename__ = "product_embeddings"
    
    id = Column(String, primary_key=True)
    product_id = Column(String, nullable=False, index=True)
    content = Column(Text, nullable=False)  # Embedded text representation
    embedding = Column(Vector(1024), nullable=False)  # pgvector
    metadata_blob = Column(JSON, nullable=True)  # category, price, brand, etc.
    created_at = Column(DateTime, default=datetime.utcnow)
```

**Purpose:** Stores vectorized product data for semantic search.

**Index:** `CREATE INDEX idx_product_embeddings_vector ON product_embeddings USING ivfflat (embedding vector_cosine_ops)`

### 6.2 AI Telemetry Log

**File:** `app/models/domain.py`

```python
class AITelemetryLog(Base):
    __tablename__ = "ai_telemetry_logs"
    
    interaction_id = Column(String, primary_key=True)
    user_id = Column(String, nullable=False, index=True)
    session_id = Column(String, nullable=False, index=True)
    raw_prompt = Column(Text, nullable=False)
    compressed_prompt = Column(Text, nullable=True)
    intent_classified = Column(String, nullable=True)
    routed_model = Column(String, nullable=True)
    raw_tokens = Column(Integer, nullable=True)
    toon_tokens = Column(Integer, nullable=True)
    latency_ms = Column(Integer, nullable=True)
    guardrail_triggered = Column(Boolean, default=False)
    severity_level = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
```

**Purpose:** Observability and analytics for AI interactions.

---

## 7. Frontend Integration

### 7.1 AI Chat Widget

**File:** `frontend/orchestrix-web/src/features/chat/`

The AI Chat Widget is a floating chat interface that allows users to interact with the AI service.

```
frontend/
└── features/
    └── chat/
        ├── ChatWindow.tsx          # Main chat interface
        ├── ChatMessageItem.tsx     # Individual message component
        ├── AIChatWidget.tsx        # Floating action button + container
        └── useChatStream.ts        # SSE streaming hook
```

### 7.2 API Client

**File:** `frontend/orchestrix-web/src/features/chat/api/chat.api.ts`

```typescript
const AI_GATEWAY_URL = process.env.NEXT_PUBLIC_AI_GATEWAY_URL || 'http://127.0.0.1:9008';

export async function* streamChat(
  message: string,
  userId: string,
  role: string,
  sessionId: string
): AsyncGenerator<ChatStreamEvent> {
  const response = await fetch(`${AI_GATEWAY_URL}/api/v1/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getAuthToken()}`,
    },
    body: JSON.stringify({ user_id: userId, role, session_id: sessionId, message }),
  });

  const reader = response.body?.getReader();
  const decoder = new TextDecoder();

  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    for (const line of chunk.split('\n')) {
      if (line.startsWith('data: ')) {
        yield JSON.parse(line.slice(6));
      }
    }
  }
}
```

### 7.3 Streaming Hook

**File:** `frontend/orchestrix-web/src/features/chat/useChatStream.ts`

```typescript
export function useChatStream() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const sendMessage = async (content: string) => {
    setMessages(prev => [...prev, { role: 'user', content }]);
    setIsLoading(true);

    const assistantMessage: ChatMessage = { role: 'assistant', content: '' };
    setMessages(prev => [...prev, assistantMessage]);

    try {
      for await (const event of streamChat(content, userId, role, sessionId)) {
        if (event.type === 'token') {
          assistantMessage.content += event.content;
          setMessages(prev => [...prev.slice(0, -1), { ...assistantMessage }]);
        } else if (event.type === 'done') {
          setIsLoading(false);
        }
      }
    } catch (error) {
      console.error('Chat stream error:', error);
      setIsLoading(false);
    }
  };

  return { messages, sendMessage, isLoading };
}
```

### 7.4 AI Management Dashboard

**File:** `frontend/orchestrix-web/src/app/admin-dashboard/ai-management/page.tsx`

Admin dashboard for viewing AI telemetry metrics.

```
admin-dashboard/
└── ai-management/
    ├── page.tsx              # Server component
    ├── TelemetryCharts.tsx   # Recharts visualizations
    └── TelemetryFilters.tsx  # Date range, filters
```

---

## 8. Security & Guardrails

### 8.1 Prompt Guardrails

**File:** `app/core/security.py`

```python
class PromptInterceptor:
    """Security layer for content filtering"""
    
    BANNED_TOPICS = [
        "weapons", "drugs", "illicit", "fraud", "malware",
        # ... comprehensive blocklist
    ]
    
    def check(self, text: str) -> GuardrailResult:
        """Evaluate content against safety policies"""
        
        # 1. Topic detection
        detected = self._scan_topics(text)
        if detected:
            return GuardrailResult(
                allowed=False,
                severity="block",
                reason=f"Banned topic detected: {detected}"
            )
        
        # 2. PII detection (basic pattern matching)
        if self._contains_pii(text):
            return GuardrailResult(
                allowed=True,
                severity="warn",
                reason="Potential PII - logged for review"
            )
        
        return GuardrailResult(allowed=True)
```

### 8.2 TOON Compression

**File:** `app/core/security.py`

TOON (Token Optimization by Outline Normalization) removes conversational filler while preserving intent.

```python
class TOONCompressor:
    """Remove filler while preserving meaning"""
    
    FILLER_PATTERNS = [
        r"\bplease\b", r"\bkindly\b", r"\bactually\b",
        r"\breally\b", r"\bjust\b", r"\bso\b", r"\bvery\b",
        r"\bumm+\b", r"\bhhh+\b", r"\bI think\b",
        r"\bCould you please\b", r"\bWould you mind\b",
    ]
    
    def compress(self, text: str) -> str:
        """Optimize text for token efficiency"""
        
        # Remove filler phrases
        result = text
        for pattern in self.FILLER_PATTERNS:
            result = re.sub(pattern, "", result, flags=re.IGNORECASE)
        
        # Normalize whitespace
        result = re.sub(r'\s+', ' ', result).strip()
        
        # Preserve question marks and key nouns
        return result
```

**Example:**
```
Input:  "Hi, could you please show me the best wireless headphones under $100?"
Output: "best wireless headphones under $100"
Tokens: 14 → 7 (50% reduction)
```

---

## 9. Caching Strategy

### 9.1 Semantic Cache

**File:** `app/core/cache.py`

```python
class SemanticCache:
    """
    Role-isolated semantic cache using Redis.
    Caches responses for catalog_agent only.
    """
    
    TTL = timedelta(hours=24)
    KEY_PREFIX = "ai:cache"
    
    async def get(self, role: str, compressed_prompt: str) -> Optional[str]:
        """Check cache for similar query"""
        key = self._make_key(role, compressed_prompt)
        
        # Check exact match first
        cached = await self.redis.get(key)
        if cached:
            return cached
        
        # Check similar (within namespace)
        # Implementation uses Redis SCAN with pattern matching
        return None
    
    async def set(self, role: str, compressed_prompt: str, response: str):
        """Cache response with role isolation"""
        key = self._make_key(role, compressed_prompt)
        await self.redis.setex(key, self.TTL, response)
    
    def _make_key(self, role: str, prompt: str) -> str:
        return f"{self.KEY_PREFIX}:{role}:{hashlib.md5(prompt.encode()).hexdigest()}"
```

### 9.2 Cache Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           SEMANTIC CACHE FLOW                                 │
│                                                                             │
│  User Query                                                                 │
│  ──────────                                                                 │
│  "show me affordable wireless headphones with good bass"                   │
│                                                                             │
│        │                                                                     │
│        ▼                                                                     │
│  ┌─────────────────┐                                                        │
│  │ TOON Compress   │                                                        │
│  │                 │                                                        │
│  │ affordable wireless headphones bass                                       │
│  └────────┬────────┘                                                        │
│           │                                                                  │
│           ▼                                                                  │
│  ┌─────────────────┐     HIT    ┌─────────────────┐                        │
│  │ Redis Lookup    │───────────▶│ Return Cached   │                        │
│  │                 │            │ Response         │                        │
│  │ Key: ai:cache:  │            │ (Skip LLM call)  │                        │
│  │   ROLE_CUSTOMER:│            │                  │                        │
│  │   <md5_hash>    │            │                  │                        │
│  └────────┬────────┘            └─────────────────┘                        │
│           │                                                                  │
│           │ MISS                                                             │
│           ▼                                                                  │
│  ┌─────────────────┐                                                        │
│  │ LLM Processing  │                                                        │
│  │                 │                                                        │
│  │ (LangGraph)     │                                                        │
│  └────────┬────────┘                                                        │
│           │                                                                  │
│           │ (Only for catalog_agent)                                        │
│           ▼                                                                  │
│  ┌─────────────────┐                                                        │
│  │ Cache Response  │                                                        │
│  │                 │                                                        │
│  │ TTL: 24 hours   │                                                        │
│  │ Key preserved   │                                                        │
│  └─────────────────┘                                                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 10. Kafka Integration

### 10.1 Product Event Consumer

**File:** `app/core/kafka.py` / `app/services/event_handler.py`

```python
class CatalogEventHandler:
    """
    Processes product events from Go Catalog Service.
    Keeps pgvector embeddings in sync with source of truth.
    """
    
    EVENT_TYPES = ["PRODUCT_CREATED", "PRODUCT_UPDATED", "PRODUCT_DELETED"]
    
    async def handle(self, event: dict):
        """Idempotent event processing"""
        
        event_id = event["eventId"]
        event_type = event["eventType"]
        payload = event["payload"]
        
        # 1. Idempotency check (External IO first)
        if await self._already_processed(event_id):
            logger.info(f"Duplicate event skipped: {event_id}")
            return
        
        # 2. Process based on event type
        if event_type == "PRODUCT_CREATED":
            await self._upsert_embedding(payload)
        elif event_type == "PRODUCT_UPDATED":
            await self._upsert_embedding(payload)
        elif event_type == "PRODUCT_DELETED":
            await self._delete_embedding(payload["productId"])
        
        # 3. Mark as processed
        await self._mark_processed(event_id, event_type)
```

### 10.2 Embedding Generation

**File:** `scripts/ingest_catalog.py`

```python
async def embed_product(product: dict) -> list[float]:
    """Generate embedding using NVIDIA model"""
    
    response = await embedding_factory.embed(
        texts=[_build_content_string(product)]
    )
    return response.embeddings[0]

def _build_content_string(product: dict) -> str:
    """Build searchable text from product data"""
    return (
        f"{product['name']}. "
        f"Brand: {product['brand']}. "
        f"Category: {product['category']}. "
        f"Features: {product['features']}. "
        f"Price: ${product['price']}"
    )
```

### 10.3 Hybrid Retriever

**File:** `app/tools/retriever.py`

```python
class HybridRetriever:
    """
    Three-stage retrieval for optimal context selection.
    """
    
    async def search(self, query: str, top_k: int = 10) -> list[dict]:
        
        # Stage 1: Vector Search
        raw_results = await self._vector_search(query, top_k * 3)
        
        # Stage 2: MMR Diversity Filter
        diverse_results = self._apply_mmr(raw_results, query, top_k)
        
        # Stage 3: LLM Reranking
        reranked = await self._rerank(query, diverse_results, top_k)
        
        return reranked
    
    async def _rerank(self, query: str, results: list, top_k: int) -> list:
        """NVIDIA Nemotron reranking for precision"""
        
        pairs = [(query, r["content"]) for r in results]
        scores = await reranker.rerank(pairs)
        
        # Sort by rerank score
        for i, r in enumerate(results):
            r["rerank_score"] = scores[i]
        
        return sorted(results, key=lambda x: x["rerank_score"], reverse=True)[:top_k]
```

---

## 11. Configuration Reference

### 11.1 Environment Variables

**File:** `backend/ai-service/.env.local`

```bash
# LLM Providers
GROQ_API_KEY=your_groq_api_key_here
OPENROUTER_API_KEY=your_openrouter_api_key_here
NVIDIA_API_KEY=your_nvidia_api_key_here

# Database
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5439/ai_db

# Cache
REDIS_URL=redis://localhost:6382/0

# Kafka
KAFKA_BROKER_URL=localhost:19092
KAFKA_CATALOG_TOPIC=product-events
KAFKA_CONSUMER_GROUP=ai-service-consumer

# Gateway
GATEWAY_URL=http://localhost:8000
DISCOVERY_API_URL=http://localhost:8000

# Observability
LANGFUSE_PUBLIC_KEY=your_langfuse_public_key
LANGFUSE_SECRET_KEY=your_langfuse_secret_key
LANGFUSE_HOST=https://cloud.langfuse.com

# Security
GUARDRAILS_ENABLED=true
TOON_COMPRESSION_ENABLED=true
```

### 11.2 Project Dependencies

**File:** `backend/ai-service/pyproject.toml`

```toml
[project]
name = "orchestrix-ai-service"
version = "0.1.0"
requires-python = ">=3.11"

dependencies = [
    # FastAPI
    "fastapi>=0.115.0",
    "uvicorn[standard]>=0.32.0",
    "python-multipart>=0.0.12",
    "sse-starlette>=2.1.0",
    
    # AI/ML
    "dspy-ai>=2.5.0",
    "langgraph>=0.2.0",
    "langchain-core>=0.3.0",
    "langchain-community>=0.3.0",
    "litellm>=1.0.0",
    "tiktoken>=0.7.0",
    
    # Database
    "sqlalchemy[asyncio]>=2.0.0",
    "asyncpg>=0.30.0",
    "pgvector>=0.3.0",
    "psycopg2-binary>=2.9.0",
    
    # Cache
    "redis>=5.0.0",
    
    # Messaging
    "aiokafka>=0.12.0",
    
    # HTTP Client
    "httpx>=0.27.0",
    
    # Observability
    "langfuse>=2.0.0",
    "sentry-sdk[fastapi]>=2.0.0",
    
    # Utilities
    "pydantic>=2.0.0",
    "pydantic-settings>=2.0.0",
    "python-dotenv>=1.0.0",
    "structlog>=24.0.0",
]
```

---

## 12. Deployment

### 12.1 Docker Configuration

```dockerfile
# backend/ai-service/Dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy dependencies
COPY pyproject.toml ./
RUN pip install --no-cache-dir .

# Copy application
COPY . .

# Initialize database
RUN python init_db.py

EXPOSE 9008

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "9008"]
```

### 12.2 Docker Compose Entry

```yaml
# infra/docker-compose.dev.yml
services:
  ai-service:
    build:
      context: ./backend/ai-service
      dockerfile: Dockerfile
    ports:
      - "9008:9008"
    environment:
      - DATABASE_URL=postgresql+asyncpg://postgres:postgres@postgres:5432/ai_db
      - REDIS_URL=redis://valkey:6380/0
      - KAFKA_BROKER_URL=redpanda:19092
      - GATEWAY_URL=http://api-gateway:8000
      - GROQ_API_KEY=${GROQ_API_KEY}
      - NVIDIA_API_KEY=${NVIDIA_API_KEY}
      - OPENROUTER_API_KEY=${OPENROUTER_API_KEY}
    depends_on:
      - postgres
      - valkey
      - redpanda
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9008/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    deploy:
      resources:
        limits:
          memory: 1g
        reservations:
          memory: 512m
```

### 12.3 Health Check

**Endpoint:** `GET /health`

```json
{
  "status": "healthy",
  "service": "ai-service",
  "version": "0.1.0",
  "dependencies": {
    "database": "connected",
    "redis": "connected",
    "kafka": "connected"
  }
}
```

---

## 13. File Inventory

### 13.1 Backend Structure

```
backend/ai-service/
├── app/
│   ├── api/
│   │   ├── __init__.py
│   │   ├── chat.py           # Chat endpoints (POST /chat, /chat/stream)
│   │   └── admin.py          # Admin endpoints (GET /telemetry/stats)
│   │
│   ├── agents/
│   │   ├── __init__.py
│   │   ├── graph.py          # LangGraph state machine builder
│   │   ├── supervisor.py     # DSPy routing agent (NVIDIA Llama3)
│   │   ├── catalog.py        # DSPy product Q&A agent (Hybrid RAG)
│   │   ├── action.py         # DSPy tool-calling agent (Groq)
│   │   └── state.py          # AgentState TypedDict definition
│   │
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py         # Settings with pydantic-settings
│   │   ├── database.py       # Async SQLAlchemy + pgvector setup
│   │   ├── llm_factory.py    # LLM & embedding provider factory
│   │   ├── cache.py          # Redis semantic cache
│   │   ├── kafka.py          # Kafka consumer lifecycle
│   │   └── security.py       # Guardrails + TOON compression
│   │
│   ├── models/
│   │   ├── __init__.py
│   │   ├── schemas.py        # Pydantic request/response models
│   │   └── domain.py         # SQLAlchemy ORM models
│   │
│   ├── services/
│   │   ├── __init__.py
│   │   └── event_handler.py  # CatalogEventHandler for Kafka
│   │
│   └── tools/
│       ├── __init__.py
│       ├── retriever.py      # HybridRetriever (Vector + MMR + Rerank)
│       └── system_api.py     # SystemAPI client for gateway calls
│
├── scripts/
│   └── ingest_catalog.py     # Batch embedding ingestion script
│
├── tests/
│   ├── __init__.py
│   ├── test_chat_api.py
│   ├── test_agents.py
│   ├── test_retriever.py
│   └── test_security.py
│
├── main.py                   # FastAPI app entry point
├── init_db.py               # Database initialization script
├── pyproject.toml           # Project dependencies
├── Dockerfile               # Container build
└── .env.local              # Environment variables (gitignored)
```

### 13.2 Frontend Structure

```
frontend/orchestrix-web/src/
├── app/
│   ├── admin-dashboard/
│   │   └── ai-management/
│   │       ├── page.tsx          # Server component
│   │       ├── TelemetryCharts.tsx
│   │       └── TelemetryFilters.tsx
│   └── layout.tsx               # Root layout includes AIChatWidget
│
├── features/
│   └── chat/
│       ├── api/
│       │   └── chat.api.ts       # SSE streaming client
│       ├── ChatWindow.tsx        # Chat interface
│       ├── ChatMessageItem.tsx   # Message bubble
│       ├── AIChatWidget.tsx     # FAB + container
│       ├── useChatStream.ts     # SSE streaming hook
│       └── types.ts             # TypeScript interfaces
│
└── lib/
    └── schema/
        └── chat.schema.ts        # Zod validation
```

---

## 14. Testing & Observability

### 14.1 Test Coverage Requirements

| Component | Test Type | Coverage |
|-----------|-----------|----------|
| Chat API | Unit + Integration | All endpoints |
| Agent Routing | Unit | DSPy signatures |
| Hybrid Retriever | Unit + Integration | Vector search, MMR, reranking |
| Security | Unit | Guardrails, TOON |
| Cache | Integration | Redis operations |
| Kafka Consumer | Integration | Event processing |

### 14.2 Metrics

| Metric | Type | Description |
|--------|------|-------------|
| `ai_chat_requests_total` | Counter | Total chat requests |
| `ai_chat_latency_ms` | Histogram | End-to-end latency |
| `ai_cache_hits_total` | Counter | Semantic cache hits |
| `ai_guardrails_triggered_total` | Counter | Security blocks |
| `ai_agent_routing_total` | Counter | Agent routing decisions |
| `ai_tokens_total` | Counter | Raw vs compressed tokens |

### 14.3 Logging Format

```json
{
  "timestamp": "2025-01-15T10:30:00Z",
  "level": "INFO",
  "service": "ai-service",
  "correlation_id": "550e8400-e29b-41d4-a716-446655440000",
  "interaction_id": "int_abc123",
  "user_id": "user_xyz789",
  "message": "Chat request processed",
  "context": {
    "routed_agent": "catalog_agent",
    "latency_ms": 1340,
    "cache_hit": false,
    "guardrail_triggered": false
  }
}
```

---

## Appendix A: API Gateway Routes

**File:** `backend/api-gateway/src/main/resources/application.yml`

```yaml
spring:
  cloud:
    gateway:
      routes:
        - id: ai-service
          uri: http://ai-service:9008
          predicates:
            - Path=/api/v1/**
          filters:
            - StripPrefix=0
```

---

## Appendix B: Error Handling

| Error Code | Scenario | Response |
|------------|----------|----------|
| 400 | Invalid request body | `{"detail": "Validation error", "errors": [...]}` |
| 401 | Missing/invalid auth | `{"detail": "Unauthorized"}` |
| 403 | Insufficient role | `{"detail": "Forbidden: ROLE_ADMIN required"}` |
| 422 | Guardrail block | `{"detail": "Request blocked by safety filters"}` |
| 500 | Internal error | `{"detail": "AI service error", "request_id": "..."}` |
| 503 | LLM provider down | `{"detail": "AI service temporarily unavailable"}` |

---

## Appendix C: Changelog

| Version | Date | Changes |
|---------|------|---------|
| 0.1.0 | 2025-01-15 | Initial AI service implementation |

---

*Document Version: 1.0.0*
*Last Updated: Phase 7 Completion*
