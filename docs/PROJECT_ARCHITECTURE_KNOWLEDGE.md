# Orchestrix System Architecture & Engineering Blueprint

> **Document Type:** Technical Architecture Guide & Engineering Knowledge Base  
> **Target Audience:** Engineering Blog Authors, Technical Interviewers, and Software Architects  
> **Repository:** `orchestrix`  
> **System Classification:** Polyglot Event-Driven Microservices, Distributed Transactions (Saga), and Multi-Agent AI Platform  

---

## 1. Executive Architectural Summary

**Orchestrix** is a production-grade distributed e-commerce and real-time customer support platform designed to address the foundational challenges of modern distributed systems: **data consistency across decentralized databases**, **partial failure recovery**, **zero-trust perimeter security**, and **high-concurrency race condition prevention**—all without relying on distributed two-phase commits (2PC) or shared databases.

The platform is architected as an **event-driven polyglot ecosystem** comprising **12 microservices** implemented across three distinct language runtimes (Java 21, Go 1.25, and Python 3.12), each chosen based on specific workload profiles and latency characteristics:

- **Transactional Core (Java 21 / Spring Boot 3):** Powers 8 critical transactional services (`api-gateway`, `auth-service`, `user-service`, `order-service`, `inventory-service`, `payment-service`, `saga-orchestrator`, `bpo-service`) leveraging ACID PostgreSQL transactions, JPA row-level locking, and Spring Cloud Gateway reactive filters.
- **High-Throughput Read & Analytics Tier (Go 1.25 / Gin):** Powers 3 read-heavy and data streaming services (`discovery-service`, `engagement-service`, `analytics-service`) to achieve sub-millisecond latencies, minimal memory footprints, and high concurrent ingestion into ClickHouse.
- **Intelligent Specialist Layer (Python 3.12 / FastAPI):** Powers the `ai-service` using LangGraph multi-agent supervisors, DSPy programmatic routing, PostgreSQL `pgvector` dense vector retrieval, and NVIDIA Nemotron cross-encoder reranking.
- **Client Tier (Next.js 16 / React 19):** Full-stack modern web storefront and operations portals utilizing Server Components, Zustand state management, and real-time STOMP WebSockets.

---

## 2. High-Level Architecture & Topological Map

The following architecture diagram represents the verified components, boundaries, and communication paths across the platform:

```mermaid
flowchart TD
    Client["Client Tier\n(Next.js 16 App Router / React 19 Storefront & Portals)"]

    subgraph EdgeLayer["Edge Security & Routing Perimeter"]
        Gateway["API Gateway (:8000)\n(Spring Cloud Gateway / Reactive Netty)\n- Cryptographic JWT Verification\n- Header Sanitization & Downstream Injection\n- Centralized Routing & Redis Rate Limiting"]
    end

    Client -->|HTTP / REST & WebSocket STOMP| Gateway

    subgraph JavaCore["Transactional Microservices Tier (Java 21 / Spring Boot 3)"]
        AuthSvc["Auth Service (:9001)\n(BCrypt / JJWT / RBAC)"]
        UserSvc["User Service (:8083)\n(UUIDv7 / Profile CRUD)"]
        OrderSvc["Order Service (:9003)\n(Redis Cart / Outbox Events)"]
        InvSvc["Inventory Service (:9005)\n(Optimistic Locking / Stock Reservation)"]
        PaySvc["Payment Service (:9006)\n(Pessimistic Locking / Wallet Ledger)"]
        SagaOrch["Saga Orchestrator (:9004)\n(12-State Machine / Sweeper Engine)"]
        BpoSvc["BPO Support Service (:9007)\n(STOMP WebSockets / Least-Busy Routing)"]
    end

    subgraph GoTier["High-Throughput Read Tier (Go 1.25 / Gin)"]
        DiscSvc["Discovery Service (:9011)\n(Product Catalog / Valkey Cache-Aside)"]
        EngSvc["Engagement Service (:9009)\n(Likes / Comments / Write-Behind Worker)"]
        AnalyticsSvc["Analytics Service (:9010)\n(Event Consumer / Columnar Storage)"]
    end

    subgraph PythonTier["Applied AI Tier (Python 3.12 / FastAPI)"]
        AISvc["AI Service (:9008)\n(LangGraph Supervisor / DSPy / pgvector / Nemotron)"]
    end

    subgraph EventStreaming["Event-Driven Streaming Fabric"]
        Redpanda[("Redpanda Message Broker (:9092)\n(Kafka API Compatible)\nTopics: order-events, inventory-commands,\npayment-commands, saga-results, product-events")]
    end

    subgraph PersistenceTier["Decentralized Persistence Tier (9 Isolated DBs + Caches)"]
        DB_Auth[("PostgreSQL\nAuth DB")]
        DB_User[("PostgreSQL\nUser DB")]
        DB_Order[("PostgreSQL\nOrder DB")]
        DB_Inv[("PostgreSQL\nInventory DB")]
        DB_Pay[("PostgreSQL\nPayment DB")]
        DB_Saga[("PostgreSQL\nSaga DB")]
        DB_BPO[("PostgreSQL\nBPO DB")]
        DB_Eng[("PostgreSQL\nEngagement DB")]
        DB_AI[("PostgreSQL + pgvector\nAI DB")]
        DB_Mongo[("MongoDB Atlas\nCatalog DB")]
        DB_ClickHouse[("ClickHouse OLAP\nAnalytics DB")]
        Cache_Valkey[("Valkey / Redis Instances\n(Cart, Catalog, Presence, Locks)")]
    end

    %% Gateway downstreams
    Gateway --> AuthSvc
    Gateway --> UserSvc
    Gateway --> OrderSvc
    Gateway --> InvSvc
    Gateway --> PaySvc
    Gateway --> BpoSvc
    Gateway --> DiscSvc
    Gateway --> EngSvc
    Gateway --> AISvc

    %% Service to Event Bus
    OrderSvc -->|Outbox Relay| Redpanda
    SagaOrch -->|Outbox Relay| Redpanda
    InvSvc -->|Outbox Relay| Redpanda
    PaySvc -->|Outbox Relay| Redpanda
    BpoSvc -->|Outbox Relay| Redpanda
    DiscSvc -->|Kafka Producer| Redpanda
    Redpanda --> SagaOrch
    Redpanda --> InvSvc
    Redpanda --> PaySvc
    Redpanda --> OrderSvc
    Redpanda --> AnalyticsSvc

    %% Service to Persistence
    AuthSvc --> DB_Auth
    UserSvc --> DB_User
    OrderSvc --> DB_Order
    OrderSvc --> Cache_Valkey
    InvSvc --> DB_Inv
    PaySvc --> DB_Pay
    SagaOrch --> DB_Saga
    BpoSvc --> DB_BPO
    BpoSvc --> Cache_Valkey
    DiscSvc --> DB_Mongo
    DiscSvc --> Cache_Valkey
    EngSvc --> DB_Eng
    EngSvc --> Cache_Valkey
    AISvc --> DB_AI
    AnalyticsSvc --> DB_ClickHouse
```

---

## 3. Polyglot Microservices Landscape

Each service in Orchestrix is strictly decoupled, owns its persistence store exclusively, and communicates externally only via REST APIs through the Gateway or asynchronously over Redpanda/Kafka events.

| Microservice | Language & Runtime | Port | Primary Responsibility | Backing Persistence & Cache |
|---|---|---|---|---|
| **api-gateway** | Java 21 / Spring Cloud Gateway | 8000 | Ingress security perimeter, JWT validation, header sanitization, rate limiting, and reverse proxy routing. | Valkey (Redis Token Bucket) |
| **auth-service** | Java 21 / Spring Boot 3 | 9001 | User authentication, BCrypt password hashing, JJWT token issuance, user status management, and RBAC admin controls. | PostgreSQL (`auth_db`), Flyway Migrations |
| **user-service** | Java 21 / Spring Boot 3 | 8083 | User profiles, multiple shipping addresses, UUIDv7 primary keys, and 500-chunk batch query optimization. | PostgreSQL (`user_db`) |
| **order-service** | Java 21 / Spring Boot 3 | 9003 | Ephemeral cart management (Redis Hashes), checkout initiation, local catalog caching, and atomic outbox commits. | PostgreSQL (`order_db`), Valkey (`valkey-cart`) |
| **inventory-service** | Java 21 / Spring Boot 3 | 9005 | Stock reservation, stock replenishment, versioned optimistic locking, Spring Retry, and compensation listeners. | PostgreSQL (`inventory_db`) |
| **payment-service** | Java 21 / Spring Boot 3 | 9006 | Customer wallet balance tracking, pessimistic write locking (`PESSIMISTIC_WRITE`), immutable debit/credit transaction ledger. | PostgreSQL (`payment_db`) |
| **saga-orchestrator** | Java 21 / Spring Boot 3 | 9004 | Central distributed transaction state machine (12 states), forward step execution, backward rollback dispatch, and timeout recovery. | PostgreSQL (`saga_db`) |
| **bpo-service** | Java 21 / Spring Boot 3 | 9007 | Support ticketing, agent presence tracking, least-busy workload routing, PostgreSQL row locking (`FOR UPDATE SKIP LOCKED`), and live STOMP chat. | PostgreSQL (`bpo_db`), Valkey (`bpo:online_agents`) |
| **discovery-service** | Go 1.25 / Gin | 9011 | High-throughput product catalog queries, multi-facet filtering, Valkey cache-aside with 200ms timeout guards, and Kafka catalog event publishing. | MongoDB (`orchestrix_catalog`), Valkey (`valkey-product`) |
| **engagement-service** | Go 1.25 / Gin | 9009 | Social interactions (likes, favorites, shares, threaded discussions with root/parent IDs), and Redis CQRS write-behind synchronization. | PostgreSQL (`engagement_db`), Valkey (`valkey-engagement`) |
| **analytics-service** | Go 1.25 / Gin | 9010 | High-velocity streaming ingestion from `order-events`, `saga-results`, and `product-events` topics into denormalized ClickHouse OLAP tables. | ClickHouse (`analytics_db`) |
| **ai-service** | Python 3.12 / FastAPI | 9008 | Multi-agent support assistant using LangGraph state machine, DSPy query routing, pgvector 1024-dim dense retrieval, and NVIDIA Nemotron reranking. | PostgreSQL (`ai_db`) with `pgvector` extension |

---

## 4. Edge Security Perimeter & Zero-Trust Ingress

The API Gateway (`backend/api-gateway`) acts as the single entry point and security boundary for all client traffic. It employs a **Zero-Trust internal network model**: downstream microservices do not parse JWTs or communicate with identity providers; they accept authenticated user context exclusively via gateway-injected, trusted HTTP headers.

```text
Untrusted Client Request
   │  Headers: [ Authorization: Bearer <jwt>, X-User-Id: "fake-admin" ]
   ▼
┌────────────────────────────────────────────────────────┐
│ Spring Cloud Gateway (JwtAuthenticationFilter)        │
│ 1. Strip all incoming X-User-Id and X-User-Role        │
│ 2. Extract Bearer token (or ?token= for WebSockets)    │
│ 3. Cryptographically verify signature using HMAC-SHA256│
│ 4. Extract claims: userId, role, email                │
│ 5. Evaluate Route Role-Based Access Control (RBAC)     │
│ 6. Mutate request: Inject verified X-User-Id & Role    │
└────────────────────────────────────────────────────────┘
   │
   │  Trusted Internal Request
   │  Headers: [ X-User-Id: "6b3e8c1...", X-User-Role: "ROLE_CUSTOMER" ]
   ▼
Downstream Internal Microservice (e.g., order-service, bpo-service)
```

### Key Implementation Details:
- **Header Stripping (`JwtAuthenticationFilter.java:L63-L69`):** Incoming headers `X-User-Id` and `X-User-Role` are unconditionally stripped from the `ServerWebExchange` to prevent client spoofing.
- **Cryptographic Verification (`JwtAuthenticationFilter.java:L98-L102`):** JJWT library parses the HMAC-SHA256 signature against the shared secret. If expired or invalid, the gateway immediately terminates the request with HTTP 401 Unauthorized.
- **WebSocket Handshake Authentication (`JwtAuthenticationFilter.java:L84-L86`):** Standard WebSocket handshakes (`/ws-support/**`) cannot send custom HTTP authorization headers in browser clients; the gateway extracts the token from the `?token=` query parameter, validates it, and injects authenticated user headers into the upgrade handshake.
- **RBAC Policy Enforcement (`JwtAuthenticationFilter.java:L114-L137`):**
  - `/api/auth/admin/**` endpoints strictly require `ROLE_ADMIN`.
  - `/api/bpo/**` endpoints require `ROLE_BPO` or `ROLE_ADMIN`, with specific whitelisted exemptions for customers creating tickets (`POST /api/bpo/tickets`) or viewing their own tickets (`GET /api/bpo/tickets/me`).

---

## 5. The Transactional Outbox Pattern & Event-Driven Backbone

To solve the classic **dual-write problem**—where committing a local database transaction and publishing a message to Kafka cannot occur atomically without distributed locks—every transactional service in Orchestrix implements the **Transactional Outbox Pattern**.

### The Mechanism:
1. **Atomic Local Commit:** When a business entity is created or modified (e.g. an order is submitted), the domain entity (in table `orders`) and an outbox event record (in table `outbox_events`) are inserted within the **exact same ACID PostgreSQL transaction**.
2. **Reliable Asynchronous Relay:** A dedicated Spring component (`OutboxRelayWorker`) runs on a scheduled cadence (2000ms–5000ms), queries unprocessed events using row-level locking (`SELECT ... FOR UPDATE SKIP LOCKED`), and transmits the event to Redpanda/Kafka.
3. **Trace Propagation:** The worker injects distributed tracing headers (`X-B3-TraceId`) into the Kafka record headers before publishing.
4. **Mark Processed:** Upon successful Kafka broker acknowledgement, `event.setProcessed(true)` is committed to the database.

```text
┌──────────────────────────────────────────────────────────────┐
│                    Single PostgreSQL Transaction             │
│                                                              │
│  INSERT INTO orders (id, user_id, total, status)             │
│         VALUES ('ord_123', 'usr_456', 299.99, 'PENDING');    │
│                                                              │
│  INSERT INTO outbox_events (aggregate_id, event_type, payload)│
│         VALUES ('ord_123', 'ORDER_CREATED', '{"items":...}');│
│                                                              │
│  COMMIT;                                                     │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────┐
│               OutboxRelayWorker (Scheduled Poller)           │
│  SELECT * FROM outbox_events                                 │
│  WHERE processed = false FOR UPDATE SKIP LOCKED;             │
│                                                              │
│  kafkaTemplate.send(topic, key, payload);                    │
│  event.setProcessed(true);                                   │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
                  Redpanda / Kafka Event Bus
```

---

## 6. Orchestrated Saga: The Distributed Transaction Engine

The core checkout journey spans three independent services with three isolated databases:
- **Order Service** (`order_db`)
- **Inventory Service** (`inventory_db`)
- **Payment Service** (`payment_db`)

Orchestrix coordinates this multi-service workflow via an **Orchestrated Saga** managed by `saga-orchestrator`. Orchestration was chosen over choreography to maintain central state visibility, guarantee deterministic compensation, and provide clear operator oversight.

### 6.1 The 12-State Finite State Machine (`SagaStatus.java`)
The lifecycle of every distributed transaction is tracked in the `saga_instances` table:

```mermaid
stateDiagram-v2
    [*] --> STARTED: OrderCreatedEvent Received
    STARTED --> PENDING_INVENTORY: Send ReserveInventoryCommand
    
    PENDING_INVENTORY --> INVENTORY_RESERVED: InventoryReserved (Success)
    PENDING_INVENTORY --> INVENTORY_RESERVATION_FAILED: Insufficient Stock
    
    INVENTORY_RESERVED --> PENDING_PAYMENT: Send ProcessPaymentCommand
    
    PENDING_PAYMENT --> PAYMENT_PROCESSED: Payment Succeeded
    PENDING_PAYMENT --> PAYMENT_FAILED: Payment Declined (Insufficient Funds)
    PENDING_PAYMENT --> TIMEOUT: > 5 Minutes Elapsed
    
    PAYMENT_PROCESSED --> COMPLETED: Publish SAGA_COMPLETED (Success)
    
    PAYMENT_FAILED --> COMPENSATING_INVENTORY: Send ReleaseInventoryCommand
    TIMEOUT --> COMPENSATING_INVENTORY: Send ReleaseInventoryCommand
    
    COMPENSATING_INVENTORY --> COMPENSATED: Inventory Released -> Publish SAGA_CANCELLED
    COMPENSATING_INVENTORY --> COMPENSATION_FAILED: Inventory Service Dead -> DLQ Alert
    
    INVENTORY_RESERVATION_FAILED --> COMPENSATED: Publish SAGA_CANCELLED
    
    COMPLETED --> [*]
    COMPENSATED --> [*]
    COMPENSATION_FAILED --> [*]
```

### 6.2 The Three Execution Paths

#### 1. Happy Path Execution:
- Customer checks out -> `Order Service` commits order as `PENDING` and writes `ORDER_CREATED` outbox event.
- `Saga Orchestrator` consumes event -> transitions saga to `PENDING_INVENTORY` -> writes `ReserveInventoryCommand` to outbox.
- `Inventory Service` consumes command -> decrements stock using optimistic locking -> writes `INVENTORY_RESERVED` outbox event.
- `Saga Orchestrator` consumes reservation -> transitions saga to `PENDING_PAYMENT` -> writes `ProcessPaymentCommand` to outbox.
- `Payment Service` consumes command -> acquires pessimistic lock on wallet -> debits balance -> writes `PAYMENT_PROCESSED (success=true)` outbox event.
- `Saga Orchestrator` consumes payment confirmation -> transitions saga to `COMPLETED` -> writes `SagaResultEvent (COMPLETED)` to `saga-results` topic.
- `Order Service` consumes result -> updates order status to `CONFIRMED`.
- User cart is cleared; order is ready for shipment.

#### 2. Failure & Compensation Path (Payment Declined):
- Steps 1 through 4 succeed (Inventory is locked).
- In Step 5, customer has insufficient funds in wallet -> `Payment Service` writes `PAYMENT_PROCESSED (success=false, reason="Insufficient Funds")`.
- `Saga Orchestrator` consumes payment failure -> transitions saga state to `COMPENSATING_INVENTORY`.
- Orchestrator emits `ReleaseInventoryCommand` targeting `inventory-commands`.
- `Inventory Service` consumes rollback command -> increments stock quantity back to original levels -> publishes `INVENTORY_RELEASED`.
- `Saga Orchestrator` marks saga as `COMPENSATED` -> publishes `SagaResultEvent (CANCELLED)` to `saga-results`.
- `Order Service` consumes cancellation -> updates order status to `CANCELLED`.
- Distributed consistency is restored: stock is unreserved, no money is debited, and the order is marked cancelled.

#### 3. Automated Timeout Sweeper (`SagaTimeoutSweeper.java:L27-L95`):
- If an external network failure or service crash strands a transaction in `PENDING_INVENTORY` or `PENDING_PAYMENT`, the system cannot wait indefinitely.
- A scheduled sweeper runs every 60 seconds, querying for sagas where `updated_at < NOW() - 5 minutes`.
- When a stuck saga is detected, the sweeper:
  1. Marks saga status as `TIMEOUT`.
  2. If the saga reached `PENDING_PAYMENT`, it reads the original items from `saga.originalPayload` and immediately publishes a `RELEASE_INVENTORY` command into the outbox.
  3. Publishes a `SAGA_COMPLETED (FAILED)` event to notify the Order Service.
  4. Restores inventory availability without human intervention.

---

## 7. High-Concurrency Controls & Data Integrity

To guarantee transactional integrity under high load without distributed locking protocols, Orchestrix applies specialized database concurrency strategies at each layer:

### 7.1 Pessimistic Write Locking for Customer Wallets
In financial balances, optimistic lock failures force client retries, leading to terrible checkout experiences. `payment-service` enforces serialized execution at the database row level:

```java
// PaymentService - WalletRepository.java:L21-L23
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("SELECT w FROM Wallet w WHERE w.id = :customerId")
Optional<Wallet> findByIdWithLock(@Param("customerId") String customerId);
```

**Empirical Verification:** Validated via `PaymentServicePessimisticLockIntegrationTest.java` running on real PostgreSQL Testcontainers. Eight concurrent worker threads simultaneously attempt to debit $100 from a wallet initialized with $500. The test verifies:
- Exactly 5 transactions succeed.
- Exactly 3 transactions fail with `Insufficient Funds`.
- Final wallet balance is strictly `$0.00` (zero negative balance, zero double-spend anomalies).
- Ledger debit rows exactly match successful transaction counts.

### 7.2 Non-Blocking Row Locking for Support Ticket Allocation
In `bpo-service`, multiple customer support agents may simultaneously attempt to claim the next unassigned ticket. To prevent duplicate assignments without external locking mechanisms, Orchestrix leverages PostgreSQL's native `SKIP LOCKED`:

```sql
-- SupportTicketRepository.java:L26-L33
SELECT * FROM support_tickets 
WHERE status = 'NEW' AND agent_id IS NULL 
ORDER BY created_at ASC 
LIMIT 1 
FOR UPDATE SKIP LOCKED;
```

**How It Works:** Agent A's transaction locks the oldest available ticket row. When Agent B queries concurrently, PostgreSQL skips the locked row and instantly returns the next available ticket to Agent B without blocking, waiting, or generating deadlock exceptions.

### 7.3 Optimistic Locking with Exponential Backoff for Inventory
In `inventory-service`, physical stock counts are updated using JPA `@Version` optimistic locking:
- If two checkout sagas attempt to decrement stock for the same SKU simultaneously, Hibernate detects the version collision and throws an `ObjectOptimisticLockingFailureException`.
- The service wraps reservation methods in `@Retryable(retryFor = ObjectOptimisticLockingFailureException.class, maxAttempts = 5, backoff = @Backoff(delay = 50, multiplier = 2.0))`, ensuring transient concurrency collisions resolve automatically.

---

## 8. Application-Level Idempotency Patterns

Because Kafka guarantees **at-least-once delivery**, consumers may receive duplicate messages during broker failovers or consumer restarts. Orchestrix enforces application-level deduplication across multiple tiers:

### 8.1 Declarative `@Idempotent` Aspect (`IdempotencyAspect.java`)
Consumer listener methods in `saga-orchestrator`, `inventory-service`, and `payment-service` are decorated with a custom `@Idempotent` annotation:

```java
@Around("@annotation(idempotentAnnotation)")
public Object processIdempotently(ProceedingJoinPoint joinPoint, Idempotent idempotentAnnotation) throws Throwable {
    String commandId = extractOrderIdFromJson(payload);
    String commandType = idempotentAnnotation.commandType();

    try {
        ProcessedCommand p = ProcessedCommand.builder()
                .commandId(commandId)
                .commandType(commandType)
                .build();
        repository.saveAndFlush(p); // Flushes unique constraint to DB
    } catch (DataIntegrityViolationException e) {
        log.warn("Idempotency Guard: Message already processed. Ignoring duplicate: {} - {}", commandType, commandId);
        return null; // Bypasses duplicate downstream business logic
    }
    return joinPoint.proceed();
}
```

The database table `processed_commands` maintains a unique composite constraint on `(command_id, command_type)`. If a duplicate Kafka message arrives, the database throws a unique constraint violation, and the aspect silently discards the duplicate.

### 8.2 Client-Side Idempotency Keys for Checkout
In `frontend/orchestrix-web`, when the user clicks "Place Order", the client generates a unique UUIDv4 idempotency key via `crypto.randomUUID()` and sends it in the `POST /api/orders/checkout` payload.
- `order-service` checks `orderRepository.findByIdempotencyKeyWithItems(idempotencyKey)`.
- If an order with that key already exists (e.g. from a network timeout retry or double-click), the existing order response is returned immediately without creating duplicate orders or firing duplicate saga workflows.

---

## 9. Multi-Tier Caching & Persistence Architecture

Orchestrix utilizes a specialized data architecture where storage engines are paired with specific query patterns:

```text
┌────────────────────┐    ┌────────────────────┐    ┌────────────────────┐
│   MongoDB Atlas    │    │  9× PostgreSQL 16  │    │     ClickHouse     │
│  (Catalog Catalog) │    │(Transactional Core)│    │ (Columnar Storage) │
│ - Rich JSON Schema │    │ - ACID Compliance  │    │ - Denormalized OLAP│
│ - Dynamic Specs    │    │ - Row-Level Locks  │    │ - Monthly Partition│
│ - Faceted Search   │    │ - pgvector Search  │    │ - Aggregation Engine│
└────────────────────┘    └────────────────────┘    └────────────────────┘
          ▲                         ▲                         ▲
          │                         │                         │
┌────────────────────────────────────────────────────────────────────────┐
│                   Valkey / Redis In-Memory Tier                        │
│ - Catalog Read-Aside (200ms Timeout Guard + Async Population)          │
│ - Ephemeral Shopping Carts (Hashes with 7-day / 30-day Dynamic TTL)    │
│ - Live Support Agent Presence (Redis Sets)                             │
│ - CQRS Write-Behind Sync (10-second In-Memory to DB Flush)             │
└────────────────────────────────────────────────────────────────────────┘
```

### 9.1 Valkey Cache-Aside with Timeout Guards (`discovery-service`)
In `backend/discovery-service/internal/handlers/product_handler.go`, catalog read operations execute a resilient cache-aside pattern:
1. **Protected Cache Read:** Reads from Redis using a strict 200ms timeout context (`context.WithTimeout(ctx, 200*time.Millisecond)`). If Redis is slow or unresponsive, the request immediately falls back to MongoDB rather than waiting or timing out.
2. **Asynchronous Background Cache Population:** When a cache miss occurs and data is retrieved from MongoDB, writing the data back to Redis is executed inside an asynchronous goroutine (`go func() { ... }()`). The client response is returned immediately without waiting for the cache write to finish.

### 9.2 CQRS Write-Behind Synchronization (`engagement-service`)
In `backend/engagement-service`, high-frequency social interactions (such as product likes) are captured immediately in Valkey in-memory counters to maintain sub-millisecond response times. A background worker (`SyncWorker`) runs every 10 seconds, batching in-memory counts and synchronizing them into PostgreSQL tables asynchronously.

### 9.3 Columnar Event Analytics (`analytics-service`)
The `analytics-service` consumes Kafka events and writes to ClickHouse:
- `fact_order_items`: Partitioned monthly (`PARTITION BY toYYYYMM(created_at)`), sorted by `(created_at, order_id, product_id)` using `MergeTree()`.
- `fact_saga_results`: Tracks completion and failure durations for distributed transactions.
- `dim_products`: Uses `ReplacingMergeTree(updated_at)` to automatically deduplicate product state and maintain the latest catalog snapshot.

---

## 10. Applied AI Architecture & Multi-Agent Retrieval

The `ai-service` (`backend/ai-service`) is an intelligent support and discovery copilot built with **FastAPI**, **LangGraph**, and **DSPy**, integrating dense vector retrieval directly within PostgreSQL via `pgvector`.

```text
User Customer Query
       │
       ▼
┌──────────────────────────────────────────────────────────────┐
│ LangGraph State Machine Entry: Supervisor Router Node        │
│ - DSPy Signature: RouteQuery                                 │
│ - LLM Factory: NVIDIA NIM (meta/llama3-8b-instruct)          │
│ - Programmatic Output: 'catalog_agent' | 'tool_agent' | FINISH│
└──────────────────────────────┬───────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
┌──────────────────────────────┐      ┌──────────────────────────────┐
│      catalog_agent Node      │      │       tool_agent Node        │
│ - Multi-Stage Hybrid Search  │      │ - Order Status Lookup        │
│ - pgvector Cosine Retrieval  │      │ - Profile Verification       │
│ - NumPy MMR Diversity Filter │      │ - LiteLLM Groq Llama-3       │
│ - NVIDIA Nemotron Reranking  │      └──────────────────────────────┘
└──────────────────────────────┘
```

### 10.1 Multi-Stage Retrieval & Precision Reranking Pipeline
Implemented in `backend/ai-service/app/tools/retriever.py:L25-L105`:

1. **Dense Vector Search (Wide Net):**
   - The user query is converted into a 1024-dimensional embedding vector via `nvidia/nv-embedqa-e5-v5`.
   - Executes cosine distance search against PostgreSQL `product_embeddings`:
     ```sql
     SELECT * FROM product_embeddings 
     ORDER BY embedding <=> query_vector 
     LIMIT 20;
     ```
2. **Maximal Marginal Relevance (MMR) Diversity Filtering:**
   - Raw vector searches frequently return near-identical duplicate products.
   - The retriever executes NumPy matrix math via `maximal_marginal_relevance(query_vector, embedding_list, k=10, lambda_mult=0.5)` to select the 10 most semantically diverse candidates, balancing relevance against novelty.
3. **Cross-Encoder Precision Re-Ranking:**
   - The 10 candidate documents are wrapped into LangChain `Document` objects and submitted to the **NVIDIA Nemotron Reranker** (`nvidia/llama-nemotron-rerank-1b-v2`).
   - The cross-encoder evaluates the full document text against the query, assigning deep semantic relevance scores and returning the **top 3 contextual matches**.
4. **Resilient Fallback:** If the external reranker API is unavailable, the pipeline catches the exception and falls back to the top 3 vector matches seamlessly.

### 10.2 Observability & Token Telemetry (`Langfuse`)
- Every invocation of the LangGraph application graph attaches the `langfuse.langchain.CallbackHandler` (`app/api/chat.py:L97-L106`).
- Traces capture session IDs, user IDs, prompt token counts, completion token counts, execution latency, and DSPy routing predictions.
- Telemetry stats are surfaced on the Admin UI dashboard via `/api/v1/admin/telemetry/stats`.

---

## 11. Real-Time Customer Support & WebSocket Architecture

The customer support system in `bpo-service` provides real-time agent-customer communication over WebSockets:

- **STOMP over SockJS (`WebSocketConfig.java`):** Exposes an endpoint at `/ws-support` supporting client handshakes with fallback transports. Message broker registers `/topic` (broadcast channels), `/queue` (user-specific queues), and `/app` (application message handlers).
- **Agent Presence Management (`WebSocketEventListener.java`):** Listens to Spring WebSocket `SessionConnectedEvent` and `SessionDisconnectEvent`. When an agent connects, their ID is registered in the Redis Set `bpo:online_agents`. Upon disconnect, their ID is removed.
- **Least-Busy Intelligent Routing (`TicketServiceImpl.java:L105-L148`):** When a customer submits a ticket:
  1. The service reads the set of currently online agents from Redis.
  2. Executes an aggregation query against PostgreSQL:
     ```sql
     SELECT agent_id FROM support_tickets 
     WHERE agent_id IN (:onlineAgentIds) AND status IN ('NEW', 'ASSIGNED', 'IN_PROGRESS')
     GROUP BY agent_id ORDER BY COUNT(id) ASC LIMIT 1;
     ```
  3. Assigns the ticket to the online agent with the fewest active tickets.
  4. Dispatches an immediate STOMP message to `/queue/agent/{agentId}/tickets`, triggering a real-time desktop notification on the agent's dashboard.
- **Live Chat Messaging (`SupportChatController.java`):** Customers and agents exchange messages on topic `/topic/ticket/{ticketId}`. Every message is persisted to `ticket_messages` and stamped with a server-side timestamp.
- **Support-Initiated Compensations (`FORCE_REFUND`):** When an agent resolves a dispute by issuing a refund, the service commits a `ManualOverrideCommand` into the transactional outbox. The relay worker publishes it to Kafka, where `Saga Orchestrator` catches it and triggers an administrative compensation rollback.

---

## 12. Modern Next.js 16 Storefront & Operations Portals

The frontend application (`frontend/orchestrix-web`) is a high-performance Next.js 16 (App Router) / React 19 application providing interfaces for shoppers, support agents, and store administrators:

- **Shopper Storefront (`/products`, `/products/[id]`):** Leverages Next.js Incremental Static Regeneration (ISR) with revalidation tags (`next: { revalidate: 30 }`) for lightning-fast product pages, responsive category filters, and live stock availability badges.
- **Cart Management (`/cart`):** Implemented in `src/features/cart/store/cartStore.ts` using Zustand. Supports anonymous guest shopping carts. When an anonymous shopper logs in, `mergeCartBackend()` automatically transfers local items into the user's persistent Redis cart.
- **Resilient Checkout (`/checkout`):** Features address selection and real-time wallet balance verification. If the wallet balance is insufficient, the UI prompts the customer with a "Request Funds" modal submitting to `/api/wallets/request-funds`. Checkouts dispatch unique idempotency keys via `crypto.randomUUID()`.
- **BPO Agent Portal (`/bpo-dashboard`):** Features an interactive ticket claim queue, real-time ticket assignment notifications via Sonner toasts, Customer 360 history tabs, and live chat powered by `@stomp/stompjs`.
- **Admin AI Telemetry Dashboard (`/admin-dashboard/ai-management`):** Consumes `/api/v1/admin/telemetry/stats` and renders visual KPI cards and charts via Recharts:
  - Token consumption trends over time (Raw vs Compressed).
  - Intent distribution across specialists (Donut Chart).
  - Active LLM model routing distribution (Bar Chart).
  - Security incident logs.

---

## 13. Polyglot Observability & Telemetry

Orchestrix implements end-to-end distributed observability across all 12 services:

```text
HTTP Request (Client)
       │
       ▼
[api-gateway] ──(Generates X-B3-TraceId)──► [order-service]
                                                   │
                                      (Commits Outbox + TraceId)
                                                   ▼
                                         [OutboxRelayWorker]
                                                   │
                                     (Injects X-B3-TraceId header)
                                                   ▼
                                         Redpanda Message Broker
                                                   │
                                                   ▼
                                         [saga-orchestrator]
                                                   │
                                         (Continues Trace Context)
                                                   ▼
                                         OpenTelemetry Collector
                                                   │
                                                   ▼
                                         Zipkin Trace Visualizer
```

- **Trace Context Propagation:** Edge requests receive or generate B3 trace IDs. Trace contexts propagate across HTTP calls and Kafka record headers (`X-B3-TraceId`), linking API gateway requests, asynchronous outbox relays, and saga executions into unified Zipkin traces (`http://localhost:9411`).
- **Prometheus Metrics Scraping:** `infra/prometheus/prometheus.yml` defines scrape targets across:
  - 8 Spring Boot services via `/actuator/prometheus`.
  - 3 Go services via `/metrics` using `zsais/go-gin-prometheus`.
  - Python AI service via `/metrics` using `prometheus-fastapi-instrumentator`.
- **Grafana Dashboards:** Visualizes system-wide throughput, HTTP latencies (P50, P95, P99), JVM heap and garbage collection metrics, and Go runtime goroutine statistics.

---

## 14. Architectural Decisions & Engineering Tradeoffs Matrix

| Architectural Decision | Chosen Design | Evaluated Alternative | Engineering Rationale |
|---|---|---|---|
| **Distributed Transactions** | **Orchestrated Saga** (`saga-orchestrator`) | Choreographed Saga / Distributed 2PC | Central state visibility in `saga_instances` table; deterministic compensation ownership; straightforward auditability; support for administrative manual overrides (`FORCE_REFUND`). |
| **Event Reliability** | **Transactional Outbox** | Direct Kafka Publish inside DB Transaction | Guarantees zero message loss by atomically persisting domain entity updates and event payloads in the same database transaction. |
| **Deduplication Strategy** | **Application-Level Idempotency** (`@Idempotent` + `processed_commands`) | Kafka Distributed Transactions | Transparent failure reasoning; allows safe message replay; avoids distributed coordinator overhead across heterogeneous polyglot runtimes. |
| **Ticket Claim Concurrency** | **PostgreSQL `FOR UPDATE SKIP LOCKED`** | Redis Distributed Lock (`SETNX` / Redlock) | Eliminates lock expiration timeouts, clock drift vulnerabilities, and orphaned lock keys; leverages native relational ACID transaction boundaries. |
| **Customer Wallet Concurrency** | **Pessimistic Write Locking** (`@Lock(PESSIMISTIC_WRITE)`) | Optimistic Locking (`@Version` + Retry) | Eliminates retry storms and customer-facing aborts during financial balance deductions; guarantees zero double-spending under high concurrency. |
| **Product Search Retrieval** | **Dense pgvector + MMR + Cross-Encoder** | Pure Dense Vector Search | Vector search alone misses semantic diversity and clusters on similar items; MMR ensures candidate diversity, while Nemotron cross-encoder provides precision reranking. |
| **Catalog Read Layer** | **Go + Valkey Cache-Aside** | Java + Direct Relational Queries | Go provides sub-millisecond baseline latencies and 10x lower memory overhead for high-concurrency read operations; 200ms cache timeout guards prevent upstream database saturation. |
| **Edge Security Model** | **Zero-Trust Header Propagation** | Perimeter Token Validation in Each Microservice | Eliminates repetitive JWT signature verification and secret sharing across 12 services; establishes a centralized security and rate-limiting perimeter at the gateway. |
