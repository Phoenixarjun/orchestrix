Here is the corrected and verified `README.md` in Markdown format, incorporating all the fixes you requested (corrected Docker Compose commands, accurate folder structure, MongoDB → Valkey correction, and cleaned-up frontend URLs).

```markdown
<div align="center">
  <img src="./frontend/orchestrix-web/public/LogoDark.png" width="180" alt="Orchestrix Logo"/>

  <h1>Orchestrix</h1>

  <p><b>A distributed e-commerce and real-time support platform built to explore failure paths, distributed consistency, and high-load resilience across 12 polyglot microservices.</b></p>

  <p>
    <img src="https://img.shields.io/badge/Architecture-Event--Driven%20Microservices-6366F1?style=for-the-badge" />
    <img src="https://img.shields.io/badge/Pattern-Saga%20%2B%20Outbox%20%2B%20CQRS-8B5CF6?style=for-the-badge" />
    <img src="https://img.shields.io/badge/Tested-Chaos%20Engineering-EF4444?style=for-the-badge" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/Java_21-Spring_Boot_3-ED8B00?style=flat-square&logo=openjdk&logoColor=white" />
    <img src="https://img.shields.io/badge/Go_1.23-Gin-00ADD8?style=flat-square&logo=go&logoColor=white" />
    <img src="https://img.shields.io/badge/Python_3.12-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" />
    <img src="https://img.shields.io/badge/Next.js_15-TypeScript-000000?style=flat-square&logo=next.js&logoColor=white" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/Redpanda-Kafka_Compatible-E75480?style=flat-square&logo=apachekafka&logoColor=white" />
    <img src="https://img.shields.io/badge/PostgreSQL_16-9_Isolated_DBs-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
    <img src="https://img.shields.io/badge/Valkey-Redis_Compatible-DC382D?style=flat-square&logo=redis&logoColor=white" />
    <img src="https://img.shields.io/badge/pgvector-Vector_Search-336791?style=flat-square&logo=postgresql&logoColor=white" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/Kubernetes-Kind_Cluster-326CE5?style=flat-square&logo=kubernetes&logoColor=white" />
    <img src="https://img.shields.io/badge/Docker-24_Containers-2496ED?style=flat-square&logo=docker&logoColor=white" />
    <img src="https://img.shields.io/badge/OpenTelemetry-Distributed_Tracing-FF6F00?style=flat-square&logo=opentelemetry&logoColor=white" />
    <img src="https://img.shields.io/badge/Grafana-Prometheus-F46800?style=flat-square&logo=grafana&logoColor=white" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/k6-Load_Testing-7D64FF?style=flat-square&logo=k6&logoColor=white" />
    <img src="https://img.shields.io/badge/Chaos_Engineering-Self_Healing_15s-EF4444?style=flat-square" />
    <img src="https://img.shields.io/badge/Coverage->90%25_All_Services-22C55E?style=flat-square" />
    <img src="https://img.shields.io/badge/Langfuse-LLM_Observability-222222?style=flat-square" />
  </p>

  <br/>

  <a href="#architecture">Architecture</a> •
  <a href="#distributed-patterns">Patterns</a> •
  <a href="#microservices">Services</a> •
  <a href="#sre--performance">SRE & Performance</a> •
  <a href="#quick-start">Quick Start</a>

</div>

---

## 🎯 Why This Project Exists

Most distributed system tutorials show the **happy path**. Orchestrix was built to explore what happens when things go wrong.

The core engineering questions this project answers:

- **How do you guarantee distributed data consistency** across 12 polyglot services and 9 isolated databases — without distributed locks (2PC) or a shared database?
- **How do you recover from partial failures** mid-transaction without leaving the system in an inconsistent state?
- **What actually breaks under load?** Can you distinguish between software bottlenecks and hardware constraints?
- **How does a Kubernetes cluster behave** when critical pods die mid-flight under active user traffic?

Every architectural decision in Orchestrix exists to answer one of these questions with working, tested code.

---

## 🏗️ Architecture

<div align="center">
  <img src="./docs/ArchitectureDiagram.png" alt="Orchestrix System Architecture" width="900"/>
</div>

### The Request Lifecycle

```text
Client → API Gateway (JWT validation, RBAC, rate limiting)
              │
              ├─► Auth / User / BPO Services (Java)
              │
              ├─► Discovery / Engagement / Analytics (Go — high-throughput reads)
              │
              └─► Order Service → Redpanda → Saga Orchestrator
                                                  │
                                         ┌────────┼────────┐
                                         ▼        ▼        ▼
                                    Inventory  Payment   Notification
                                    Service    Service   (Kafka event)
                                         │        │
                                    (success)  (success / fail)
                                         │        │
                                         └────┬───┘
                                              ▼
                                     Saga: COMPLETED or
                                     Saga: COMPENSATING →
                                       ReleaseInventory +
                                       CancelOrder
```

### Zero-Trust Edge Security

The API Gateway acts as the sole security perimeter for all 12 services.

1. **Sanitize** — strips all incoming `X-User-Id` / `X-User-Role` headers before processing.
2. **Verify** — cryptographically validates the Bearer JWT signature.
3. **Propagate** — injects trusted `X-User-Id` and `X-User-Role` headers downstream.
4. **Result** — internal services never parse a JWT; they blindly trust gateway-injected headers.

---

## 🔀 Distributed System Patterns

### Orchestrated Saga — The Distributed Transaction Engine

The checkout flow spans Order, Inventory, and Payment services — three isolated databases. Orchestrix uses a **centralized Saga Orchestrator** (not choreography) to make the failure recovery deterministic and auditable.

**Why orchestration over choreography?**

| Concern | Choreography | Orchestration (chosen) |
|---------|-------------|------------------------|
| Failure visibility | Implicit — distributed logs | Explicit — central state machine |
| Compensation logic | Each service must know all others | Orchestrator owns all compensation |
| Debugging a stuck transaction | Multi-hop correlation | Single `saga_instances` table query |
| BPO override / manual replay | Very difficult | Query orchestrator, re-emit command |

**The Happy Path**

```text
OrderCreated (PENDING)
    └─► ReserveInventory ──► InventoryReserved
                                  └─► ProcessPayment ──► PaymentSucceeded
                                                              └─► COMPLETED
```

**The Failure Path (Compensation)**

```text
OrderCreated (PENDING)
    └─► ReserveInventory ──► InventoryReserved
                                  └─► ProcessPayment ──► PaymentFailed
                                                              └─► COMPENSATING
                                                                    └─► ReleaseInventory
                                                                    └─► CancelOrder
                                                                    └─► CANCELLED ✓
```

The `saga_instances` table holds the exact state of every transaction. If the Orchestrator crashes mid-saga, the `SagaTimeoutSweeper` detects stuck instances and triggers compensation — no manual intervention required.

---

### Outbox Pattern + Debezium CDC

Solving the dual-write problem: **how do you atomically write to a database AND publish a Kafka event?**

```text
┌─────────────────────────────────────┐
│  Single PostgreSQL Transaction      │
│  INSERT orders (status=PENDING)     │
│  INSERT outbox_events (payload)     │
│  COMMIT                             │
└────────────┬────────────────────────┘
             │
             ▼
    Debezium tails the WAL
             │
             ▼
    Publishes to Redpanda topic
```

If the service crashes after the DB commit but before Kafka publish — Debezium catches it on restart. **Zero event loss guaranteed.**

---

### Idempotency — Application-Level Exactly-Once

Kafka guarantees at-least-once delivery. Orchestrix implements application-level deduplication at every consumer.

- **Order intake** — frontend-generated UUID checked against Redis before processing.
- **Saga Orchestrator** — `inbox_events` table with PK constraint; duplicate Kafka delivery = silent ignore.
- **Payment Service** — `PaymentDedupStore` in Redis prevents double-charging.
- **AOP `@Idempotent` aspect** — declarative guard on critical service methods via `processed_commands` table.

---

### Concurrency Control

**Pessimistic Locking on Wallet**
```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
Optional<Wallet> findByUserId(UUID userId);
```
Verified under 8 concurrent threads: zero dirty reads, zero double-spend events.

**Redis Distributed Locking for BPO Ticket Allocation**
When multiple agents attempt to claim the same support ticket simultaneously, a Redis distributed lock ensures exactly one agent wins. Validated under concurrent WebSocket load.

---

### Backpressure & Resilience

- **Circuit Breakers** (Resilience4j) with HALF-OPEN state probing on payment service calls.
- **Dead Letter Queues** with exponential backoff — malformed messages are isolated, not retried infinitely.
- **Poison Pill Protection** — Kafka consumers wrap `objectMapper.readValue()` in explicit catch blocks; bad messages are dropped and logged, never blocking partition processing.
- **`@Transactional(readOnly = true)`** on all GET operations — 10-15% Hibernate performance improvement.

---

## 🧩 Microservices Landscape

| Service | Language | Port | Responsibility | Database |
|---------|----------|------|----------------|----------|
| **API Gateway** | Java | 8000 | Routing, JWT validation, RBAC, rate limiting | — |
| **Auth Service** | Java | 9001 | JWT issuance, BCrypt hashing, user enumeration protection | PostgreSQL |
| **User Service** | Java | 8083 | Profile CRUD, JIT provisioning, UUIDv7 PKs | PostgreSQL |
| **Order Service** | Java | 9003 | Cart (Redis), checkout initiation, Outbox events | PostgreSQL |
| **Inventory Service** | Java | 9005 | Stock reservation, concurrent locking, ledger | PostgreSQL |
| **Payment Service** | Java | 9006 | Wallet management, pessimistic locking, dedup | PostgreSQL |
| **Saga Orchestrator** | Java | 9004 | State machine, compensation engine, timeout sweeper | PostgreSQL |
| **BPO Service** | Java | 9007 | Ticket allocation, WebSocket chat, audit logging | PostgreSQL |
| **Discovery Service** | Go | 9011 | High-throughput product catalog and search | Valkey (Redis) |
| **Engagement Service** | Go | 9009 | Likes, comments, reviews — high read throughput | PostgreSQL |
| **Analytics Service** | Go | 9010 | Kafka event ingestion, Prometheus metrics | ClickHouse |
| **AI Service** | Python | 9008 | Hybrid RAG (BM25 + pgvector), guardrails, observability | pgvector |

**Supporting Infrastructure (24 total containers)**

| Container | Purpose |
|-----------|---------|
| Redpanda | Kafka-compatible event broker |
| Debezium | CDC — WAL tailing to Redpanda |
| Valkey | Redis-compatible cache + distributed locks |
| 9× PostgreSQL | One isolated DB per transactional service |
| ClickHouse | OLAP reporting for analytics |
| Prometheus | Metrics collection |
| Grafana | Dashboards + alerting |
| Zipkin | Distributed trace visualization |
| Langfuse | LLM token tracking + hallucination monitoring |

---

## 🛡️ SRE & Performance

### Load Testing — k6

Automated resilience suite simulating production traffic combinations across all endpoints.

**100 Concurrent Users (Maximum Local Capacity)**

| Metric | Result |
|--------|--------|
| Peak Throughput | **22.6 RPS** (1,659 requests / 50s) |
| P50 Latency | **343.89 ms** |
| P95 Latency | **2.07 s** |
| Success Rate | **97.70%** |
| Microservice crashes | **Zero** |

**Root Cause Analysis of 2.3% Failure Rate**

The failures were conclusively traced to **host OS socket exhaustion** (`wsarecv` TCP limits on the local machine) — not microservice failures. All 12 services remained healthy throughout. The P95 queueing represents network proxy backpressure, not application logic failure. This distinction is what the load test was designed to surface.

```bash
# Reproduce the load test
python testing/run_suite.py http://localhost:8000
```

---

### Chaos Engineering — Self-Healing Proof

**Experiment Design**

Manually terminate critical pods mid-flight under active user load to validate Kubernetes desired-state recovery.

**Pods Terminated**
- `api-gateway` — the single entry point for all traffic
- `postgres-user` — primary database for user identity data

**Result**

```text
T+0s   → Pods terminated. Health checks begin failing.
T+3s   → Kubernetes detects failures. Replacement pods scheduled.
T+8s   → New pods pass readiness probes. NGINX Ingress updates routing tables.
T+15s  → 100% transaction success rate restored.
         Zero manual intervention. Zero data loss.
```

**Time to Restore (TTR): 15 seconds**

---

### Code Coverage

| Service Ecosystem | Framework | Coverage |
|-------------------|-----------|----------|
| Java (8 services) | JUnit 5 + Testcontainers | >90% |
| Go (3 services) | `go test` + race detector | >90% |
| Python AI Service | pytest | >85% |

Testcontainers spins up real PostgreSQL and Redpanda Docker instances during testing — no in-memory H2 databases. The concurrency stress tests use `CountDownLatch` with 8 simultaneous threads to validate pessimistic locking under race conditions.

---

## 🤖 AI Service — Hybrid RAG

The AI Service provides context-aware customer support using a multi-stage retrieval pipeline.

```text
User Query
    │
    ├─► BM25 Sparse Retrieval (keyword matching)
    │
    ├─► pgvector Dense Retrieval (semantic similarity)
    │
    └─► Reciprocal Rank Fusion (RRF merge)
              │
              ▼
        Cross-Encoder Reranker
              │
              ▼
        Custom Guardrails (PromptGuard)
              │
              ▼
        LLM Generation
              │
              ▼
        Langfuse Tracing
        (tokens / latency / hallucination rate)
```

**Why hybrid over pure vector search?**

Pure dense retrieval misses exact keyword matches (product IDs, order numbers). Pure BM25 misses semantic intent. RRF fusion captures both signals with no parameter tuning required.

---

## 🚀 Quick Start

The entire 24-container ecosystem runs locally with a single command.

### Prerequisites

```bash
docker --version         # 24.0+
docker-compose --version # 2.20+
java --version           # 21+
go version               # 1.23+
python --version         # 3.12+
```

### Run Locally (Docker Compose)

```bash
# 1. Clone the repository
git clone https://github.com/Phoenixarjun/orchestrix.git
cd orchestrix

# 2. Start infrastructure (databases, cache, message broker)
docker-compose -f infra/docker-compose.dev.yaml up -d postgres-user postgres-order \
  postgres-inventory postgres-payment postgres-saga postgres-auth postgres-bpo \
  postgres-engagement postgres-ai redpanda valkey clickhouse

# 3. Start microservices
docker-compose -f infra/docker-compose.dev.yaml up -d api-gateway auth-service \
  user-service order-service inventory-service payment-service saga-orchestrator \
  bpo-service discovery-service engagement-service analytics-service ai-service

# 4. Start observability stack
docker-compose -f infra/docker-compose.dev.yaml up -d prometheus grafana zipkin otel-collector

# 5. Verify all services healthy
docker-compose -f infra/docker-compose.dev.yaml ps

# 6. Access the platform
open http://localhost:3000        # Customer Storefront & Dashboards
open http://localhost:3005        # Grafana (admin/admin)
open http://localhost:9411        # Zipkin distributed traces
```

### Kubernetes (Kind)

```bash
# Create local cluster using the config in the k8s folder
kind create cluster --config k8s/kind-config.yaml --name orchestrix

# Apply all manifests
kubectl apply -f k8s/manifests/

# Verify deployments
kubectl get pods

# Run chaos experiment
kubectl delete pod -l app=api-gateway
# Observe self-healing in kubectl get pods -w
```

---

## 📁 Repository Structure

```text
orchestrix/
├── backend/                  # All 12 Microservices
│   ├── api-gateway/          # Java Spring Cloud Gateway
│   ├── auth-service/         # Java JWT + BCrypt
│   ├── user-service/         # Java Profile management
│   ├── order-service/        # Java Cart & Checkout
│   ├── inventory-service/    # Java Stock reservation
│   ├── payment-service/      # Java Wallet & Pessimistic locking
│   ├── saga-orchestrator/    # Java Distributed transaction engine
│   ├── bpo-service/          # Java WebSocket chat
│   ├── discovery-service/    # Go Catalog & Valkey caching
│   ├── engagement-service/   # Go Social interactions
│   ├── analytics-service/    # Go ClickHouse & Prometheus
│   └── ai-service/           # Python Hybrid RAG
├── frontend/
│   └── orchestrix-web/       # Next.js 15 App (Storefront & Portals)
├── infra/                    # Infrastructure & Observability
│   ├── prometheus/
│   └── docker-compose.dev.yaml
├── k8s/                      # Kubernetes Configuration
│   ├── manifests/
│   └── kind-config.yaml
├── load-testing/             # SRE Load test reports and results
├── testing/                  # Automated SRE testing suite
│   ├── scripts/              # k6 test scripts
│   └── run_suite.py          # Python test runner
├── scripts/                  # Utility scripts
└── docs/                     # Documentation & Architecture Diagrams
```

---

## 🗺️ Engineering Decisions & Trade-offs

| Decision | Chosen | Rejected | Reasoning |
|----------|--------|----------|-----------|
| Transaction strategy | Saga Orchestration | 2PC / Shared DB | No distributed locks; deterministic compensation |
| Event delivery | Outbox + Debezium CDC | Direct Kafka publish | Atomic DB+event write; zero message loss |
| Exactly-once semantics | Application-level idempotency | Kafka transactions | Transparent failure reasoning; replay safety |
| Saga pattern | Orchestration | Choreography | Central state visibility; BPO override feasibility |
| Catalog database | Valkey (Redis) | Relational DB | In-memory speed for product catalog read-heavy workloads |
| Catalog service language | Go | Java | 10x lower memory footprint for read-heavy workloads |
| Workflow engine | Custom Orchestrator | Temporal / Camunda | Demonstrates Saga internals; interview-defensible depth |
| Rate limiting | Redis token bucket | In-memory | Works across multiple Gateway instances |

---

## 🔗 Author

**Naresh B A** — Backend & AI Systems Engineer

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Naresh_B_A-0A66C2?style=flat-square&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/naresh-b-a-1b5331243)
[![GitHub](https://img.shields.io/badge/GitHub-Phoenixarjun-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/Phoenixarjun)

---

<div align="center">
  <sub>Built to understand failure. Designed to recover from it.</sub>
</div>
```
