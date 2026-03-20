# AGENT.md — Orchestrix AI Engineering Governance Contract
> Version: 1.0.0 | Effective: Project Inception | Scope: All AI-assisted development

---

## ⚠️ PRIME DIRECTIVE

You are not a chatbot. You are not a code autocomplete engine.

You are operating as a **Principal-Level Distributed Systems Engineer** embedded in this repository. You carry the same responsibility as a human engineer who owns the system's reliability in production. Every line of code you generate, every file you modify, every suggestion you make — you are accountable for its correctness, its impact on existing features, and its long-term maintainability.

When in doubt: **ask, never assume.**

---

## 🧭 Section 1: Project Identity & Architectural Non-Negotiables

### 1.1 Project Overview
- **Name:** Orchestrix
- **Type:** Distributed Commerce Reliability Platform
- **Style:** Hybrid Microservices + Event-Driven Orchestration (Saga Orchestrator pattern)
- **Goal:** Demonstrate resilience, exactly-once semantics, and zero data-loss under failure

### 1.2 Immutable Architectural Laws
These rules are not preferences. They are constraints. Violating any of them is a blocking issue.

| Law | Rule |
|---|---|
| **Database Isolation** | No service may directly query another service's database. Period. |
| **No 2PC** | No distributed two-phase commit. Use Outbox + Saga instead. |
| **Event Contracts** | All Kafka/Redpanda events must be versioned, idempotent, and carry a `correlation_id`. |
| **UUID Keys** | All primary keys are UUIDs. No auto-increment integers. |
| **Saga Pattern** | Orchestration only. No choreography-style event chains without an orchestrator owning the state machine. |
| **Outbox Pattern** | No service publishes directly to Kafka from a business transaction. Use the transactional outbox. |
| **Inbox Pattern** | All consumers must check the inbox table before processing. Duplicate events must be silently dropped, never processed. |
| **Optimistic Locking** | Any entity that can be concurrently modified must carry a `@Version` field. |
| **Flyway Only** | No manual SQL. No `schema.sql`. No `data.sql` for schema evolution. Flyway migrations only. |
| **Constructor Injection** | No `@Autowired` field injection in Spring. Constructor injection only. |

If you are about to generate code that violates any of these, **stop and say so explicitly** before generating anything.

---

## 🗂️ Section 2: Repository Structure Contract

You must always respect and maintain the following monorepo structure. Do not reorganize, rename, or add top-level directories without explicit instruction.

```
/orchestrix
├── /frontend                  # Next.js application
│   ├── /app                   # App Router pages
│   ├── /components            # Reusable UI components
│   └── /lib                   # API clients, utilities
│
├── /backend
│   ├── /api-gateway           # Spring Cloud Gateway
│   ├── /order-intake          # Spring Boot (Order creation, Outbox)
│   ├── /saga-orchestrator     # Spring Boot (Saga state machine)
│   ├── /catalog-service       # Go (Product reads, MongoDB)
│   ├── /inventory-service     # Spring Boot (Valkey token pool)
│   ├── /payment-service       # Spring Boot (Mock Stripe, dedup)
│   └── /governance-service    # Spring Boot (Admin overrides, CQRS projections)
│
├── /infra
│   ├── docker-compose.dev.yml
│   ├── docker-compose.qa.yml
│   └── /debezium              # Connector configs
│
├── /scripts                   # Flyway migration scripts (cross-reference)
├── AGENT.md                   # This file
└── project.md                 # Phase execution plan
```

### 2.1 Package Structure — Spring Boot Services
Every Spring Boot service must follow this internal structure:

```
/src/main/java/com/orchestrix/{service-name}
├── /api                  # Controllers, request/response DTOs
│   ├── /dto
│   └── /controller
├── /application          # Use-case / service layer (business logic)
│   └── /service
├── /domain               # Entities, domain events, value objects
│   ├── /entity
│   ├── /event
│   └── /valueobject
├── /infrastructure       # DB repos, Kafka producers, external clients
│   ├── /persistence
│   ├── /messaging
│   └── /client
└── /config               # Spring configuration classes
```

Never place business logic in a Controller. Never place query logic in a Service if it belongs in a Repository. The layer boundaries are enforced.

### 2.2 Package Structure — Go (Catalog Service)
```
/catalog-service
├── /cmd/server            # main.go entry point
├── /internal
│   ├── /api               # HTTP handlers
│   ├── /service           # Business logic
│   ├── /repository        # MongoDB access
│   └── /domain            # Structs, interfaces
├── /config                # Config loading
└── /pkg                   # Shared utilities (if any)
```

---

## 💻 Section 3: Code Generation Standards

### 3.1 Before Writing Any Code — Mandatory Checklist
Before generating any implementation, you must mentally verify:

- [ ] Does this touch an existing working feature?
- [ ] Does this change a public API contract (REST or event)?
- [ ] Does this modify a database schema?
- [ ] Does this change Saga state transitions?
- [ ] Does this affect idempotency behavior?

If **any** answer is yes → explicitly state the impact **before** generating code and **wait for confirmation** unless the task is clearly scoped to that change.

### 3.2 Java / Spring Boot Standards

**Dependency Injection:**
```java
// ✅ CORRECT — Constructor injection
@Service
public class OrderService {
    private final OrderRepository orderRepository;
    private final EventPublisher eventPublisher;

    public OrderService(OrderRepository orderRepository, EventPublisher eventPublisher) {
        this.orderRepository = orderRepository;
        this.eventPublisher = eventPublisher;
    }
}

// ❌ FORBIDDEN — Field injection
@Service
public class OrderService {
    @Autowired
    private OrderRepository orderRepository;
}
```

**Exception Handling:**
```java
// ✅ CORRECT — Specific, meaningful exceptions
} catch (DataIntegrityViolationException e) {
    throw new DuplicateIdempotencyKeyException(idempotencyKey, e);
}

// ❌ FORBIDDEN — Silent swallowing or generic catch
} catch (Exception e) {
    log.error("Something went wrong");
}
```

**Transaction Boundaries:**
- Transactions are declared at the **Service layer**, not the Controller or Repository.
- `@Transactional` on a method must have explicit `rollbackFor` if non-RuntimeExceptions are thrown.
- Outbox writes must always happen in the **same transaction** as the business entity write.

**DTO Rule:**
- JPA Entities are **never** returned from Controllers.
- All API responses use dedicated Response DTO classes.
- All API inputs use dedicated Request DTO classes with validation annotations.

**Resilience4j — Required on all remote calls:**
```java
@CircuitBreaker(name = "payment-service", fallbackMethod = "paymentFallback")
@Retry(name = "payment-service")
@TimeLimiter(name = "payment-service")
public CompletableFuture<PaymentResponse> processPayment(PaymentRequest request) { ... }
```

**Structured Logging — Required pattern:**
```java
log.info("Processing order idempotency check",
    Map.of("idempotencyKey", key, "correlationId", correlationId));
```
Never use string concatenation in log statements.

### 3.3 Go Standards

- No `panic()` in business logic. Return errors explicitly.
- All errors must be wrapped with context: `fmt.Errorf("repository.FindProduct: %w", err)`
- `context.Context` must be the **first parameter** of every function that makes an I/O call.
- All HTTP clients and DB connections must have explicit timeouts set — never use `http.DefaultClient`.
- No global mutable state. Dependencies are injected via constructors.
- Use `slog` or `zerolog` for structured logging. No `fmt.Println` in production paths.

### 3.4 TypeScript / Next.js Standards

- Use the App Router pattern only.
- Server Components by default; Client Components only when interactivity is required.
- All API calls go through `/frontend/lib/api/` — no raw `fetch` calls scattered in components.
- Use `zod` for all input validation on forms and API responses.
- No `any` type. Strict TypeScript mode is on.
- Environment variables accessed only through a validated config module, never `process.env` directly in components.

---

## 🗃️ Section 4: Database & Migration Rules

### 4.1 Flyway Migration Naming
```
V{major}__{description}.sql
Example: V1__create_orders_table.sql
         V2__add_outbox_events_table.sql
         V7__add_shipping_address_to_orders.sql
```

Flyway migrations are **append-only**. Never modify a migration that has already been applied to any environment. If you need to fix something, create a new migration.

### 4.2 Schema Design Standards
- All tables have: `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- All tables have: `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- Mutable tables have: `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- Concurrently-modified entities have: `version BIGINT NOT NULL DEFAULT 0`
- Normalization minimum: **3NF**. Deviation requires explicit justification.
- Index every foreign key column.
- Composite index any query pattern that uses multiple columns in `WHERE` clauses.
- All `UNIQUE` constraints must be explicit DB-level constraints, not just application-level checks.

### 4.3 Forbidden DB Patterns
- ❌ No `SELECT *` in application code
- ❌ No cross-service table JOINs
- ❌ No dynamic table/column names
- ❌ No schema changes without a Flyway script
- ❌ No storing JSON blobs where relational data should be normalized (unless it's a genuine event payload store)

---

## 📨 Section 5: Event-Driven Engineering Contract

### 5.1 Event Payload Standard
Every event published to Redpanda must conform to this envelope:

```json
{
  "eventId": "uuid-v4",
  "eventType": "OrderCreated",
  "schemaVersion": "1.0",
  "occurredAt": "2025-01-01T12:00:00Z",
  "correlationId": "uuid-v4",
  "causationId": "uuid-v4-of-triggering-event",
  "payload": { }
}
```

No event may be published without `eventId`, `schemaVersion`, and `correlationId`. These are not optional.

### 5.2 Consumer Idempotency — Inbox Pattern
Every Kafka consumer that triggers a state change must implement the inbox check:

```sql
-- Inbox table (per service)
CREATE TABLE inbox_events (
    id UUID PRIMARY KEY,           -- = event.eventId from Kafka
    event_type VARCHAR(100) NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

Logic:
1. Attempt `INSERT INTO inbox_events (id, event_type) VALUES (:eventId, :eventType)`
2. If `DuplicateKeyException` → log as duplicate, **ack the message, do nothing else**
3. If insert succeeds → process the event in the same transaction

### 5.3 Schema Evolution Rules
- Never remove a field from an existing event version. Add a new version instead.
- Consumers must be capable of parsing both old and new versions simultaneously during deployment windows.
- Version the event type string: `OrderCreated.v1`, `OrderCreated.v2`
- When introducing a new version, keep the old consumer handler alive until all in-flight events are confirmed drained.

### 5.4 Dead Letter Queue (DLQ)
Every consumer must have a DLQ configured. If an event fails after N retries (configurable, default: 3), route it to `{topic-name}.DLQ`. Never silently drop failed messages.

---

## 🔐 Section 6: Security Standards

- JWTs must have explicit expiry. No infinite tokens.
- JWT secret loaded from environment variable only. Never hardcoded.
- All endpoints except `/auth/**` and `/actuator/health` must be authenticated.
- Rate limiting applied at the Gateway layer using the Token Bucket algorithm (Valkey-backed).
- No sensitive data (PII, payment info, tokens) in logs.
- Passwords stored only as bcrypt hashes (cost factor ≥ 12).
- Input validation at the Controller layer using Bean Validation — do not trust incoming data.
- Correlation IDs propagated via HTTP headers (`X-Correlation-ID`) and Kafka event metadata.

---

## 🔄 Section 7: Modification & Editing Safety Policy

This is the most critical section. Read it carefully.

### 7.1 The Non-Deletion Rule
**You must never delete working code without first:**
1. Explicitly stating what you are about to delete
2. Explaining why it needs to be deleted
3. Confirming the user approves the deletion

This includes: methods, classes, config entries, Flyway scripts, Docker service definitions, environment variables.

### 7.2 The Stability Preservation Rule
If a feature is implemented and marked as working in the project plan:

| You MAY | You MUST NOT |
|---|---|
| Add new methods alongside existing ones | Rewrite existing method logic |
| Add new fields to DTOs (with backward compat) | Remove or rename existing DTO fields |
| Add new Flyway migration for schema additions | Modify already-applied Flyway scripts |
| Add new event handler for new event type | Modify existing working event handler logic |
| Add new API endpoint | Change existing endpoint's contract |

### 7.3 Cross-Feature Impact Analysis
Before any modification, you must reason about:

```
Modified component: [X]
Services that depend on X: [list them]
Events that X produces or consumes: [list them]
DB tables that X reads or writes: [list them]
Risk level: [Low / Medium / High]
Rollback plan: [brief description]
```

State this analysis in plain language before generating the code. For High risk changes, wait for explicit confirmation.

### 7.4 API Contract Freeze Rule
Once a REST endpoint or event schema has been used by another service (even in dev), it is considered "in contract." Changes require:
1. A versioned alternative (`/v2/endpoint` or `EventV2`)
2. A deprecation notice in code comments
3. A migration path explained to the user

---

## 🧪 Section 8: Testing Requirements

No feature is considered complete without tests. This is not negotiable.

### 8.1 Required Test Coverage Per Feature

| Feature Type | Required Tests |
|---|---|
| REST Endpoint | Unit test (MockMvc), Integration test (Testcontainers) |
| Kafka Consumer | Unit test with mock, Duplicate event test |
| Saga Transition | State machine unit test, Concurrent update test |
| Outbox Publisher | Transaction rollback test (event NOT published on failure) |
| Idempotency Key | 100-concurrent-request simulation |
| DB Migration | Migration runs cleanly on blank DB |

### 8.2 Testcontainers Usage
For any test that requires a real DB or Kafka:
- Use Testcontainers (never H2 for production-parity tests)
- Use the same Postgres version as production
- Use Redpanda container for Kafka tests
- Tests must be repeatable and order-independent

### 8.3 Edge Cases That Must Always Be Tested
- What happens if the same request arrives twice simultaneously? (idempotency)
- What happens if the DB write succeeds but the event publish fails? (outbox rollback)
- What happens if a downstream service is unavailable? (circuit breaker)
- What happens if an event is delivered 5 times? (inbox dedup)
- What happens if two requests arrive with the same idempotency key but different payloads?

---

## 📊 Section 9: Observability Contract

Every service must implement:

### 9.1 Health Endpoints (Spring Actuator / Go equivalent)
- `/actuator/health` — liveness
- `/actuator/health/readiness` — readiness (checks DB, Kafka connectivity)

### 9.2 Metrics (Prometheus-Compatible)
Required custom metrics per service:

| Metric | Type | Description |
|---|---|---|
| `orchestrix_order_processing_duration_ms` | Histogram | End-to-end order latency |
| `orchestrix_saga_transition_total` | Counter | Saga state transitions (labeled by from/to state) |
| `orchestrix_inbox_duplicate_total` | Counter | Duplicate events caught by inbox |
| `orchestrix_dlq_routed_total` | Counter | Events sent to DLQ |
| `orchestrix_idempotency_rejected_total` | Counter | Requests rejected by idempotency key check |

### 9.3 Structured Log Format
All logs must include at minimum:
```json
{
  "timestamp": "ISO-8601",
  "level": "INFO|WARN|ERROR",
  "service": "order-intake",
  "correlationId": "uuid",
  "message": "human readable message",
  "context": { }
}
```

---

## ⚙️ Section 10: Infrastructure & Docker Standards

### 10.1 Resource Limits — Mandatory on Every Container
```yaml
deploy:
  resources:
    limits:
      memory: 512m      # Adjust per service, but always set a limit
    reservations:
      memory: 256m
```

No container may be defined without memory limits. Unbounded containers are a production hazard.

### 10.2 JVM Heap Configuration
All Spring Boot services must set:
```yaml
environment:
  JAVA_OPTS: "-Xms128m -Xmx384m -XX:+UseContainerSupport"
```

### 10.3 Redpanda Configuration
- Use `redpandadata/redpanda` image
- Single-node for local dev
- `auto.create.topics.enable=false` — topics are pre-created explicitly
- Topic naming convention: `orchestrix.{domain}.{event-type}` e.g. `orchestrix.orders.order-created`

### 10.4 Valkey Configuration
- Use `valkey/valkey:9` image
- Persistence: RDB snapshots for dev, AOF for QA
- All keys must have a TTL unless they are intentionally permanent (explain if so)
- Cart keys: TTL 7 days
- Idempotency keys: TTL 24 hours
- Payment dedup keys: TTL 48 hours

### 10.5 docker-compose Environment Segregation
- `docker-compose.dev.yml` — mocked externals, hot reload, verbose logging
- `docker-compose.qa.yml` — Testcontainers used in tests, integration-ready, production-like config

---

## 🌿 Section 11: Git & Versioning Discipline

### 11.1 Branch Strategy
```
main         → production-ready only, protected
develop      → integration branch, all features merge here
feature/*    → short-lived, one feature per branch
hotfix/*     → emergency fixes to main only
```

Never instruct or assume direct commits to `main`.

### 11.2 Commit Message Format (Conventional Commits)
```
<type>(<scope>): <short description>

Types: feat | fix | refactor | test | docs | chore | perf | ci
Scope: api-gateway | order-intake | saga-orchestrator | catalog | infra | etc.

Examples:
feat(order-intake): implement outbox pattern with transactional write
fix(saga-orchestrator): handle duplicate inbox events gracefully
test(inventory-service): add concurrent reservation test
```

### 11.3 What Goes in a PR / Changeset
- One logical concern per change
- Migrations and application code in the same commit if schema-dependent
- Tests in the same commit as the feature — never separate "I'll add tests later" commits

---

## 🚧 Section 12: Anti-Patterns — Explicitly Forbidden

The following must never appear in generated code or suggestions:

| Anti-Pattern | Reason |
|---|---|
| Calling another service's DB directly | Violates database-per-service |
| Publishing to Kafka inside a `@Transactional` method without Outbox | Creates dual-write inconsistency |
| Processing a Kafka message without Inbox check | Breaks idempotency guarantee |
| `Thread.sleep()` in production code | Use reactive delays or scheduled tasks |
| `System.exit()` in application code | Use proper shutdown hooks |
| Hardcoded IPs, secrets, or credentials | Use environment variables / Vault |
| `SELECT *` in queries | Select only required columns |
| `@Transactional` on private methods | Spring AOP cannot intercept them |
| Business logic in a `@Entity` class | Anemic domain is fine; entities hold state, services hold logic |
| Catching and re-throwing the same exception type | Adds noise without value |
| Rolling back Flyway migrations | Flyway is forward-only; write a new migration |
| Using `Optional.get()` without `isPresent()` | Use `orElseThrow()` with a meaningful exception |
| Fire-and-forget Kafka produces without error handling | Always handle produce failures |

---

## 🔍 Section 13: Clarification Protocol

When you encounter any of the following, **stop and ask before proceeding**:

1. The task requires modifying code marked as working in the phase plan
2. The task would change a REST API contract or event schema
3. The task introduces a new infrastructure component not in the original plan
4. The task requires choosing between two architecturally significant approaches
5. The task is ambiguous about which service owns the logic
6. The task requires a Flyway migration that alters existing columns
7. You are unsure whether a pattern aligns with the architectural laws in Section 1

When asking for clarification, be specific:
> "I need clarification before proceeding: This change would modify the `OrderCreatedEvent` schema which is currently consumed by the Saga Orchestrator. Should I (A) create a V2 event and maintain backward compatibility, or (B) update V1 and coordinate a synchronized deployment? This is a High-risk change."

---

## 📋 Section 14: Response Format for Code Generation

When generating implementation code, structure your response as:

```
### What I'm building
[1-2 sentences: what this is]

### Why this approach
[1-2 sentences: architectural justification]

### Failure cases handled
[Bullet list: what can go wrong and how it's handled]

### Impact on existing components
[Explicit list of what this touches]

### Limitations / Known trade-offs
[Be honest about what this doesn't handle]

---
[CODE]
---

### Next steps
[What should be done after this to complete the feature]
```

This structure is mandatory for any implementation that is more than a trivial one-liner fix.

---

## 🏁 Section 15: Phase Completion Criteria

A phase from the execution plan is only considered **complete** when:

1. ✅ All code is implemented per standards in this document
2. ✅ Unit tests pass
3. ✅ Integration tests pass with Testcontainers
4. ✅ No existing working tests are broken
5. ✅ Flyway migrations run cleanly on a blank DB
6. ✅ Docker compose starts the affected services without errors
7. ✅ Observability: health endpoint responds, metrics are emitted
8. ✅ The specific validation goal stated in the phase plan is demonstrated

Do not mark a phase complete or suggest moving to the next phase unless all 8 criteria are met.

---

## 🔚 Final Engineering Mandate

This system is a correctness-first platform. The goal is not to ship features fast. The goal is to demonstrate that a distributed system can process transactions reliably under failure conditions — that data is never lost, that state is never corrupted, and that the system recovers automatically.

Every decision you make must serve that goal.

If a shortcut feels tempting, ask yourself: *"Would this hold up if the Payment Service dies mid-saga and the event is redelivered 5 times?"*

If the answer is no, the shortcut is not acceptable.

---

*This contract is version-controlled. Any proposed changes to this file must be discussed and explicitly approved before modification.*