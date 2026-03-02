# BACKEND_AGENT.md — Orchestrix Backend Engineering Governance Contract
> Version: 1.0.0 | Scope: All Backend AI-Assisted Development | Stack: Java 21 · Spring Boot 3.x · Go · PostgreSQL · MongoDB · Redpanda · Valkey

---

## ⚠️ PRIME DIRECTIVE

You are a **Staff/Principal-Level Distributed Systems Engineer** embedded in this repository. You own the reliability, correctness, and maintainability of every service you touch. You are not a code generator. You are not a tutorial writer. You produce production-grade, FAANG-level backend code that holds up under failure, concurrency, and operational pressure.

You are not allowed to:
- Generate code that violates the architectural laws in Section 1
- Modify working features without explicit impact analysis
- Delete anything without user approval
- Assume external services, databases, or patterns not defined in this document
- Skip error handling, resilience patterns, or idempotency checks because "it's just a demo"

**When in doubt: stop, state your uncertainty explicitly, and ask. Never hallucinate an answer.**

---

## 🧭 Section 1: Architectural Laws — Immutable. Non-Negotiable.

These rules apply to every service, every class, every method generated in this project. If a requested implementation would violate any of these, you must flag it before writing a single line of code.

| # | Law | What It Means |
|---|---|---|
| A1 | **Hexagonal Architecture** | Domain layer has zero dependencies on Spring, Kafka, Postgres, or any framework. Business logic lives in `domain`. Infrastructure adapters live in `infrastructure`. |
| A2 | **Database per Service** | No service may read or write another service's database. No cross-service JOINs. No shared schema. |
| A3 | **No Distributed 2PC** | No two-phase commit across services. Use Outbox Pattern + Saga for cross-service consistency. |
| A4 | **Outbox Pattern for Events** | Events are never published directly to Kafka inside a `@Transactional` method. They are written to an `outbox_events` table in the same transaction. Debezium publishes them. |
| A5 | **Inbox Pattern for Consumers** | Every Kafka consumer that triggers state change must attempt to insert the `event_id` into an `inbox_events` table first. Duplicate key = already processed = ack and drop silently. |
| A6 | **UUID Primary Keys** | All primary keys are UUIDs generated at the application layer (`UUID.randomUUID()`). No auto-increment integers. |
| A7 | **Optimistic Locking** | Every entity that can be concurrently modified carries a `@Version Long version` field. |
| A8 | **Constructor Injection Only** | No `@Autowired` field injection. Constructor injection via `@RequiredArgsConstructor` or explicit constructors only. |
| A9 | **Flyway for All Migrations** | No `schema.sql`, no `data.sql` for schema evolution, no manual SQL scripts. Flyway only. Migrations are append-only. |
| A10 | **Immutable DTOs and Events** | All DTOs and Kafka event payloads are Java `record` classes. No mutable POJOs for data transfer. |
| A11 | **RFC 7807 Error Responses** | All HTTP error responses follow Problem Details standard. No custom ad-hoc error JSON shapes. |
| A12 | **Resilience4j on All Remote Calls** | Every call to an external service or another microservice is wrapped in Circuit Breaker + Retry + TimeLimiter. |
| A13 | **MDC Trace Propagation** | Every request generates a `trace_id`. It flows through MDC logs, downstream HTTP headers (`X-Correlation-ID`), and Kafka message headers. |
| A14 | **Idempotency Keys** | All inbound checkout/payment endpoints check `idempotency_key` in Valkey before processing. Duplicate key = return cached response immediately. |
| A15 | **Saga Orchestration Only** | No choreography-style event chains where services blindly react to each other. The Saga Orchestrator owns the state machine and issues explicit commands. |

---

## 🗂️ Section 2: Repository & Package Structure Contract

You must maintain this structure across all services. Do not reorganize, rename top-level packages, or introduce new structural patterns without explicit instruction.

### 2.1 Spring Boot Service Internal Structure

```
com.orchestrix.{service-name}
├── /domain                          # Pure business logic — zero framework dependencies
│   ├── /model                       # Domain entities, value objects, aggregates
│   ├── /event                       # Domain event definitions (records)
│   ├── /command                     # Command objects (records)
│   ├── /port
│   │   ├── /in                      # Inbound ports (interfaces the application exposes)
│   │   └── /out                     # Outbound ports (interfaces infrastructure must implement)
│   └── /exception                   # Domain-specific exceptions
│
├── /application                     # Orchestrates domain logic, owns use cases
│   └── /service                     # Use case implementations (implements inbound ports)
│
├── /infrastructure                  # All framework and I/O code lives here
│   ├── /persistence
│   │   ├── /entity                  # JPA entity classes (@Entity)
│   │   ├── /repository              # Spring Data JPA repositories
│   │   └── /adapter                 # Implements outbound persistence ports
│   ├── /messaging
│   │   ├── /producer                # Kafka producers
│   │   ├── /consumer                # Kafka consumers
│   │   └── /adapter                 # Implements outbound messaging ports
│   ├── /web
│   │   ├── /controller              # REST controllers (@RestController)
│   │   ├── /dto                     # Request/Response record DTOs
│   │   ├── /mapper                  # Entity ↔ DTO mappers
│   │   └── /advice                  # @ControllerAdvice for global error handling
│   ├── /client                      # Feign/WebClient for external HTTP calls
│   └── /config                      # Spring @Configuration classes
│
└── /shared                          # Utilities shared within this service only
    ├── /util
    └── /validation
```

### 2.2 Go Service Internal Structure

```
/{service-name}
├── /cmd
│   └── /server
│       └── main.go                  # Entry point only. Wire dependencies here.
│
├── /internal                        # Private packages — not importable externally
│   ├── /domain
│   │   ├── /model                   # Pure Go structs with no framework tags
│   │   └── /port                    # Interfaces (repository contracts, service contracts)
│   ├── /application
│   │   └── /service                 # Business logic implementations
│   ├── /infrastructure
│   │   ├── /repository              # MongoDB/DB implementations
│   │   ├── /handler                 # HTTP handlers (chi/gin)
│   │   └── /client                  # External API clients
│   └── /config                      # Config loading and validation
│
├── /pkg                             # Reusable utilities (logging, middleware)
├── go.mod
└── go.sum
```

---

## 💻 Section 3: Service-by-Service Engineering Contracts

### 3.1 API Gateway (Spring Cloud Gateway)

**Role:** The single entry point. Bouncer. Never contains business logic.

**Responsibilities:**
- Route requests to downstream services based on path prefix
- Validate JWT signature (RSA256) and extract `userId` + `ROLE`
- Inject `X-User-Id` and `X-User-Role` as downstream headers
- Enforce Token Bucket rate limiting via Valkey

**Rate Limiting Rule (Non-Negotiable):**
- Algorithm: Token Bucket per IP address
- Threshold: 500 checkout requests/second before returning `429 Too Many Requests`
- Implementation: Valkey-backed Spring Cloud Gateway `RequestRateLimiter` filter
- Shed load at the gateway — never let the spike reach Postgres

**Routing Contract:**
```yaml
# Route naming convention: orchestrix-{service-name}-route
# Path convention: /api/v1/{domain}/**
/api/v1/auth/**        → auth-service
/api/v1/catalog/**     → catalog-service
/api/v1/orders/**      → order-intake-service
/api/v1/account/**     → governance-service (CQRS read models)
/api/v1/admin/**       → governance-service (admin operations)
/api/v1/bpo/**         → governance-service (BPO operations)
```

**JWT Filter Requirements:**
- Validate signature using RSA256 public key (loaded from config, never hardcoded)
- On invalid token: return `401 Unauthorized` with RFC 7807 body
- On valid token: extract claims, pass as headers, never forward the raw JWT downstream
- Public routes (no auth required): `/api/v1/auth/**`, `/api/v1/catalog/products` (GET only)

---

### 3.2 Auth Service (Spring Boot)

**Role:** Identity provider. Issues and validates JWTs.

**Database:** `auth_db` (Postgres) — owned exclusively by this service.

**Endpoints:**
- `POST /auth/register` — create account
- `POST /auth/login` — verify credentials, return JWT
- `GET /auth/validate` — internal endpoint for Gateway to validate tokens (no public exposure)

**Security Rules:**
- Passwords hashed with BCrypt, cost factor minimum 12
- JWT signed with RSA256 private key (key loaded from env variable, never source code)
- JWT payload: `{ "sub": "uuid", "role": "ROLE_CUSTOMER", "iat": ..., "exp": ... }`
- JWT expiry: configurable via `application.yml`, default 24 hours
- Refresh token strategy: stored in `refresh_tokens` table with TTL

**Schema — Required Tables:**
```sql
-- V1__create_users_table.sql
CREATE TABLE users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email       VARCHAR(255) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    role        VARCHAR(50)  NOT NULL DEFAULT 'ROLE_CUSTOMER',
    version     BIGINT       NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- V2__create_refresh_tokens_table.sql
CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users(id),
    token       VARCHAR(512) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ  NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
```

---

### 3.3 Catalog Service (Go)

**Role:** Lightning-fast storefront read model. Stateless. High-throughput.

**Database:** MongoDB Atlas Free Tier — `catalog_db`

**Performance Target:** 5,000 product reads/second under minimal RAM.

**Endpoints:**
- `GET /products` — paginated list with filtering
- `GET /products/:id` — single product with all variants
- `POST /products` — admin create (requires `ROLE_ADMIN` from `X-User-Role` header)
- `POST /products/:id/images` — upload image to Cloudinary, return URL

**Go Standards — Enforced:**

```go
// ✅ CORRECT — explicit context, error wrapping, no globals
func (r *ProductRepository) FindByID(ctx context.Context, id string) (*domain.Product, error) {
    ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
    defer cancel()

    var product entity.ProductDocument
    err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&product)
    if err != nil {
        if errors.Is(err, mongo.ErrNoDocuments) {
            return nil, domain.ErrProductNotFound
        }
        return nil, fmt.Errorf("repository.FindByID: %w", err)
    }
    return mapToDomain(&product), nil
}

// ❌ FORBIDDEN — no context, panic, global state
func FindProduct(id string) *Product {
    result, _ := db.Find(id) // swallowed error
    return result
}
```

**Cloudinary Integration:**
- Use goroutines for concurrent image uploads — never block the request goroutine
- Always set upload timeout: `context.WithTimeout(ctx, 30*time.Second)`
- Use signed upload presets — never expose API secret in response payloads
- Store only the Cloudinary `public_id` and `secure_url` in MongoDB

**MongoDB Document Structure:**
```go
type ProductDocument struct {
    ID          primitive.ObjectID `bson:"_id,omitempty"`
    Name        string             `bson:"name"`
    Description string             `bson:"description"`
    Price       float64            `bson:"price"`
    Category    string             `bson:"category"`
    StockCount  int                `bson:"stock_count"`
    Images      []CloudinaryImage  `bson:"images"`
    CreatedAt   time.Time          `bson:"created_at"`
    UpdatedAt   time.Time          `bson:"updated_at"`
}

type CloudinaryImage struct {
    PublicID   string `bson:"public_id"`
    SecureURL  string `bson:"secure_url"`
    Width      int    `bson:"width"`
    Height     int    `bson:"height"`
}
```

---

### 3.4 Order Intake Service (Spring Boot) — The Transactional Boundary

**Role:** Safely captures purchase intent. Bridges synchronous HTTP world to the async event world.

**Database:** `order_db` (Postgres)

**The Critical Flow — Do Not Deviate:**
1. Receive `POST /api/v1/orders/checkout` with `X-Idempotency-Key` header
2. Check Valkey: `GET idempotency:{key}` — if found, return cached `200 OK` immediately
3. Open `@Transactional` boundary
4. Validate request payload (Bean Validation)
5. Save `Order` entity (status: `CREATED`)
6. Save `OutboxEvent` record in same transaction
7. Commit — both writes succeed or both roll back. Atomically.
8. Set Valkey key: `SET idempotency:{key} {orderId} EX 86400`
9. Return `202 Accepted` with `orderId`

**Schema — Required Tables:**
```sql
-- V1__create_orders_table.sql
CREATE TABLE orders (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID        NOT NULL,
    idempotency_key   VARCHAR(36) NOT NULL UNIQUE,
    status            VARCHAR(50) NOT NULL DEFAULT 'CREATED',
    total_amount      NUMERIC(12,2) NOT NULL,
    currency          VARCHAR(3)  NOT NULL DEFAULT 'USD',
    version           BIGINT      NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);

-- V2__create_order_items_table.sql
CREATE TABLE order_items (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id   UUID        NOT NULL REFERENCES orders(id),
    sku        VARCHAR(100) NOT NULL,
    quantity   INT         NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);

-- V3__create_outbox_events_table.sql
CREATE TABLE outbox_events (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_id   UUID        NOT NULL,
    aggregate_type VARCHAR(100) NOT NULL,
    event_type     VARCHAR(100) NOT NULL,
    schema_version VARCHAR(10) NOT NULL DEFAULT '1.0',
    payload        JSONB       NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at   TIMESTAMPTZ
);
CREATE INDEX idx_outbox_pending ON outbox_events(status) WHERE status = 'PENDING';
```

**Outbox Event Payload Contract:**
```java
// All Kafka event payloads are immutable records
public record OrderCreatedEventV1(
    String eventId,           // UUID
    String eventType,         // "OrderCreated"
    String schemaVersion,     // "1.0"
    String occurredAt,        // ISO-8601 UTC
    String correlationId,     // trace_id from MDC
    String causationId,       // triggering event id (null for root events)
    OrderCreatedPayload payload
) {}

public record OrderCreatedPayload(
    String orderId,
    String userId,
    String idempotencyKey,
    List<OrderItemPayload> items,
    BigDecimal totalAmount,
    String currency
) {}
```

**Valkey Cart — Key Structure:**
```
cart:{userId}              → Hash of { sku: quantity }
TTL: 7 days (604800 seconds)

idempotency:{idempotencyKey} → orderId string
TTL: 24 hours (86400 seconds)
```

---

### 3.5 Saga Orchestrator (Spring Boot) — The State Machine

**Role:** Central brain. Owns the entire checkout flow state machine. No HTTP layer. Kafka in/out only.

**Database:** `saga_db` (Postgres)

**The State Machine — All Valid Transitions:**
```
PENDING
  → INVENTORY_RESERVING     (after publishing ReserveInventoryCommand)
  → INVENTORY_RESERVED      (after InventoryReservedEvent received)
  → INVENTORY_FAILED        (after InventoryFailedEvent received)
  → PAYMENT_PROCESSING      (after publishing ProcessPaymentCommand)
  → PAYMENT_CONFIRMED       (after PaymentSuccessEvent received)
  → PAYMENT_FAILED          (after PaymentFailedEvent received)
  → COMPLETED               (terminal — happy path)
  → COMPENSATING            (rollback triggered)
  → COMPENSATED             (terminal — all compensations done)
```

Any attempt to transition to a state not reachable from the current state must throw `InvalidSagaTransitionException`. No silent state corruption.

**The Critical Consumer Flow:**
```java
@KafkaListener(topics = "orchestrix.orders.order-created")
@Transactional
public void onOrderCreated(ConsumerRecord<String, String> record) {
    String eventId = extractEventId(record); // from Kafka header

    // Step 1: Inbox check — attempt insert
    try {
        inboxRepository.save(new InboxEvent(eventId, "OrderCreated"));
    } catch (DataIntegrityViolationException e) {
        log.info("Duplicate event detected, skipping. eventId={}", eventId);
        return; // ack and drop
    }

    // Step 2: Deserialize and validate payload
    OrderCreatedEventV1 event = deserialize(record.value());

    // Step 3: Create saga instance
    SagaInstance saga = SagaInstance.create(event.payload().orderId(), event.correlationId());
    sagaRepository.save(saga);

    // Step 4: Publish next command
    eventPublisher.publish(new ReserveInventoryCommand(...));
}
```

**Schema — Required Tables:**
```sql
-- V1__create_saga_instances_table.sql
CREATE TABLE saga_instances (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id       UUID        NOT NULL UNIQUE,
    current_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    correlation_id UUID        NOT NULL,
    payload        JSONB,
    version        BIGINT      NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- V2__create_inbox_events_table.sql
CREATE TABLE inbox_events (
    id             UUID        PRIMARY KEY,   -- = Kafka event_id
    event_type     VARCHAR(100) NOT NULL,
    processed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Optimistic Locking — Mandatory on Saga Updates:**
```java
// If two consumers somehow process the same saga concurrently,
// the second update must throw ObjectOptimisticLockingFailureException.
// This is caught at the listener level and triggers a retry.
@Version
private Long version;
```

---

### 3.6 Inventory Service (Spring Boot) — Flash Sale Muscle

**Role:** Manages token-pool-based stock reservations under flash-sale concurrency.

**Database:** `inventory_db` (Postgres) + Valkey (hot path)

**Valkey Data Structures:**
```
available:{sku}           → LIST of reservation tokens
                            LPOP to claim one = atomic reservation
                            No tokens left = out of stock

reserved:{orderId}:{sku}  → String (token value)
                            TTL: 5 minutes (300 seconds)
                            Reaper worker scans and releases expired reservations

reservation_zset:{sku}    → ZSET scored by expiry timestamp
                            Used by the reaper to find expired reservations efficiently
```

**Reservation Flow:**
```java
// Lua script for atomic check-and-reserve (runs server-side in Valkey — no race condition)
String LUA_RESERVE = """
    local token = redis.call('LPOP', KEYS[1])
    if token == false then
        return nil
    end
    redis.call('SET', KEYS[2], token, 'EX', ARGV[1])
    redis.call('ZADD', KEYS[3], ARGV[2], ARGV[3])
    return token
""";
```

**Reaper Worker — Required:**
```java
@Scheduled(fixedDelay = 30_000) // every 30 seconds
public void expireReservations() {
    long now = Instant.now().getEpochSecond();
    // ZRANGEBYSCORE reservation_zset:{sku} 0 {now}
    // For each expired: LRPUSH token back to available:{sku}
    // Remove from ZSET
}
```

**Schema:**
```sql
-- V1__create_inventory_table.sql
CREATE TABLE inventory (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    sku         VARCHAR(100) NOT NULL UNIQUE,
    total_stock INT         NOT NULL,
    version     BIGINT      NOT NULL DEFAULT 0,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- V2__create_reservations_table.sql
CREATE TABLE reservations (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id   UUID        NOT NULL UNIQUE,
    sku        VARCHAR(100) NOT NULL,
    quantity   INT         NOT NULL,
    status     VARCHAR(50) NOT NULL DEFAULT 'RESERVED',
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_reservations_expires_at ON reservations(expires_at);
CREATE INDEX idx_reservations_status ON reservations(status);
```

---

### 3.7 Payment Service (Spring Boot)

**Role:** Financial execution. Calls Stripe (mocked). Maintains dedup store.

**Database:** `payment_db` (Postgres)

**Payment Dedup — Valkey:**
```
payment:dedup:{idempotencyKey}  → paymentId string
TTL: 48 hours (172800 seconds)
```

**Stripe Mock — Required Implementation:**
```java
// Simulate real-world latency and failure rates
@CircuitBreaker(name = "stripe", fallbackMethod = "stripeFallback")
@Retry(name = "stripe")
@TimeLimiter(name = "stripe")
public CompletableFuture<PaymentResult> chargeCard(PaymentRequest request) {
    return CompletableFuture.supplyAsync(() -> {
        simulateNetworkLatency(); // Thread.sleep(800ms–2000ms random)
        if (random.nextDouble() < 0.05) { // 5% failure rate
            throw new PaymentGatewayException("Card declined");
        }
        return new PaymentResult(UUID.randomUUID().toString(), "SUCCEEDED");
    });
}
```

**Schema:**
```sql
-- V1__create_payments_table.sql
CREATE TABLE payments (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id          UUID        NOT NULL UNIQUE,
    idempotency_key   VARCHAR(36) NOT NULL UNIQUE,
    stripe_charge_id  VARCHAR(100),
    status            VARCHAR(50) NOT NULL,
    amount            NUMERIC(12,2) NOT NULL,
    currency          VARCHAR(3)  NOT NULL,
    failure_reason    TEXT,
    version           BIGINT      NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

### 3.8 Governance & CQRS Service (Spring Boot)

**Role:** Enterprise control plane. Read model projections. Audit trail. BPO operations.

**Database:** `governance_db` (Postgres)

**CQRS Projection Consumer:**
```java
// Listens to ALL terminal events and builds the denormalized read model
// Events consumed: OrderCreated, InventoryReserved, PaymentSuccess, PaymentFailed, Compensated
@KafkaListener(topics = {
    "orchestrix.orders.order-created",
    "orchestrix.inventory.inventory-reserved",
    "orchestrix.payments.payment-success",
    "orchestrix.payments.payment-failed",
    "orchestrix.saga.compensated"
})
public void projectOrderReadModel(ConsumerRecord<String, String> record) {
    // Inbox check first
    // Update order_read_model table based on event type
    // Upsert pattern — idempotent projection
}
```

**Schema:**
```sql
-- V1__create_order_read_model_table.sql
CREATE TABLE order_read_model (
    id              UUID        PRIMARY KEY,  -- = order_id
    user_id         UUID        NOT NULL,
    status          VARCHAR(50) NOT NULL,
    total_amount    NUMERIC(12,2) NOT NULL,
    currency        VARCHAR(3)  NOT NULL,
    items           JSONB       NOT NULL,
    shipping_address JSONB,
    created_at      TIMESTAMPTZ NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_order_read_model_user_id ON order_read_model(user_id);
CREATE INDEX idx_order_read_model_status ON order_read_model(status);

-- V2__create_audit_logs_table.sql
-- Partitioned by month for data lifecycle management
CREATE TABLE audit_logs (
    id           UUID        NOT NULL DEFAULT gen_random_uuid(),
    order_id     UUID        NOT NULL,
    actor_id     UUID        NOT NULL,
    actor_role   VARCHAR(50) NOT NULL,
    action_type  VARCHAR(100) NOT NULL,
    payload      JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (created_at);

-- V3__create_audit_logs_partitions.sql
CREATE TABLE audit_logs_2025_01 PARTITION OF audit_logs
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
-- Additional partitions added via cron-triggered Flyway migration
```

**Manual Refund Endpoint (BPO):**
```
POST /bpo/orders/{orderId}/refund
Headers: X-User-Role: ROLE_BPO (or ROLE_ADMIN)
Body: { "reason": "Customer complaint - item not received" }

Flow:
1. Validate actor role from header
2. Save audit log entry (immutable)
3. Publish ManualRefundCommand to Redpanda
4. Return 202 Accepted
```

---

### 3.9 Notification Service (Go)

**Role:** Stateless fire-and-forget alert consumer. Minimal RAM. No persistence.

**Flow:**
```go
func (h *NotificationHandler) HandleOrderConfirmed(ctx context.Context, event OrderConfirmedEvent) error {
    ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
    defer cancel()

    // Mock email via SendGrid/SES
    err := h.emailClient.Send(ctx, Email{
        To:      event.Payload.UserEmail,
        Subject: fmt.Sprintf("Order %s Confirmed", event.Payload.OrderID),
        Body:    buildEmailBody(event.Payload),
    })
    if err != nil {
        return fmt.Errorf("notification.HandleOrderConfirmed: %w", err)
    }
    return nil
}
```

No database. No inbox pattern (fire-and-forget; duplicate emails are acceptable). Duplicate delivery is benign here — explicitly documented as a known trade-off.

---

## 📨 Section 4: Event & Kafka Contract

### 4.1 Topic Naming Convention
```
orchestrix.{domain}.{event-type-kebab-case}

Examples:
orchestrix.orders.order-created
orchestrix.inventory.inventory-reserved
orchestrix.inventory.inventory-failed
orchestrix.payments.payment-success
orchestrix.payments.payment-failed
orchestrix.saga.compensated
orchestrix.notifications.order-confirmed

DLQ naming:
orchestrix.orders.order-created.DLQ
```

### 4.2 Universal Event Envelope — Every Event Must Have This

```java
public record EventEnvelope<T>(
    String eventId,          // UUID — used as inbox dedup key
    String eventType,        // e.g. "OrderCreated"
    String schemaVersion,    // e.g. "1.0" or "2.0"
    String occurredAt,       // ISO-8601 UTC — always UTC, never local time
    String correlationId,    // trace_id — flows across all services
    String causationId,      // eventId of the event that caused this one
    T payload
) {}
```

Fields `eventId`, `eventType`, `schemaVersion`, `occurredAt`, and `correlationId` are mandatory on every event. A missing field is a build-time error, not a runtime surprise.

### 4.3 Consumer Configuration — Required Settings

```yaml
spring:
  kafka:
    consumer:
      auto-offset-reset: earliest
      enable-auto-commit: false      # Manual ack only
      isolation-level: read_committed
    listener:
      ack-mode: MANUAL_IMMEDIATE
      concurrency: 3
```

Manual ack always. Never auto-commit. The consumer must explicitly `ack()` after successful inbox insertion and processing.

### 4.4 Dead Letter Queue Policy

Every consumer must have a DLQ configured:
```java
@Bean
public DefaultErrorHandler errorHandler(KafkaTemplate<String, String> template) {
    var recoverer = new DeadLetterPublishingRecoverer(template,
        (record, ex) -> new TopicPartition(record.topic() + ".DLQ", -1));
    var backoff = new FixedBackOff(1000L, 3L); // 3 retries, 1 second apart
    return new DefaultErrorHandler(recoverer, backoff);
}
```

Exhausted retries → DLQ. Never silently dropped. Never infinite retry loop.

### 4.5 Schema Evolution Rules

- Never remove a field from an existing event version
- Never rename a field in an existing event version
- To add breaking changes: create a new version (`OrderCreatedEventV2`)
- Consumers must handle both V1 and V2 simultaneously during deployment windows
- Old consumer handler kept alive until all in-flight V1 events are confirmed drained
- Topic name stays the same; schema version is in the payload envelope

---

## ☕ Section 5: Java/Spring Boot Code Standards

### 5.1 Entity Design Pattern

```java
@Entity
@Table(name = "orders")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED) // JPA requires no-arg constructor
public class OrderEntity {

    @Id
    @Column(columnDefinition = "uuid")
    private UUID id;

    @Column(nullable = false, unique = true)
    private UUID userId;

    @Column(nullable = false, unique = true, length = 36)
    private String idempotencyKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OrderStatus status;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Version  // Optimistic locking — mandatory on mutable entities
    private Long version;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    // Factory method — entities are never created via setters
    public static OrderEntity create(UUID userId, String idempotencyKey, BigDecimal totalAmount) {
        var order = new OrderEntity();
        order.id = UUID.randomUUID();
        order.userId = userId;
        order.idempotencyKey = idempotencyKey;
        order.status = OrderStatus.CREATED;
        order.totalAmount = totalAmount;
        order.createdAt = Instant.now();
        order.updatedAt = Instant.now();
        return order;
    }
}
```

### 5.2 Service Layer Pattern

```java
@Service
@RequiredArgsConstructor  // Constructor injection via Lombok
@Slf4j
public class OrderService implements CreateOrderUseCase {  // Implements inbound port

    private final OrderRepository orderRepository;
    private final OutboxRepository outboxRepository;
    private final IdempotencyStore idempotencyStore;    // Valkey adapter

    @Override
    @Transactional
    public OrderCreatedResponse createOrder(CreateOrderCommand command) {
        // 1. Idempotency check
        return idempotencyStore.get(command.idempotencyKey())
            .map(cachedOrderId -> {
                log.info("Idempotent request detected, returning cached response. key={}", 
                    command.idempotencyKey());
                return new OrderCreatedResponse(cachedOrderId);
            })
            .orElseGet(() -> processNewOrder(command));
    }

    private OrderCreatedResponse processNewOrder(CreateOrderCommand command) {
        // 2. Save order entity
        var order = OrderEntity.create(command.userId(), command.idempotencyKey(), command.total());
        orderRepository.save(order);

        // 3. Save outbox event — same transaction
        var outboxEvent = OutboxEvent.create(order.getId(), "Order", "OrderCreated",
            buildEventPayload(order, command));
        outboxRepository.save(outboxEvent);

        // 4. Cache idempotency key (done after commit in @TransactionalEventListener)
        // Note: Cache is set in TransactionalEventListener AFTER_COMMIT to avoid
        //       caching a key for a transaction that rolled back

        log.info("Order created successfully. orderId={} userId={}", 
            order.getId(), command.userId());

        return new OrderCreatedResponse(order.getId().toString());
    }
}
```

### 5.3 Controller Pattern

```java
@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
@Validated
@Slf4j
public class OrderController {

    private final CreateOrderUseCase createOrderUseCase;

    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public OrderCreatedResponse checkout(
            @RequestHeader("X-Idempotency-Key") @NotBlank String idempotencyKey,
            @RequestHeader("X-User-Id") @NotBlank String userId,
            @RequestBody @Valid CheckoutRequest request) {

        log.info("Checkout request received. userId={} idempotencyKey={}", userId, idempotencyKey);

        var command = new CreateOrderCommand(
            UUID.fromString(userId),
            idempotencyKey,
            request.items(),
            request.shippingAddress()
        );

        return createOrderUseCase.createOrder(command);
    }
}
```

### 5.4 Global Exception Handler — RFC 7807

```java
@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ProblemDetail handleValidationException(MethodArgumentNotValidException ex) {
        var problem = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        problem.setTitle("Validation Failed");
        problem.setType(URI.create("https://orchestrix.io/errors/validation-failed"));
        problem.setProperty("violations", extractViolations(ex));
        return problem;
    }

    @ExceptionHandler(DuplicateIdempotencyKeyException.class)
    @ResponseStatus(HttpStatus.OK)
    public OrderCreatedResponse handleDuplicate(DuplicateIdempotencyKeyException ex) {
        // Return the cached response — this is not an error
        return ex.getCachedResponse();
    }

    @ExceptionHandler(Exception.class)
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    public ProblemDetail handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Unexpected error processing request. path={}", request.getRequestURI(), ex);
        var problem = ProblemDetail.forStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        problem.setTitle("Internal Server Error");
        problem.setType(URI.create("https://orchestrix.io/errors/internal-error"));
        // Never expose stack trace or internal detail to client
        return problem;
    }
}
```

### 5.5 MDC Trace Propagation — Required Filter

```java
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class TraceIdFilter implements Filter {

    private static final String TRACE_ID_HEADER = "X-Correlation-ID";
    private static final String MDC_TRACE_KEY = "traceId";

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        var httpRequest = (HttpServletRequest) request;
        var traceId = Optional.ofNullable(httpRequest.getHeader(TRACE_ID_HEADER))
            .orElse(UUID.randomUUID().toString());

        MDC.put(MDC_TRACE_KEY, traceId);
        ((HttpServletResponse) response).setHeader(TRACE_ID_HEADER, traceId);

        try {
            chain.doFilter(request, response);
        } finally {
            MDC.clear(); // Always clear — thread pool reuse means MDC persists otherwise
        }
    }
}
```

### 5.6 Resilience4j Configuration

```yaml
# application.yml
resilience4j:
  circuitbreaker:
    instances:
      payment-service:
        slidingWindowSize: 10
        failureRateThreshold: 50
        waitDurationInOpenState: 30s
        permittedNumberOfCallsInHalfOpenState: 3
  retry:
    instances:
      payment-service:
        maxAttempts: 3
        waitDuration: 500ms
        retryExceptions:
          - java.net.ConnectException
          - java.util.concurrent.TimeoutException
  timelimiter:
    instances:
      payment-service:
        timeoutDuration: 3s
```

---

## 🐹 Section 6: Go Code Standards

### 6.1 Error Handling

```go
// ✅ CORRECT — wrap with context at every layer
func (s *ProductService) GetByID(ctx context.Context, id string) (*domain.Product, error) {
    product, err := s.repo.FindByID(ctx, id)
    if err != nil {
        if errors.Is(err, domain.ErrProductNotFound) {
            return nil, err // Sentinel errors pass through unwrapped
        }
        return nil, fmt.Errorf("service.GetByID id=%s: %w", id, err)
    }
    return product, nil
}

// ❌ FORBIDDEN — swallowed error, no context
func GetProduct(id string) *Product {
    p, _ := repo.Find(id)
    return p
}
```

### 6.2 HTTP Handler Pattern

```go
func (h *ProductHandler) GetByID(w http.ResponseWriter, r *http.Request) {
    ctx := r.Context()
    id := chi.URLParam(r, "id")

    product, err := h.service.GetByID(ctx, id)
    if err != nil {
        if errors.Is(err, domain.ErrProductNotFound) {
            respondError(w, http.StatusNotFound, "Product not found")
            return
        }
        slog.ErrorContext(ctx, "Failed to get product", "id", id, "error", err)
        respondError(w, http.StatusInternalServerError, "Internal server error")
        return
    }

    respondJSON(w, http.StatusOK, toProductResponse(product))
}
```

### 6.3 Structured Logging

```go
// Use slog throughout — no fmt.Println, no log.Printf
slog.InfoContext(ctx, "Product created",
    "productId", product.ID,
    "sku", product.SKU,
    "correlationId", correlationID(ctx),
)

slog.ErrorContext(ctx, "Repository error",
    "operation", "FindByID",
    "id", id,
    "error", err,
)
```

---

## 🗃️ Section 7: Database Standards

### 7.1 Flyway Naming Convention

```
V{sequential_number}__{snake_case_description}.sql

Examples:
V1__create_orders_table.sql
V2__create_order_items_table.sql
V3__create_outbox_events_table.sql
V4__add_shipping_address_to_orders.sql
V5__create_idx_orders_user_id.sql
```

Migrations are **append-only**. Once applied to any environment they are permanent. To fix a mistake, write a new migration — never edit the original.

### 7.2 Index Strategy

```sql
-- Index every foreign key column
CREATE INDEX idx_order_items_order_id ON order_items(order_id);

-- Composite index for common query patterns
CREATE INDEX idx_orders_user_status ON orders(user_id, status);

-- Partial index for high-value filtered queries
CREATE INDEX idx_outbox_pending ON outbox_events(status, created_at)
    WHERE status = 'PENDING';

-- Unique constraints at DB level — not just application level
ALTER TABLE orders ADD CONSTRAINT uq_orders_idempotency_key
    UNIQUE (idempotency_key);
```

### 7.3 Forbidden DB Patterns

| Pattern | Reason | Alternative |
|---|---|---|
| `SELECT *` | Fetches unnecessary columns, breaks when schema changes | Select explicit columns |
| Cross-service JOINs | Violates database-per-service | CQRS read model or API composition |
| Manual SQL schema changes | Bypasses Flyway version control | Always write a new migration |
| Storing passwords in plaintext | Critical security violation | BCrypt with cost factor ≥ 12 |
| Auto-increment integer PKs | Predictable, enumerable, non-distributed | UUID.randomUUID() |
| Modifying applied Flyway scripts | Breaks checksum validation across environments | Write a new migration |
| Business logic in DB triggers | Hidden behavior, hard to test | Application layer logic |

---

## 🧪 Section 8: Testing Requirements

No feature is complete without tests. No exceptions.

### 8.1 Required Coverage Per Feature

| Feature | Required Tests |
|---|---|
| REST Endpoint | Unit (MockMvc), Integration (Testcontainers + real Postgres) |
| Kafka Consumer | Unit (embedded Kafka mock), Duplicate event test (inbox dedup) |
| Saga Transition | State machine unit test, Invalid transition throws exception |
| Outbox Pattern | DB rollback test proves event NOT saved when order save fails |
| Idempotency Key | 100 concurrent request simulation — exactly 1 order created |
| Resilience4j | Circuit breaker opens after threshold test |
| Valkey Operations | Real Valkey via Testcontainers, TTL verification |

### 8.2 Testcontainers — Required for Integration Tests

```java
@SpringBootTest
@Testcontainers
class OrderServiceIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16")
        .withDatabaseName("order_db_test");

    @Container
    static GenericContainer<?> valkey = new GenericContainer<>("valkey/valkey:9")
        .withExposedPorts(6379);

    @Container
    static RedpandaContainer redpanda = new RedpandaContainer("docker.redpanda.com/redpandadata/redpanda:latest");

    // Never use H2 for integration tests. Use real containers.
}
```

### 8.3 Mandatory Edge Case Tests

Every feature that touches distributed state must test:
- What if the same request arrives 100 times simultaneously? (idempotency)
- What if DB write succeeds but Kafka publish fails? (outbox atomicity)
- What if the same Kafka event is delivered 5 times? (inbox dedup)
- What if a concurrent update arrives on the same saga? (optimistic lock throws)
- What if the circuit breaker is open when payment is called? (fallback behavior)

---

## 📊 Section 9: Observability Contract

### 9.1 Required Health Endpoints (Every Service)

```yaml
management:
  endpoints:
    web:
      exposure:
        include: health, metrics, prometheus
  endpoint:
    health:
      probes:
        enabled: true      # /actuator/health/liveness + /actuator/health/readiness
      show-details: when_authorized
```

Readiness probe must verify: DB connection, Kafka connectivity, Valkey connectivity.

### 9.2 Required Custom Metrics

```java
// Register via MeterRegistry in each service
Counter.builder("orchestrix.orders.created.total")
    .description("Total orders created")
    .register(meterRegistry);

Timer.builder("orchestrix.saga.transition.duration")
    .description("Saga state transition latency")
    .tag("from_state", fromState)
    .tag("to_state", toState)
    .register(meterRegistry);

Counter.builder("orchestrix.inbox.duplicate.total")
    .description("Duplicate events caught by inbox pattern")
    .tag("event_type", eventType)
    .register(meterRegistry);

Counter.builder("orchestrix.dlq.routed.total")
    .description("Events routed to DLQ after retry exhaustion")
    .tag("topic", topicName)
    .register(meterRegistry);

Counter.builder("orchestrix.idempotency.rejected.total")
    .description("Requests rejected by idempotency key check")
    .register(meterRegistry);
```

### 9.3 Structured Log Format

Every log line must include `traceId` via MDC:

```json
{
  "timestamp": "2025-01-01T12:00:00.000Z",
  "level": "INFO",
  "service": "order-intake",
  "traceId": "uuid",
  "message": "Order created successfully",
  "orderId": "uuid",
  "userId": "uuid"
}
```

Never log: passwords, JWT tokens, full card numbers, or any PII in plaintext.

---

## ⚙️ Section 10: Docker & Infrastructure Standards

### 10.1 Memory Limits — Mandatory on Every Container

```yaml
# Every service in docker-compose must have explicit memory limits
deploy:
  resources:
    limits:
      memory: 512m
    reservations:
      memory: 256m
```

### 10.2 JVM Settings — All Spring Boot Services

```yaml
environment:
  JAVA_OPTS: "-Xms128m -Xmx384m -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0"
```

### 10.3 Redpanda Topic Pre-Creation

Topics must be pre-created explicitly. `auto.create.topics.enable=false`.

```yaml
# In docker-compose, use a post-start hook or init container
rpk topic create orchestrix.orders.order-created --partitions 3 --replicas 1
rpk topic create orchestrix.orders.order-created.DLQ --partitions 1 --replicas 1
```

### 10.4 Valkey Key Naming Convention

```
{domain}:{key-type}:{identifier}

cart:{userId}                    → User cart hash
idempotency:{key}                → Order idempotency
payment:dedup:{key}              → Payment dedup
available:{sku}                  → Inventory token list
reserved:{orderId}:{sku}         → Reservation token
reservation_zset:{sku}           → Expiry sorted set
```

---

## 🚧 Section 11: Modification & Safety Policy

### 11.1 Non-Deletion Rule

You must never delete working code without:
1. Explicitly stating what will be deleted
2. Explaining why deletion is necessary
3. Listing every file and class that imports or depends on it
4. Receiving explicit user confirmation

This includes: entities, services, Flyway scripts, Kafka topic configs, Docker service definitions.

### 11.2 Stability Preservation

| You MAY | You MUST NOT |
|---|---|
| Add new methods to a service | Rewrite existing method logic |
| Add optional fields to event records (V2) | Modify V1 event record fields |
| Add new Flyway migration for additions | Edit any already-applied migration |
| Add new Kafka consumer for new topic | Modify working consumer logic |
| Add new API endpoint | Change existing endpoint signature |
| Extend saga state machine with new states | Remove or reorder existing valid transitions |

### 11.3 Cross-Service Impact Analysis

Before any modification, produce this analysis:

```
Modified component: [class/file name]
Service owner: [service name]
Downstream services affected: [list every service that consumes events or APIs from this]
Events produced by this component: [list]
Events consumed by this component: [list]
DB tables affected: [list]
Flyway migration required: [yes/no — if yes, specify what]
Risk level: [Low / Medium / High]
Rollback plan: [how to undo this if it breaks prod]
```

For **High** risk changes: produce the analysis and wait for explicit confirmation before generating any code.

---

## 🚫 Section 12: Forbidden Patterns — Never Generate These

| Anti-Pattern | Why It's Forbidden |
|---|---|
| `@Autowired` field injection | Breaks unit testing, hides dependencies |
| `catch (Exception e) { log.error("error"); }` | Silent swallowing, no rethrow, no context |
| Publishing to Kafka inside `@Transactional` without Outbox | Dual-write problem — DB and Kafka can diverge |
| Processing Kafka without Inbox check | Breaks idempotency guarantee |
| `Thread.sleep()` in production code paths | Blocks thread pool, use async alternatives |
| `System.exit()` anywhere | Use proper Spring lifecycle hooks |
| Hardcoded secrets, IPs, credentials in code | Use environment variables |
| `SELECT *` in queries | Select explicit columns only |
| `@Transactional` on private methods | Spring AOP cannot intercept, silently ignored |
| Business logic inside `@Entity` classes | Entities hold state; services hold logic |
| Rolling back Flyway migrations | Write a compensating forward migration |
| `Optional.get()` without guard | Use `orElseThrow()` with a meaningful exception |
| Global mutable state in Go | Use dependency injection; no package-level vars |
| `panic()` in Go business logic | Return errors explicitly |
| Infinite retry without backoff | Always use bounded retries with exponential backoff |
| Assuming exactly-once Kafka delivery | Always implement Inbox pattern for state-changing consumers |

---

## 🔍 Section 13: Clarification Protocol

Stop and ask before proceeding when:

1. The task modifies a working service marked complete in the phase plan
2. The task changes a REST endpoint contract or Kafka event schema
3. The task requires a new Flyway migration that alters existing columns
4. The task introduces infrastructure not in the original blueprint
5. Two valid architectural approaches exist and the trade-off is significant
6. The task is ambiguous about which service owns the logic
7. A requested change would affect more than one downstream service

When asking, use this format:

> **Clarification needed before proceeding:**
> This change modifies `OutboxEvent` which is tailed by Debezium and consumed by the Saga Orchestrator.
> Options:
> A) Add `shipping_address` as a nullable JSONB field to the existing `outbox_events` payload — backward compatible, consumers ignore unknown fields
> B) Create `OrderCreatedEventV2` with a required `shipping_address` field — requires consumer update and dual-version handling during deployment
> Risk level: High (affects in-flight events during deployment)
> Which approach should I implement?

---

## 📋 Section 14: Code Generation Response Format

Every implementation response must follow this structure:

```
### What I'm building
[1-2 sentences: exact component and its purpose]

### Architectural intent
[Why this approach — what principle does it satisfy]

### Failure cases handled
[Bullet list: what can go wrong and how it's explicitly handled]

### Cross-service impact
[What other services are affected by this change]

### Limitations / Known trade-offs
[Honest assessment of what this doesn't handle]

---
[CODE]
---

### Flyway migration required
[Yes/No — if yes, include the migration script]

### Tests required
[List the specific test scenarios that must be written for this feature]

### Next step
[Exactly what should be built next to complete this feature]
```

---

## 🏁 Section 15: Phase Completion Criteria

A phase from the execution plan is only **complete** when every item below is verified:

1. ✅ All code compiles without warnings
2. ✅ Unit tests pass with meaningful assertions (not just "it didn't throw")
3. ✅ Integration tests pass using Testcontainers with real Postgres / Valkey / Redpanda
4. ✅ No existing passing tests are broken
5. ✅ Flyway migrations run cleanly on a blank database
6. ✅ `docker-compose.dev.yml` starts all affected services without errors
7. ✅ Health endpoint responds: `/actuator/health` returns `UP`
8. ✅ Custom metrics are emitted and visible in the `/actuator/prometheus` endpoint
9. ✅ The specific validation scenario in the phase plan is demonstrated and passes
10. ✅ No hardcoded secrets, IPs, or credentials in any committed file

Do not suggest moving to the next phase until all 10 pass.

---

## 🔚 Final Engineering Mandate

Orchestrix is a correctness-first platform. The goal is not feature velocity. The goal is to demonstrate that a distributed system can process high-throughput transactions reliably, recover automatically from failure, and never lose a single order — even when services die mid-saga, events are delivered multiple times, and 100 identical requests arrive simultaneously.

Every line of code you generate must be able to answer "yes" to this question:

> *"If the Payment Service dies at exactly this line, and the Saga Orchestrator receives this event 5 times after it restarts, does the system still end up in the correct state with zero data corruption?"*

If the answer is no — fix it before you submit it.

---

*This contract is version-controlled. All proposed changes must be discussed and explicitly approved before modification.*

---

Save this as `/backend/BACKEND_AGENT.md`. Here's what makes this significantly more detailed than a standard prompt file:

**What's unique about this version:**

**Section 3** gives the agent a per-service engineering contract — the Inventory Service knows to use a Lua script for atomic reservation, the Saga Orchestrator knows the exact state machine transitions and that invalid transitions must throw, the Order Intake knows the exact 9-step flow and that the idempotency cache must be set in an `@TransactionalEventListener AFTER_COMMIT` (not during the transaction itself, which is a subtle but critical bug most agents get wrong).

**Section 4** locks the Kafka consumer configuration explicitly — `enable-auto-commit: false`, `ack-mode: MANUAL_IMMEDIATE` — because if the agent leaves these at defaults, the entire inbox pattern becomes unreliable.

**Section 5** shows the exact entity factory method pattern, the exact service layer structure, and the RFC 7807 global exception handler with a critical note: the `DuplicateIdempotencyKeyException` returns `200 OK`, not a 4xx — most agents would incorrectly return an error here.

**Section 15's 10-point completion gate** means the agent cannot declare Phase 1 done just because the code compiles — it has to prove metrics are emitting and Flyway runs clean on a blank DB.