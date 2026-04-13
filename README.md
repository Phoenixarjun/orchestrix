<div align="center">
  <img src="./frontend/orchestrix-web/public/LogoDark.png" width="200" alt="Orchestrix Logo"/>
  <h1>Orchestrix</h1>
  <p><b>An event-driven microservices architecture designed to explore distributed system failure paths, data consistency, and high-load resilience.</b></p>
</div>

---

## 🎯 Project Motivation & Problem Statement

Orchestrix was built as a proving ground to tackle the hardest challenges in distributed systems: partial network failures, race conditions, and infrastructure bottlenecks. Instead of just building a "happy path" e-commerce application, this project intentionally focuses on **what happens when things go wrong**. 

It explores how to guarantee distributed data consistency across 12 polyglot microservices and 9 isolated databases without relying on distributed locks (2PC), utilizing Orchestrated Sagas, Debezium CDC, and Redpanda (Kafka). Furthermore, it addresses high-concurrency race conditions—such as BPO ticket allocation—using WebSocket-driven live chat and Redis distributed locking. The entire architecture is heavily instrumented and subjected to load testing and Chaos Engineering to observe how the system degrades, orchestrates rollbacks, and self-heals under maximum stress.

---

## 💻 Tech Stack

### Frontend
![Next.js](https://img.shields.io/badge/Next.js-15-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6) ![Shadcn UI](https://img.shields.io/badge/Shadcn%20UI-0.7.0-black) ![Tailwind](https://img.shields.io/badge/Tailwind-3.4-38BDF8)

### Backend
![Java 21](https://img.shields.io/badge/Java-21-Spring%20Boot-b07219) ![Go 1.23](https://img.shields.io/badge/Go-1.23-00ADD8) ![Python](https://img.shields.io/badge/Python-3.12-FastAPI-143545)

### Data & Messaging
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791) ![Redis](https://img.shields.io/badge/Redis%2F%20Valkey-8.0-DC382D) ![Redpanda](https://img.shields.io/badge/Redpanda-Kafka-282C34) ![Vector DB](https://img.shields.io/badge/Vector%20DB-pgvector-6DB33F)

### DevOps, Testing & SRE
![Docker](https://img.shields.io/badge/Docker-2496ED) ![Kubernetes](https://img.shields.io/badge/Kind-326CE8) ![k6](https://img.shields.io/badge/k6-7D64FF) ![OpenTelemetry](https://img.shields.io/badge/OpenTelemetry-FF6F00) ![Grafana](https://img.shields.io/badge/Grafana-F46800) ![Langfuse](https://img.shields.io/badge/Langfuse-Actively%20Observed-222222)

---

## 🏗️ System Architecture & Distributed Patterns

![Architecture Diagram](./docs/ArchitectureDiagram.png)

* **Event-Driven CQRS & Outbox Pattern**: Debezium CDC captures database changes and streams them to Redpanda, guaranteeing "At-Least-Once" delivery of events without relying on distributed two-phase commits (2PC).
* **Distributed Transactions (The Saga Story)**: Uses an Orchestrated Saga to guarantee all-or-nothing order fulfillment. *Example: If a user places an order, the Order Service creates it in `PENDING` state. The Inventory Service reserves the stock. If the Payment Service subsequently fails (e.g., Insufficient Funds), the Saga Orchestrator catches the failure event and instantly publishes compensating commands (`ReleaseInventory`, `CancelOrder`). The system achieves eventual consistency, the user is notified, and inventory is unlocked safely.*
* **Resilience**: Dead Letter Queues (DLQ) with exponential backoff handle transient failures and isolate "poison messages" without blocking the event stream.
* **Real-Time BPO**: WebSockets power live chat. Redis-backed distributed locking prevents ticket allocation race conditions in high-concurrency support queues.
* **AI Integration**: Hybrid RAG (BM25 + Vector Search) provides context-aware customer support, protected by custom guardrails and monitored via Langfuse to track LLM hallucinations and token usage.

---

## 🧩 Microservices Landscape (24 Total Containers)

| Service | Tech | Responsibility |
|---------|------|-------------|
| **API Gateway** | Java | Single entry point, routing, rate limiting, and CORS management |
| **Auth** | Java | JWT issuance, validation, and RBAC session management |
| **User** | Java | Profile CRUD and address management |
| **Order** | Java | Order intake and checkout lifecycle initiation |
| **Inventory** | Java | Stock reservation and concurrent inventory locking |
| **Payment** | Java | Payment processing simulation and wallet fund verification |
| **Saga Orchestrator** | Java | Central choreography engine for distributed rollbacks |
| **Discovery** | Go | High-throughput product catalog and search with Valkey caching |
| **Engagement** | Go | Fast-read comments, likes, and social interactions |
| **Analytics** | Go | ClickHouse OLAP reporting and Kafka event ingestion |
| **BPO** | Java | Ticket allocation and WebSocket-based live agent chat |
| **AI Service** | Python | FastAPI Hybrid RAG, pgvector embeddings, and LLM orchestration |

---

## 🛡️ Site Reliability Engineering (SRE) & Performance Metrics

### Automated Testing Suite
All services maintain **>90% code coverage** via JUnit (Java), `go test` (Go), and pytest (Python). The CI pipeline enforces this coverage.

### Load Profiling & Hardware Limits (k6)
The architecture was subjected to a rigorous automated resilience suite mimicking production traffic combinations to observe failure behaviors under load.
* **100 Concurrent Users (Maximum Local Capacity Test):**
  * **Peak Throughput:** 22.6 RPS (1,659 requests processed in 50s)
  * **P50 Latency:** 343.89 ms
  * **P95 Latency:** 2.07 s (Queueing constraint)
  * **Success Rate:** 97.70%
* **Architectural Insight:** The 2.3% failure rate and P95 queueing were conclusively traced to host OS socket exhaustion (`wsarecv` TCP limits on the local machine). **Zero microservices crashed.** The internal pods maintained a healthy 343ms median latency under maximum stress, proving the software architecture is highly resilient and bottlenecks strictly at the local hardware proxy level.

### Chaos Engineering & Self-Healing
We executed a live-fire Chaos Engineering experiment to prove Kubernetes' "desired state" recovery mechanisms.
* **The Incident:** Manually terminated the `api-gateway` and core `postgres-user` pods mid-flight under active user load.
* **The Recovery:** Kubernetes detected the health-check failures and spun up replacement pods. The NGINX Ingress controller dynamically updated its routing tables to the new Pod IPs.
* **Time to Restore (TTR):** **~15 seconds** to return to a 100% transaction success rate with **zero manual intervention.**

---

## 🚀 Quick Start (Run Locally)

The entire 24-container architecture can be spun up locally for development using Docker Compose.

```bash
# 1. Clone the repository
git clone https://github.com/Phoenixarjun/orchestrix.git
cd orchestrix

# 2. Start the infrastructure (Databases, Redis, Redpanda)
docker-compose up -d postgres-user postgres-order redpanda valkey-cache ...

# 3. Start the microservices
docker-compose up -d api-gateway user-service order-service ...

# 4. Verify all services are healthy
docker-compose ps

# 5. Access the application
# Frontend: http://localhost:3000
# API Gateway: http://localhost:8000
# Grafana: http://localhost:3005 (admin/admin)
# Zipkin: http://localhost:9411
```

### Key Management Commands

```bash
# View logs for a specific service
docker-compose logs -f api-gateway

# Run load tests with k6
python testing/run_suite.py http://api-gateway:8000

# Scale a service for load testing
docker-compose up -d --scale order-service=3

# Tear down everything
docker-compose down -v
```
