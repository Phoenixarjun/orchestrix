<div align="center">
  <img src="./frontend/orchestrix-web/public/LogoDark.png" width="180" alt="Orchestrix Logo"/>

  <h1>Orchestrix</h1>

  <p><b>A distributed commerce and customer-support platform built to explore checkout failures, event delivery, and AI-assisted support across 12 backend services.</b></p>

  <p>
    <img src="https://img.shields.io/badge/Architecture-Event--Driven%20Microservices-6366F1?style=for-the-badge" />
    <img src="https://img.shields.io/badge/Pattern-Saga%20%2B%20Outbox-8B5CF6?style=for-the-badge" />
    <img src="https://img.shields.io/badge/Tested-Chaos%20Engineering-EF4444?style=for-the-badge" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/Java_21-Spring_Boot_4-ED8B00?style=flat-square&logo=openjdk&logoColor=white" />
    <img src="https://img.shields.io/badge/Go_1.25-Gin-00ADD8?style=flat-square&logo=go&logoColor=white" />
    <img src="https://img.shields.io/badge/Python_3.12-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" />
    <img src="https://img.shields.io/badge/Next.js_16-TypeScript-000000?style=flat-square&logo=next.js&logoColor=white" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/Redpanda-Kafka_Compatible-E75480?style=flat-square&logo=apachekafka&logoColor=white" />
    <img src="https://img.shields.io/badge/PostgreSQL_16-9_Isolated_DBs-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
    <img src="https://img.shields.io/badge/Valkey-Redis_Compatible-DC382D?style=flat-square&logo=redis&logoColor=white" />
    <img src="https://img.shields.io/badge/pgvector-Vector_Search-336791?style=flat-square&logo=postgresql&logoColor=white" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/Kubernetes-Kind_Cluster-326CE5?style=flat-square&logo=kubernetes&logoColor=white" />
    <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white" />
    <img src="https://img.shields.io/badge/OpenTelemetry-Distributed_Tracing-FF6F00?style=flat-square&logo=opentelemetry&logoColor=white" />
    <img src="https://img.shields.io/badge/Grafana-Prometheus-F46800?style=flat-square&logo=grafana&logoColor=white" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/k6-Load_Testing-7D64FF?style=flat-square&logo=k6&logoColor=white" />
    <img src="https://img.shields.io/badge/Chaos_Engineering-Pod_Restart_Drill-EF4444?style=flat-square" />
    <img src="https://img.shields.io/badge/Tests-Multi--language_CI-22C55E?style=flat-square" />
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

A checkout spans services that own different pieces of state. Stock can be reserved before payment fails, and a broker retry can deliver the same command twice. Orchestrix makes those cases inspectable in a commerce application with a storefront and support dashboards.

- **Checkout and recovery.** Follow an order from cart to stock reservation and wallet debit, including the compensation path when payment fails. [Checkout implementation](backend/order-service/src/main/java/com/orchestrix/order_service/service/impl/OrderServiceImpl.java), [saga state tests](backend/saga-orchestrator/src/test/java/com/orchestrix/saga_orchestrator/service/impl/SagaOrchestratorServiceImplTest.java)
- **Customer support.** Follow a support ticket from queue assignment to live chat, or trace an AI response through catalog retrieval and agent routing. [Support service](backend/bpo-service), [AI service](backend/ai-service)
- **Operational evidence.** Inspect the k6 output from a local catalog stress run and a Kind pod-restart experiment. [Stress run](LoadTesting/02-stress-test-100vu.md), [recovery experiment](LoadTesting/03-chaos-engineering-recovery.md)

---

<a name="architecture"></a>

## 🏗️ Architecture

<div align="center">
  <img src="./docs/ArchitectureDiagram.png" alt="Orchestrix System Architecture" width="900"/>
</div>

*Original design diagram. In the current implementation, Discovery stores products in MongoDB, scheduled workers relay outbox rows, Payment uses an internal wallet, and Analytics consumes events into ClickHouse. The CDN, external payment and notification integrations, the separate governance service, and database replicas are design elements in the diagram.*

### The Request Lifecycle

The Next.js storefront and dashboards call the Spring Cloud Gateway. For protected routes the gateway removes caller-supplied identity headers, validates JWTs, and forwards identity and role claims. Selected routes enforce role checks. Downstream services that consume those headers depend on an internal network trust boundary. The development Compose file publishes service ports for local access. [Gateway filter](backend/api-gateway/src/main/java/com/orchestrix/api_gateway/filter/JwtAuthenticationFilter.java), [routes](backend/api-gateway/src/main/java/com/orchestrix/api_gateway/config/GatewayConfig.java), [Compose](infra/docker-compose.dev.yml)

<details>
<summary>Original request lifecycle sketch</summary>

This sketch includes planned gateway rate limiting and a separate notification service.

```text
Client → API Gateway (JWT validation, RBAC, rate limiting)
              │
              ├─► Auth / User / BPO Services (Java)
              │
              ├─► Discovery / Engagement / Analytics (Go, high-throughput reads)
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

</details>

<a name="microservices"></a>

### 🧩 Microservices

Eight Java services use Spring Boot 4 with a Java 21 target, three Go services use Go 1.25 and Gin, and the AI service uses Python 3.12 and FastAPI. The [web app](frontend/orchestrix-web) uses Next.js 16 and TypeScript. Ports below are the local Compose host ports.

| Service | Port | Responsibility | Storage |
| --- | ---: | --- | --- |
| [API Gateway](backend/api-gateway) | 8000 | HTTP and WebSocket routing, JWT validation, route-level RBAC | None |
| [Auth](backend/auth-service) | 9001 | Registration, sign-in, JWT issuance | PostgreSQL |
| [User](backend/user-service) | 8083 | Profiles and shipping addresses | PostgreSQL |
| [Discovery](backend/discovery-service) | 9011 | Product catalog, search, and cache-aside reads | MongoDB, Valkey |
| [Order](backend/order-service) | 9003 | Cart, checkout, local product projection, order history | PostgreSQL, Valkey |
| [Saga Orchestrator](backend/saga-orchestrator) | 9004 | Checkout state, compensation, timeout handling | PostgreSQL |
| [Inventory](backend/inventory-service) | 9005 | Stock reservation and release | PostgreSQL, Valkey |
| [Payment](backend/payment-service) | 9006 | Internal wallet debits and ledger | PostgreSQL |
| [BPO](backend/bpo-service) | 9007 | Support tickets, agent presence, and live chat | PostgreSQL, Valkey |
| [Engagement](backend/engagement-service) | 9009 | Product likes, comments, and reviews | PostgreSQL, Valkey |
| [Analytics](backend/analytics-service) | 9010 | Kafka event ingestion and storage in ClickHouse | ClickHouse |
| [AI](backend/ai-service) | 9008 | Streaming support chat, retrieval, and support tools | PostgreSQL with pgvector, Valkey |

Redpanda provides Kafka-compatible messaging. The local stack defines nine PostgreSQL instances, four Valkey instances, ClickHouse, and the observability tooling. [Compose topology](infra/docker-compose.dev.yml)

---

<a name="distributed-patterns"></a>

## 🔀 Distributed System Patterns

### Orchestrated checkout

Order commits a new order and its outbox row in one PostgreSQL transaction. The orchestrator persists checkout progress in `saga_instances`, issues inventory and payment commands, and sends a result to the Order service. If payment fails after reservation, it queues an inventory rollback and a failed checkout result. A scheduled sweeper handles stale inventory or payment waits. Compensation can fail and has an explicit failure state. [Order transaction](backend/order-service/src/main/java/com/orchestrix/order_service/service/impl/OrderServiceImpl.java), [saga transitions](backend/saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/service/impl/SagaOrchestratorServiceImpl.java), [timeout sweeper](backend/saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/service/SagaTimeoutSweeper.java)

Central orchestration puts decisions and recovery state in one place. Each service still commits independently, so order status can lag behind inventory or payment and the orchestrator is required for checkout to advance.

<details>
<summary>Original checkout and compensation sketches</summary>

These sketches use conceptual state names. See the saga transitions above for the persisted states and emitted results.

```text
OrderCreated (PENDING)
    └─► ReserveInventory ──► InventoryReserved
                                  └─► ProcessPayment ──► PaymentSucceeded
                                                              └─► COMPLETED
```

```text
OrderCreated (PENDING)
    └─► ReserveInventory ──► InventoryReserved
                                  └─► ProcessPayment ──► PaymentFailed
                                                              └─► COMPENSATING
                                                                    └─► ReleaseInventory
                                                                    └─► CancelOrder
                                                                    └─► CANCELLED ✓
```

</details>

### Delivery, retries, and concurrency

| Mechanism | What it buys and what it costs |
| --- | --- |
| **Transactional outbox** | Scheduled relays poll PostgreSQL, publish to Redpanda, and mark rows processed after broker acknowledgment. The order relay quarantines rows after bounded retries. A failure between broker acknowledgment and the database commit can cause redelivery. [Order relay](backend/order-service/src/main/java/com/orchestrix/order_service/infrastructure/messaging/OutboxRelayWorker.java) |
| **Scoped idempotency** | Checkout looks up an existing order by its request idempotency key. Selected command handlers use a database-backed `@Idempotent` aspect. Saga listeners configure retry topics and dead-letter handling. These controls apply at their respective boundaries. [Payment command deduplication](backend/payment-service/src/main/java/com/orchestrix/payment_service/infrastructure/idempotency/IdempotencyAspect.java), [saga listeners](backend/saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/infrastructure/messaging) |
| **Database locking** | Payment uses a pessimistic wallet row lock to serialize debits for the same wallet. BPO uses PostgreSQL `FOR UPDATE SKIP LOCKED` when selecting an available ticket. Work against the same wallet can wait for the lock, while a ticket claim can skip rows already being handled. [Wallet repository](backend/payment-service/src/main/java/com/orchestrix/payment_service/domain/repository/WalletRepository.java), [ticket repository](backend/bpo-service/src/main/java/com/orchestrix/bpo_service/domain/repository/SupportTicketRepository.java) |
| **Catalog read model** | Discovery owns the MongoDB catalog and uses Valkey as a read cache. Order consumes product events into a local projection so checkout can read product references locally, with a window for stale data while events catch up. [Discovery handlers](backend/discovery-service/internal/handlers), [product event consumer](backend/order-service/src/main/java/com/orchestrix/order_service/infrastructure/messaging/ProductEventConsumer.java) |

<details>
<summary>Original outbox sketch with proposed Debezium CDC</summary>

The current Compose and Kind deployments use application polling workers for outbox delivery.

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

</details>

---

## 🤖 AI Service (Hybrid RAG)

A LangGraph supervisor routes support requests to catalog retrieval, support tools, or a direct response. The chat API has a Server-Sent Events endpoint, applies prompt guardrails before graph execution, and uses exact and semantic caching for catalog responses. [Agent graph](backend/ai-service/app/agents/graph.py), [chat endpoints](backend/ai-service/app/api/chat.py)

For catalog questions, the retriever combines pgvector cosine search with BM25 over a bounded candidate pool. Reciprocal rank fusion merges the rankings, maximal marginal relevance diversifies candidates, and an NVIDIA reranker selects context. The retriever falls back to the leading candidates if reranking fails. Keyword and semantic matching address different query types, while the bounded lexical pool can miss matches in larger catalogs. [Retriever](backend/ai-service/app/tools/retriever.py), [HNSW index setup](backend/ai-service/init_db.py)

The service records interaction telemetry and attaches Langfuse callbacks when configured. Retrieval quality and hallucination rates would require a labeled evaluation set and published results. [Chat telemetry](backend/ai-service/app/api/chat.py), [retriever tests](backend/ai-service/tests/test_tools/test_retriever.py)

<details>
<summary>Original AI pipeline sketch</summary>

The implementation applies guardrails before agent routing. The sketch's hallucination-rate label describes an evaluation goal.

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

</details>

---

<a name="sre--performance"></a>

## 🛡️ SRE & Performance

**Observability.** Prometheus is configured to scrape Java Actuator and Go/Python metrics endpoints, and Grafana is included for visualization. The OpenTelemetry Collector accepts OTLP traces and exports to Zipkin. [Scrape configuration](infra/prometheus/prometheus.yml), [trace pipeline](infra/otel-collector-config.yaml)

**Recorded experiments.** These are historical local Kind runs against `GET /api/products` through ingress.

| Experiment | Recorded result |
| --- | --- |
| [15-VU baseline](LoadTesting/01-baseline-test-15vu.md) | 157 requests, 1.91% HTTP failures, p95 **973.7 ms** |
| [Ramp to 100 virtual users](LoadTesting/02-stress-test-100vu.md) | 1,659 requests, **22.66 requests/s** over the run, 2.29% HTTP failures, p50 **343.89 ms**, p95 **2.07 s** |
| [Gateway and user database pod restarts](LoadTesting/03-chaos-engineering-recovery.md) | At 10 VUs, 49 of 444 requests failed during the full run. The report estimates **12 to 15 seconds** to restore successful catalog responses. |

The stress output shows TCP resets on the Windows host. It provides a symptom, with network saturation left as a hypothesis. The recovery result measures catalog availability and leaves database durability and in-flight checkout recovery unmeasured. This repository documents a development and experimentation environment. Production capacity, recovery objectives, and aggregate test coverage have no published measurements here.

<details>
<summary>Original recovery timeline sketch</summary>

The timings in this sketch are illustrative. The recorded experiment reports catalog request recovery. It leaves data durability unmeasured.

```text
T+0s   → Pods terminated. Health checks begin failing.
T+3s   → Kubernetes detects failures. Replacement pods scheduled.
T+8s   → New pods pass readiness probes. NGINX Ingress updates routing tables.
T+15s  → 100% transaction success rate restored.
         Zero manual intervention. Zero data loss.
```

</details>

The checked-in [catalog probe](load-test.js) currently runs a 10-VU profile through Kind ingress. For a Compose-based catalog load test with k6 installed, run the separate spike scenario below once the catalog is reachable. It writes a result JSON under `testing/scripts/`.

```bash
k6 run -e BASE_URL=http://localhost:8000/api testing/scripts/spike-test.js
```

---

<a name="quick-start"></a>

## 🚀 Quick Start

### Docker Compose

You need Docker with Compose v2, a MongoDB instance reachable from Docker, and provider configuration for the AI path. MongoDB and Langfuse are external to the Compose stack. Use a development catalog database and provider keys you control.

```bash
git clone https://github.com/Phoenixarjun/orchestrix.git
cd orchestrix
cp infra/.env.example infra/.env.local
```

In `infra/.env.local`, set `MONGODB_URI` and `DB_NAME` for Discovery. Set the `GROQ_API_KEY`, `OPENROUTER_API_KEY`, and `NVIDIA_API_KEY` entries for AI provider calls, and supply your Langfuse settings for trace export. Use the container addresses below for services running inside Compose.

```dotenv
GATEWAY_URL=http://api-gateway:8000
DISCOVERY_API_URL=http://discovery-service:9011/api/products
ZIPKIN_TRACE_URL=http://zipkin:9411/api/v2/spans
OTEL_COLLECTOR_URL=http://otel-collector:4318
```

```bash
docker compose --env-file infra/.env.local -f infra/docker-compose.dev.yml config --quiet
docker compose --env-file infra/.env.local -f infra/docker-compose.dev.yml up -d --build
docker compose --env-file infra/.env.local -f infra/docker-compose.dev.yml ps
curl -fsS http://localhost:8000/actuator/health
curl -fsS http://localhost:8000/api/products
```

Open the [storefront](http://localhost:3000), [Grafana](http://localhost:3005), or [Zipkin](http://localhost:9411). Check the [Prometheus targets page](http://localhost:9090/targets) to see which services are being scraped and inspect errors for targets that are down. Use the catalog request to check the Discovery route in addition to gateway health. Populated catalog and AI retrieval results depend on catalog records and embeddings. [Catalog seeder](backend/seeder), [AI catalog ingestion](backend/ai-service/scripts/ingest_catalog.py)

### Kubernetes (Kind)

The [Kind configuration](k8s/kind-config.yaml) maps host ports 80 and 443 and the [manifests](k8s/manifests) define workloads, PVCs, probes, and ingress rules. A local deployment needs an ingress controller for the `nginx` class, images available to Kind, and configured AI and MongoDB secrets before the workloads start. Create the cluster with `kind create cluster --config k8s/kind-config.yaml --name orchestrix`. Use [the secrets template](k8s/manifests/00-secrets.example.yaml) and see the [Kind and SRE notes](docs/Phase-12-Kubernetes-and-SRE.md) for the deployment layout and prior experiments.

### Test suites

Run these from the indicated directories. For the Python test environment, use the settings shown in its CI workflow. Java integration tests that use Testcontainers need Docker.

| Suite | Local command | Evidence |
| --- | --- | --- |
| Java / JUnit 5 | `./mvnw test` inside a Java service (`./mvnw.cmd test` on Windows) | PostgreSQL-backed tests cover checkout transaction rollback, saga timeout handling, and concurrent wallet debits. [Java CI](.github/workflows/java-microservices.yml), [transaction test](backend/order-service/src/test/java/com/orchestrix/order_service/OrderServiceTransactionIntegrationTest.java), [wallet concurrency test](backend/payment-service/src/test/java/com/orchestrix/payment_service/PaymentServicePessimisticLockIntegrationTest.java) |
| Go | `go vet ./...` and `go test -v ./...` inside a Go service | Tests are organized by service and package. [Go CI](.github/workflows/go-backend.yml) |
| Python / pytest | `uv sync`, then `uv run pytest` in `backend/ai-service` | Tests cover retrieval, caching, chat endpoints, and streaming. [Python CI](.github/workflows/python-ai.yml), [AI tests](backend/ai-service/tests) |
| Next.js / Jest | `pnpm install --frozen-lockfile`, then `pnpm test` in `frontend/orchestrix-web` | Tests cover storefront and dashboard components and flows. [Frontend CI](.github/workflows/nextjs-frontend.yml) |

---

## 📁 Repository Guide

| Path | Start here |
| --- | --- |
| [`backend/`](backend) and [`frontend/orchestrix-web/`](frontend/orchestrix-web) | Service entry points, schemas, tests, storefront, and dashboards |
| [`infra/`](infra) and [`k8s/`](k8s) | Local Compose and Kind deployment definitions |
| [`docs/`](docs) | Design and implementation notes, including the [architecture blueprint](docs/PROJECT_ARCHITECTURE_KNOWLEDGE.md), [checkout saga](docs/phase-6-saga-orchestration.md), and [observability notes](docs/Phase11-Polyglot-Distributed-Tracing-Observability.md) |
| [`testing/`](testing) and [`LoadTesting/`](LoadTesting) | k6 scenarios, test runner, and recorded experiments |

---

## 🔗 Author

**Naresh B A**

Backend & AI Systems Engineer

[Portfolio](https://nareshba.dev) · [LinkedIn](https://www.linkedin.com/in/naresh-b-a-1b5331243)

[![GitHub](https://img.shields.io/badge/GitHub-Phoenixarjun-181717?style=flat-square&logo=github&logoColor=white)](https://github.com/Phoenixarjun)

[MIT License](LICENSE)
