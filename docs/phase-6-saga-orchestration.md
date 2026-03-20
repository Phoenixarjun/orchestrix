# Orchestrix Phase 6: Saga Orchestration, Distributed Checkout, and Enterprise Hardening

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [API Gateway Security Layer](#3-api-gateway-security-layer)
4. [Order Service - Distributed Cart Management](#4-order-service---distributed-cart-management)
5. [Saga Orchestrator - The State Machine](#5-saga-orchestrator---the-state-machine)
6. [Inventory Service - Stock Reservation & Compensation](#6-inventory-service---stock-reservation--compensation)
7. [Transactional Outbox Pattern](#7-transactional-outbox-pattern)
8. [Idempotency Guards](#8-idempotency-guards)
9. [Distributed Tracing & Observability](#9-distributed-tracing--observability)
10. [Complete Happy Path Flow](#10-complete-happy-path-flow)
11. [Failure Scenarios & Compensation Flows](#11-failure-scenarios--compensation-flows)
12. [File Inventory](#12-file-inventory)
13. [Database Schema Changes](#13-database-schema-changes)
14. [Kafka Topics Reference](#14-kafka-topics-reference)

---

## 1. Executive Summary

### 1.1 Phase 6 Objectives

Phase 6 transformed Orchestrix from a collection of isolated CRUD microservices into a **highly resilient, event-driven distributed system** capable of handling complex multi-service transactions while maintaining data consistency across PostgreSQL, Redis, and Kafka.

**Primary Objectives Achieved:**

| Objective | Solution | Impact |
|-----------|----------|--------|
| Secure distributed checkout | Saga Orchestrator with orchestrated state machine | Eliminates race conditions and inconsistent state |
| High-performance cart storage | Redis-based cart with TTL management | Sub-millisecond cart operations |
| Dual-write prevention | Transactional Outbox Pattern | Eliminates Kafka/DB desynchronization |
| At-least-once delivery safety | Idempotency AOP Aspects | Prevents duplicate processing from Kafka retries |
| Memory-efficient timeout handling | Database-level filtering with JPA | Prevents OOM in high-volume scenarios |
| Zero-trust security | JWT verification + header stripping at Gateway | Eliminates header spoofing attacks |
| Cart persistence across sessions | Redis with TTL (7 days guests, 30 days users) | UX improvement without DB overhead |

### 1.2 Key Design Patterns Applied

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DESIGN PATTERNS IN PHASE 6                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────┐    ┌──────────────────┐    ┌────────────────────┐     │
│  │  SAGA PATTERN   │    │  OUTBOX PATTERN  │    │  IDEMPOTENCY GUARD │     │
│  │  (Orchestrated) │    │  (Transactional)  │    │  (AOP-Based)      │     │
│  ├─────────────────┤    ├──────────────────┤    ├────────────────────┤     │
│  │ • State Machine │    │ • Dual-write     │    │ • Unique constraint│     │
│  │ • Compensation  │    │   elimination    │    │ • Skip duplicate   │     │
│  │ • Timeout       │    │ • At-least-once  │    │ • Graceful bypass  │     │
│  │   sweeper       │    │ • Relay worker   │    │                   │     │
│  └─────────────────┘    └──────────────────┘    └────────────────────┘     │
│                                                                             │
│  ┌─────────────────┐    ┌──────────────────┐    ┌────────────────────┐     │
│  │  CQRS /         │    │  OPTIMISTIC      │    │  PESSIMISTIC       │     │
│  │  MATERIALIZED   │    │  LOCKING         │    │  LOCKING           │     │
│  │  VIEW           │    │  (@Version)      │    │  (@PESSIMISTIC)    │     │
│  ├─────────────────┤    ├──────────────────┤    ├────────────────────┤     │
│  │ • Product ref   │    │ • Concurrent     │    │ • Wallet double-   │     │
│  │   table sync    │    │   saga updates  │    │   spend prevention │     │
│  │ • Event-driven  │    │ • Retry with    │    │ • Row-level DB     │     │
│  │   via Kafka     │    │   backoff       │    │   locks            │     │
│  └─────────────────┘    └──────────────────┘    └────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.3 Service Topology

```
                                    ┌─────────────────────────────────────────┐
                                    │            KAFKA CLUSTER                │
                                    │  ┌─────────────────────────────────────┐ │
                                    │  │ Topics:                             │ │
                                    │  │  • order-events                     │ │
                                    │  │  • inventory-commands               │ │
                                    │  │  • inventory-events                  │ │
                                    │  │  • inventory-rollbacks              │ │
                                    │  │  • product-events                    │ │
                                    │  │  • saga-results                     │ │
                                    │  │  • compensation-events               │ │
                                    │  └─────────────────────────────────────┘ │
                                    └─────────────────────────────────────────┘
                                                       ▲
                                                       │ publishes
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                           ORCHESTRIX BACKEND                                       │
│                                                                                                    │
│    ┌───────────────┐         ┌─────────────────┐         ┌──────────────────────┐                │
│    │  API Gateway  │────────▶│  Order Service  │────────▶│  Saga Orchestrator   │                │
│    │               │         │                 │         │                      │                │
│    │ • JWT Verify  │         │ • Redis Cart    │         │ • State Machine      │                │
│    │ • Header Strip│         │ • Outbox Writer │         │ • Outbox Writer      │                │
│    │ • Route to Svc│         │ • Order CRUD    │         │ • Idempotency Guard  │                │
│    └───────────────┘         └─────────────────┘         └──────────────────────┘                │
│            │                         │                            │                              │
│            │                         │                            │                              │
│            │                         ▼                            │                              │
│            │               ┌─────────────────┐                   │                              │
│            │               │     Redis       │                   │                              │
│            │               │                 │                   │                              │
│            │               │ • cart:{id}     │                   │                              │
│            │               │   Hash<productId│                   │                              │
│            │               │   , qty>         │                   │                              │
│            │               └─────────────────┘                   │                              │
│            │                         │                            │                              │
│            │                         └─────────┬────────────────────┘                              │
│            │                               ▲      │                                             │
│            │                               │      ▼                                             │
│            │                         ┌─────────────────┐                                         │
│            │                         │    PostgreSQL   │                                         │
│            │                         │                 │                                         │
│            │                         │ • orders        │                                         │
│            │                         │ • outbox_events │◀──────────────────────────────┐         │
│            │                         │ • order_items   │                                 │         │
│            │                         │ • product_ref   │                                 │         │
│            │                         └─────────────────┘                                 │         │
│            │                                   │                                         │         │
│            └───────────────────────────────────┼─────────────────────────────────────────┘         │
│                                                │                                                     │
│                                     ┌──────────┴──────────┐                                         │
│                                     │                     │                                          │
│                                     ▼                     ▼                                          │
│                          ┌─────────────────┐    ┌─────────────────┐                                  │
│                          │ Inventory Svc   │    │ Payment Svc     │                                  │
│                          │                 │    │                 │                                  │
│                          │ • Stock Reserve │    │ • Wallet Ops    │                                  │
│                          │ • Outbox Writer │    │ • Ledger Entry  │                                  │
│                          │ • Idempotency   │    │                 │                                  │
│                          └─────────────────┘    └─────────────────┘                                  │
│                                                                                                       │
└───────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Architecture Overview

### 2.1 The Saga Pattern in Orchestrix

Orchestrix implements an **Orchestrated Saga Pattern** where a centralized Saga Orchestrator service manages the state machine and coordinates distributed transactions across Order, Inventory, and Payment services.

**Why Orchestrated vs. Choreographed?**

| Aspect | Orchestrated Saga | Choreographed Saga |
|--------|-------------------|-------------------|
| Coupling | Loose - services only know about orchestrator | Tight - services know about each other's events |
| Visibility | Centralized - one place to see all states | Distributed - must trace across services |
| Complexity | Lower per-service logic | Higher per-service logic |
| Failure Handling | Centralized compensation | Each service must handle failures |
| **Choice in Phase 6** | **Selected** - better for complex checkout | Not selected |

### 2.2 State Machine Diagram

```
                                    ┌─────────────────────────────────────────────┐
                                    │            SAGA STATE MACHINE               │
                                    │                                             │
                                    │                                             │
                                    ▼                                             │
                            ┌───────────────┐                                     │
                            │   STARTED    │                                     │
                            │  (Created)   │                                     │
                            └───────┬───────┘                                     │
                                    │                                             │
                          OrderCreated│Event                                      │
                                    │                                             │
                                    ▼                                             │
                            ┌───────────────┐                                     │
                            │PENDING_       │─────────────────────┐               │
                            │INVENTORY      │                     │               │
                            └───────┬───────┘                     │               │
                                    │                             │               │
                        Inventory   │  Inventory                  │ Inventory     │
                        Reserved    │  Failed                     │ Released      │
                        Event       │  Event                      │ (Compensate)  │
                                    │                             │               │
                    ┌───────────────┼───────┐         ┌───────────┴───────────┐  │
                    │               │       │         │                       │  │
                    ▼               │       │         │                       ▼  │
            ┌───────────────┐       │       │         │             ┌───────────────────┐
            │ PENDING_      │       │       │         │             │INVENTORY_         │
            │ PAYMENT       │       │       │         │             │RESERVATION_FAILED │
            └───────┬───────┘       │       │         │             └───────────────────┘
                    │               │       │         │                  │
        Payment     │  Payment      │       │         │                  │ Terminal State:
        Processed    │  Failed       │       │         │                  │ Order cancelled,
        Event        │  Event        │       │         │                  │ no compensation
                    │               │       │         │                  │ needed
                    │               │       │         │                  │
                    ▼               │       │         │                  │
            ┌───────────────┐       │       │         │                  │
            │  COMPLETED     │       │       │         │                  │
            │  (Terminal)   │       │       │         │                  │
            └───────────────┘       │       │         │                  │
                                    │       │         │                  │
                                    │       │         │                  │
                                    ▼       │         │                  │
                            ┌───────────────┐       │                  │
                            │  PAYMENT_     │       │                  │
                            │  FAILED       │       │                  │
                            └───────┬───────┘       │                  │
                                    │               │                  │
                        Compensation│ Event         │                  │
                        Sent        │               │                  │
                                    ▼               │                  │
                            ┌───────────────┐       │                  │
                            │COMPENSATING_  │       │                  │
                            │INVENTORY      │       │                  │
                            └───────┬───────┘       │                  │
                                    │               │                  │
                    Compensation    │  Compensation  │                  │
                    Complete        │  Failed        │                  │
                                    │               │                  │
                                    ▼               │                  │
                            ┌───────────────┐       │                  │
                            │  COMPENSATED  │       │                  │
                            │  (Terminal)   │       │                  │
                            └───────────────┘       │                  │
                                                    │                  │
                                                    ▼                  ▼
                                            ┌───────────────────┐ ┌─────────────────────┐
                                            │COMPENSATION_      │ │      TIMEOUT         │
                                            │FAILED             │ │     (Terminal)        │
                                            │(Manual Intervent)│ │  (5-min sweeper)     │
                                            └───────────────────┘ └─────────────────────┘
```

### 2.3 Kafka Topics and Event Flow

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              KAFKA EVENT FLOW                                          │
│                                                                                        │
│  Order Svc          Saga Orchestrator        Inventory Svc         Payment Svc         │
│  ─────────          ─────────────────        ─────────────        ───────────        │
│      │                     │                       │                     │          │
│      │   ORDER_CREATED     │                       │                     │          │
│      │────────────────────▶│                       │                     │          │
│      │                     │                       │                     │          │
│      │                     │   RESERVE_INVENTORY    │                     │          │
│      │                     │──────────────────────▶│                     │          │
│      │                     │                       │                     │          │
│      │                     │  INVENTORY_RESERVED   │                     │          │
│      │                     │◀──────────────────────│                     │          │
│      │                     │                       │                     │          │
│      │                     │   PROCESS_PAYMENT     │                     │          │
│      │                     │───────────────────────────────────────────▶│          │
│      │                     │                       │                     │          │
│      │                     │  PAYMENT_PROCESSED    │                     │          │
│      │                     │◀────────────────────────────────────────────│          │
│      │                     │                       │                     │          │
│      │    SAGA_COMPLETED   │                       │                     │          │
│      │◀────────────────────│                       │                     │          │
│      │                     │                       │                     │          │
│      │                     │                       │                     │          │
│      │                     │   RELEASE_INVENTORY  │                     │          │
│      │                     │ (on payment failure) │                     │          │
│      │                     │──────────────────────▶│                     │          │
│      │                     │                       │                     │          │
│      └─────────────────────┴───────────────────────┴─────────────────────┘          │
│                                                                                        │
│  Topics:                                                                              │
│  • order-events          → order-service listens                                      │
│  • inventory-commands   → inventory-service listens                                  │
│  • inventory-events     → saga-orchestrator listens                                  │
│  • inventory-rollbacks  → inventory-service listens (compensation)                   │
│  • saga-results         → order-service listens                                       │
│  • compensation-events  → saga-orchestrator listens                                  │
│  • product-events       → order-service listens (for product_ref sync)               │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. API Gateway Security Layer

### 3.1 JwtAuthenticationFilter - Zero Trust Header Injection

**File:** `api-gateway/src/main/java/com/orchestrix/api_gateway/filter/JwtAuthenticationFilter.java`

**Security Model:**

The API Gateway implements a **Zero Trust Security Model**. It never trusts any identity-related headers sent by the client and always cryptographically verifies the JWT before propagating identity information downstream.

**Key Security Features:**

```java
// Line 44-50: ZERO TRUST - Strip fake headers first
ServerWebExchange mutatedExchange = exchange.mutate()
        .request(r -> r.headers(headers -> {
            headers.remove("X-User-Role");
            headers.remove("X-User-Id"); // <-- Prevents header spoofing
        }))
        .build();
```

**Security Flow:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    JWT AUTHENTICATION FILTER FLOW                            │
│                                                                             │
│  Client Request                                                             │
│  ─────────────                                                             │
│  Headers:                                                                   │
│    Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...                             │
│    X-User-Id: FAKE_ID  ◄─── Malicious header attempt                        │
│    X-User-Role: ROLE_ADMIN ◄─── Malicious header attempt                     │
│                                                                             │
│              │                                                              │
│              ▼                                                              │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │ STEP 1: STRIP ALL IDENTITY HEADERS                                    │ │
│  │                                                                        │ │
│  │ mutatedExchange.mutate()                                              │ │
│  │     .request(r -> {                                                   │ │
│  │         headers.remove("X-User-Role");                               │ │
│  │         headers.remove("X-User-Id");                                  │ │
│  │     })                                                                 │ │
│  └───────────────────────────────────────────────────────────────────────┘ │
│                              │                                              │
│                              ▼                                              │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │ STEP 2: CRYPTOGRAPHICALLY VERIFY JWT                                  │ │
│  │                                                                        │ │
│  │ Claims claims = Jwts.parser()                                         │ │
│  │     .verifyWith(getSigningKey())  // Uses env var secret              │ │
│  │     .build()                                                         │ │
│  │     .parseSignedClaims(token)                                          │ │
│  │     .getPayload();                                                    │ │
│  └───────────────────────────────────────────────────────────────────────┘ │
│                              │                                              │
│                              ▼                                              │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │ STEP 3: EXTRACT AND RE-INJECT TRUSTED HEADERS                         │ │
│  │                                                                        │ │
│  │ String userId = claims.getSubject();  // UUID from 'sub' claim       │ │
│  │ String role = claims.get("role", String.class);                      │ │
│  │                                                                        │ │
│  │ mutatedExchange = mutatedExchange.mutate()                            │ │
│  │     .request(r -> r.headers(headers -> {                              │ │
│  │         headers.add("X-User-Id", userId);  // ONLY from verified JWT  │ │
│  │         headers.add("X-User-Role", role);                             │ │
│  │     }))                                                               │ │
│  └───────────────────────────────────────────────────────────────────────┘ │
│                              │                                              │
│                              ▼                                              │
│  Downstream Services                                                        │
│  ───────────────────                                                        │
│  Headers (Trusted):                                                         │
│    X-User-Id: REAL_UUID ◄─── From JWT, not client                          │
│    X-User-Role: ROLE_USER ◄─── From JWT, not client                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Public Endpoints Configuration:**

```java
private static final List<String> PUBLIC_GET_ENDPOINTS = List.of(
        "/api/products",   // Anyone can browse
        "/api/inventory"   // Anyone can check stock
);

private static final List<String> PUBLIC_POST_ENDPOINTS = List.of(
        "/api/auth/login",     // Authentication
        "/api/auth/register"   // Registration
);
```

**JWT Secret Enforcement:**

```java
@Value("${application.security.jwt.secret-key}")
private String secretKey;  // Application FAILS FAST on startup if missing
```

### 3.2 GlobalExceptionHandler - WebFlux Compatibility

**File:** `api-gateway/src/main/java/com/orchestrix/api_gateway/exception/GlobalExceptionHandler.java`

**Critical Fix:** Previous implementation used `HttpServletRequest` which caused `IllegalStateException` crashes in the Netty/Reactor environment. Refactored to use `ServerWebExchange`.

```java
// BEFORE (BROKEN IN WEBFLUX):
public ResponseEntity<?> handle(Exception ex, HttpServletRequest request) {
    String path = request.getRequestURI(); // Throws IllegalStateException in WebFlux!
}

// AFTER (WEBFLUX-COMPATIBLE):
public ResponseEntity<Map<String, Object>> handleGenericException(
        Exception ex, ServerWebExchange exchange) {
    String path = exchange != null ? exchange.getRequest().getURI().getPath() : "unknown";
    // Safe access to request information in reactive environment
}
```

**Exception Handling Strategy:**

| Exception Type | HTTP Status | Message | Path Logged |
|----------------|-------------|---------|-------------|
| `ConnectException` | 503 SERVICE_UNAVAILABLE | Downstream service unreachable | ✓ |
| `ResourceAccessException` | 503 SERVICE_UNAVAILABLE | Connection failed | ✓ |
| Generic Exception | 500 INTERNAL_SERVER_ERROR | Unexpected gateway error | ✓ (full stack trace) |

### 3.3 GatewayConfig - Route Externalization

**File:** `api-gateway/src/main/java/com/orchestrix/api_gateway/config/GatewayConfig.java`

**Scalability Fix:** Removed hardcoded `http://localhost:900x` URIs. Routes now use `@Value` injection from `application.yml`.

```java
// BEFORE (HARD-CODED - NOT SCALABLE):
.route("discovery-service", r -> r.path("/api/products/**")
        .uri("http://localhost:9001"))  // Won't work in Kubernetes/Docker Compose

// AFTER (ENVIRONMENT-INJECTED - SCALABLE):
@Value("${services.catalog.url}")
private String catalogServiceUrl;

.route("catalog-service", r -> r.path("/api/products/**")
        .uri(catalogServiceUrl))  // Injected from Kubernetes Service DNS or env
```

**Route Mapping:**

| Route ID | Path Pattern | Target Service | Notes |
|----------|--------------|----------------|-------|
| `auth-service` | `/api/auth/**` | Auth Service | Login, Register |
| `catalog-service` | `/api/products/**` | Catalog Service | Product browsing |
| `user-service` | `/api/users/**` | User Service | Profile, Addresses |
| `cart-service` | `/api/cart/**` | Order Service | Cart operations |
| `order-service` | `/api/orders/**` | Order Service | Checkout, Orders |
| `payment-service` | `/api/wallets/**` | Payment Service | Wallets, Payments |
| `inventory-service` | `/api/inventory/**` | Inventory Service | Stock queries |

---

## 4. Order Service - Distributed Cart Management

### 4.1 Redis-Based Cart Architecture

**File:** `order-service/src/main/java/com/orchestrix/order_service/infrastructure/repository/redis/RedisCartRepository.java`

**Architecture Decision:** Redis only stores `{ productId, quantity }`. The frontend is responsible for "Cart Enrichment" (fetching names/prices from the Catalog Service) to ensure prices are never stale.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        REDIS CART DATA STRUCTURE                             │
│                                                                             │
│  Key Pattern:                                                               │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │  cart:user:{userId}     ──►  For authenticated users (30-day TTL)     │  │
│  │  cart:guest:{guestId}   ──►  For anonymous users (7-day TTL)         │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  Hash Structure (Example for user:123):                                     │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │  Key: cart:user:123                                                   │  │
│  │  ┌────────────────┬────────────┐                                       │  │
│  │  │    Field       │   Value    │                                       │  │
│  │  ├────────────────┼────────────┤                                       │  │
│  │  │ product:abc123 │     2      │  ← 2x Product ABC-123                │  │
│  │  │ product:def456 │     1      │  ← 1x Product DEF-456                │  │
│  │  │ product:ghi789 │     3      │  ← 3x Product GHI-789                │  │
│  │  └────────────────┴────────────┘                                       │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│  Operations:                                                               │
│  • HSET cart:user:123 product:abc123 2     → Set quantity                 │
│  • HINCRBY cart:user:123 product:abc123 1 → Increment quantity            │
│  • HDEL cart:user:123 product:abc123     → Remove item                   │
│  • HGETALL cart:user:123                 → Get all items                  │
│  • DEL cart:user:123                      → Clear cart                    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

**TTL Management:**

```java
private static final Duration GUEST_TTL = Duration.ofDays(7);   // Short for anonymous
private static final Duration USER_TTL = Duration.ofDays(30);   // Longer for customers

private void refreshTtl(String cartId, String key) {
    Duration ttl = cartId.startsWith("guest:") ? GUEST_TTL : USER_TTL;
    redisTemplate.expire(key, ttl);
}
```

### 4.2 Cart Controller Endpoints

**File:** `order-service/src/main/java/com/orchestrix/order_service/controller/CartController.java`

**Cart API Endpoints:**

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `GET` | `/api/cart` | Get user's cart | Optional (supports guest) |
| `POST` | `/api/cart` | Sync entire cart | Required |
| `POST` | `/api/cart/items` | Add item | Optional (supports guest) |
| `PUT` | `/api/cart/items/{productId}?quantity=X` | Update quantity | Optional (supports guest) |
| `DELETE` | `/api/cart/items/{productId}` | Remove item | Optional (supports guest) |
| `POST` | `/api/cart/merge` | Merge guest cart on login | Required |
| `DELETE` | `/api/cart` | Clear entire cart | Optional (supports guest) |

**Cart ID Resolution Logic:**

```java
private String resolveCartId(String userId, String guestId) {
    if (userId != null && !userId.isBlank()) {
        return "user:" + userId;      // Authenticated: cart:user:{id}
    }
    if (guestId != null && !guestId.isBlank()) {
        return "guest:" + guestId;    // Anonymous: cart:guest:{uuid}
    }
    throw new ResponseStatusException(
        HttpStatus.BAD_REQUEST, 
        "Missing User or Guest Identification"
    );
}
```

### 4.3 Secure Checkout Flow

**File:** `order-service/src/main/java/com/orchestrix/order_service/service/impl/OrderServiceImpl.java`

**Payload Security - No Client-Supplied Items:**

The checkout endpoint no longer accepts an `items` array from the frontend. This prevents price/quantity tampering attacks where a malicious client could modify prices or quantities before sending.

```java
// BEFORE (VULNERABLE):
public Order checkout(String userId, List<CartItem> clientItems) { ... }
// Client could send: items=[{productId: "x", price: 0.01, qty: 1000}]

// AFTER (SECURE):
public Order checkout(String userId, String idempotencyKey, String addressId) {
    // Items are fetched from Redis using trusted X-User-Id
    Cart cart = cartService.getCart("user:" + userId);  // Source of truth
    // Price is fetched from local product_reference table
    ProductReference product = productReferenceRepository.findById(entry.getKey());
    BigDecimal price = product.getPrice();  // Server-controlled price
}
```

**Transaction Synchronization - Cart Clear After Commit:**

```java
// Line 127-132: Cart is cleared ONLY after DB transaction commits
TransactionSynchronizationManager.registerSynchronization(
    new TransactionSynchronization() {
        @Override
        public void afterCommit() {
            cartService.clearCart(cartIdToRemove);
        }
    }
);
```

**Why This Matters:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│              TRANSACTION SAFETY: CART CLEAR TIMING                           │
│                                                                             │
│  ❌ WRONG APPROACH (Previous):                                               │
│  ┌─────────────────────────────────────────────────────────────────────┐     │
│  │ 1. BEGIN TRANSACTION                                                │     │
│  │ 2. Save Order to DB                                                 │     │
│  │ 3. Clear Redis Cart  ◄─── Cart wiped even if step 5 fails!         │     │
│  │ 4. Commit Transaction                                               │     │
│  │ 5. [NETWORK FAILURE] - Order saved but cart is gone!               │     │
│  └─────────────────────────────────────────────────────────────────────┘     │
│                                                                             │
│  ✅ CORRECT APPROACH (Current):                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐     │
│  │ 1. BEGIN TRANSACTION                                                │     │
│  │ 2. Save Order to DB                                                 │     │
│  │ 3. Register afterCommit() callback                                  │     │
│  │ 4. Commit Transaction  ◄─── Only if this succeeds...               │     │
│  │ 5. [afterCommit() fires] Clear Redis Cart                           │     │
│  │                                                                      │     │
│  │ Result: If commit fails, cart is preserved for retry!              │     │
│  └─────────────────────────────────────────────────────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.4 Idempotency Key Pattern

**Checkout Request Flow:**

```java
@Override
@Transactional
public Order checkout(String userId, String idempotencyKey, String addressId) {
    // 1. Check if we've already processed this exact checkout request
    Optional<Order> existingOrder = 
        orderRepository.findByIdempotencyKeyWithItems(idempotencyKey);
    
    if (existingOrder.isPresent()) {
        log.info("[ORDER_SVC] Returning existing order for idempotency key: {}", 
            idempotencyKey);
        return existingOrder.get();  // Safe idempotent replay
    }
    
    // 2. Process new checkout...
}
```

**Frontend Must Send Header:**

```
X-Idempotency-Key: {uuid}
```

Example: `X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000`

### 4.5 Product Reference - CQRS/Materialized View

**File:** `order-service/src/main/java/com/orchestrix/order_service/infrastructure/messaging/ProductEventConsumer.java`

**Problem Solved:** During checkout, the Order service needs to validate products exist and get prices. Querying the Catalog service synchronously would:
1. Create a hard dependency
2. Add latency to checkout
3. Risk stale prices

**Solution:** Order service maintains a local `product_reference` table populated via Kafka events.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    PRODUCT REFERENCE SYNC FLOW                              │
│                                                                             │
│  Catalog Service                    Order Service                            │
│  ────────────────                  ──────────────                            │
│       │                                  │                                  │
│       │  PRODUCT_CREATED                 │                                  │
│       │  {productId, name, price, inStock}                                  │
│       │──────────────────────────────────▶│                                  │
│       │                                  │                                  │
│       │                                  │ ┌──────────────────────────────┐  │
│       │                                  │ │ product_reference Table:    │  │
│       │                                  │ │ ┌──────────┬───────┬──────┐ │  │
│       │                                  │ │ │product_id│ name  │price │ │  │
│       │                                  │ │ ├──────────┼───────┼──────┤ │  │
│       │                                  │ │ │ abc123   │Widget │ 9.99 │ │  │
│       │                                  │ │ │ def456   │Gadget │ 19.99│ │  │
│       │                                  │ │ └──────────┴───────┴──────┘ │  │
│       │                                  │ └──────────────────────────────┘  │
│       │                                  │                                  │
│       │  PRODUCT_UPDATED                 │                                  │
│       │  {productId, price: 14.99, ...}  │                                  │
│       │──────────────────────────────────▶│                                  │
│       │                                  │ (Row updated with new price)      │
│       │                                  │                                  │
│       │  PRODUCT_DELETED                 │                                  │
│       │  {productId: def456}             │                                  │
│       │──────────────────────────────────▶│                                  │
│       │                                  │ (Row deleted)                    │
│       │                                  │                                  │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Consumer Implementation:**

```java
@KafkaListener(topics = "product-events", groupId = "order-service-group")
@Transactional
public void consumeProductEvent(String payload) {
    ProductEvent event = objectMapper.readValue(payload, ProductEvent.class);
    
    switch (event.eventType()) {
        case "PRODUCT_CREATED", "PRODUCT_UPDATED" -> handleUpsert(event);
        case "PRODUCT_DELETED" -> handleDelete(event);
    }
}
```

---

## 5. Saga Orchestrator - The State Machine

### 5.1 Saga State Model

**File:** `saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/domain/model/SagaInstance.java`

**Entity Design:**

```java
@Entity
@Table(name = "saga_instances")
public class SagaInstance {
    @Id
    private String id;  // UUID - internal saga identifier
    
    @Column(unique = true, nullable = false)
    private String orderId;  // Correlation ID - links to Order Service
    
    @Column(nullable = false)
    private String customerId;
    
    @Column(nullable = false)
    private BigDecimal totalAmount;
    
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SagaStatus status;
    
    private String failureReason;  // "Insufficient Funds", "Out of Stock", etc.
    
    @Column(columnDefinition = "TEXT")
    private String originalPayload;  // JSON snapshot for compensation
    
    @Version
    @Builder.Default
    private Long version = 0L;  // Optimistic locking - prevents concurrent updates
}
```

**Critical Fix:** `@Version` with `@Builder.Default private Long version = 0L;` fixed a `NullPointerException` when creating new saga instances.

### 5.2 Saga Status Enum

**File:** `saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/domain/model/SagaStatus.java`

```java
public enum SagaStatus {
    // Forward Execution (Happy Path)
    STARTED,                  // Event received, Saga initialized
    PENDING_INVENTORY,        // Command sent to reserve inventory
    INVENTORY_RESERVED,       // CHECKPOINT: Inventory locked
    PENDING_PAYMENT,          // Command sent to process payment
    PAYMENT_PROCESSED,        // CHECKPOINT: Payment successful
    COMPLETED,                // Terminal: Order can be shipped

    // Backward Execution (Compensation Path)
    INVENTORY_RESERVATION_FAILED, // Terminal: Out of stock, cancel order
    PAYMENT_FAILED,               // Trigger: Must release inventory
    COMPENSATING_INVENTORY,       // Command sent to release inventory
    COMPENSATED,                  // Terminal: Rollback successful

    // Nightmare Scenarios (Requires Human Intervention)
    COMPENSATION_FAILED,     // Terminal: Rollback failed - DLQ alert!
    TIMEOUT                  // Terminal: Service took too long
}
```

### 5.3 Saga Orchestrator Service Implementation

**File:** `saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/service/impl/SagaOrchestratorServiceImpl.java`

**Handle Order Created Event:**

```java
@Override
@Retryable(
    retryFor = ObjectOptimisticLockingFailureException.class,
    maxAttempts = 5,
    backoff = @Backoff(delay = 50, multiplier = 2.0)
)
@Transactional
public void handleOrderCreated(OrderCreatedEvent event) {
    // Idempotency: Check if saga already exists for this order
    if (sagaRepository.findByOrderId(event.orderId()).isPresent()) {
        log.warn("[SAGA] Saga already exists for order: {}", event.orderId());
        return;
    }
    
    // Create and save saga instance
    SagaInstance saga = SagaInstance.builder()
        .orderId(event.orderId())
        .customerId(event.customerId())
        .totalAmount(event.totalAmount())
        .status(SagaStatus.PENDING_INVENTORY)
        .originalPayload(serializedPayload)
        .build();
    
    sagaRepository.save(saga);
    
    // Publish command via Outbox (not directly to Kafka)
    ReserveInventoryCommand command = 
        new ReserveInventoryCommand(event.orderId(), event.items());
    inventoryCommandPublisher.publish(command);
}
```

**Handle Inventory Response:**

```java
@Override
@Transactional
public void handleInventoryResponse(InventoryResponseEvent event) {
    SagaInstance saga = sagaRepository.findByOrderId(event.orderId())
        .orElseThrow(() -> new RuntimeException("Saga not found"));
    
    // Idempotency: Only process if in correct state
    if (saga.getStatus() != SagaStatus.PENDING_INVENTORY) {
        log.warn("[SAGA] Saga in state {}, ignoring duplicate response", 
            saga.getStatus());
        return;
    }
    
    if (event.success()) {
        handleInventorySuccess(saga);   // Proceed to payment
    } else {
        handleInventoryFailure(saga, event.message());  // Cancel order
    }
}
```

**Handle Payment Response (Including Compensation):**

```java
@Override
@Transactional
public void handlePaymentResponse(PaymentProcessedEvent event) {
    SagaInstance saga = sagaRepository.findByOrderId(event.orderId())...
    
    if (event.success()) {
        saga.setStatus(SagaStatus.COMPLETED);
        publishSagaResult(saga, "COMPLETED");
    } else {
        // Payment failed - must compensate (release inventory)
        saga.setStatus(SagaStatus.PAYMENT_FAILED);
        
        // Parse original payload to get items for compensation
        OrderCreatedEvent originalEvent = 
            objectMapper.readValue(saga.getOriginalPayload(), OrderCreatedEvent.class);
        
        // Publish compensation command to inventory-rollbacks topic
        ReserveInventoryCommand rollbackCommand = 
            new ReserveInventoryCommand(saga.getOrderId(), originalEvent.items());
        
        OutboxEvent rollbackEvent = OutboxEvent.builder()
            .aggregateId(saga.getOrderId())
            .aggregateType("inventory-rollbacks")  // Different topic!
            .eventType("RELEASE_INVENTORY")
            .payload(objectMapper.writeValueAsString(rollbackCommand))
            .build();
        outboxEventRepository.save(rollbackEvent);
        
        saga.setStatus(SagaStatus.COMPENSATING_INVENTORY);
    }
    
    sagaRepository.save(saga);
}
```

---

## 6. Inventory Service - Stock Reservation & Compensation

### 6.1 Stock Reservation Logic

**File:** `inventory-service/src/main/java/com/orchestrix/inventory_service/service/impl/InventoryServiceImpl.java`

**Reserve Stock Operation:**

```java
@Override
@Retryable(
    retryFor = ObjectOptimisticLockingFailureException.class,
    maxAttempts = 5,
    backOff = @Backoff(delay = 50, multiplier = 2.0)
)
@Transactional
public void reserveStock(ReserveInventoryCommand command) {
    for (var item : command.items()) {
        Stock stock = stockRepository.findById(item.productId())
            .orElseThrow(() -> new RuntimeException(
                "Product not found: " + item.productId()));
        
        if (stock.getQuantity() < item.quantity()) {
            throw new RuntimeException(
                "Insufficient stock for product: " + item.productId());
        }
        
        // Deduct stock - optimistic locking handles concurrent reservations
        stock.setQuantity(stock.getQuantity() - item.quantity());
        stockRepository.save(stock);
    }
}
```

### 6.2 Compensation (Rollback) Logic

**File:** `inventory-service/src/main/java/com/orchestrix/inventory_service/service/impl/InventoryServiceImpl.java`

**Release Stock Operation:**

```java
@Override
@Transactional
public void releaseStock(ReserveInventoryCommand command) {
    for (var item : command.items()) {
        Stock stock = stockRepository.findById(item.productId())
            .orElseThrow(() -> new RuntimeException(
                "Product not found for rollback: " + item.productId()));
        
        // Restore quantity - compensate for the reservation
        stock.setQuantity(stock.getQuantity() + item.quantity());
        stockRepository.save(stock);
    }
}
```

### 6.3 Inventory Command Listener

**File:** `inventory-service/src/main/java/com/orchestrix/inventory_service/infrastructure/messaging/InventoryCommandListener.java`

**Kafka Consumer with Idempotency:**

```java
@Idempotent(commandType = "RESERVE_INVENTORY")
@KafkaListener(topics = "inventory-commands", groupId = "inventory-service-group")
public void consumeCommand(String payload) {
    try {
        ReserveInventoryCommand command = 
            objectMapper.readValue(payload, ReserveInventoryCommand.class);
        
        inventoryService.reserveStock(command);
        
        // Success: Publish to outbox
        sendReply(new InventoryReservedEvent(orderId, true, "Stock reserved"));
        
    } catch (Exception e) {
        // Failure: Publish failure to outbox
        sendReply(new InventoryReservedEvent(orderId, false, e.getMessage()));
    }
}

private void sendReply(InventoryReservedEvent event) {
    OutboxEvent outboxEvent = OutboxEvent.builder()
        .aggregateId(event.orderId())
        .aggregateType("inventory-events")
        .eventType("INVENTORY_RESERVED")
        .payload(objectMapper.writeValueAsString(event))
        .build();
    outboxEventRepository.save(outboxEvent);
}
```

### 6.4 Inventory Rollback Listener

**File:** `inventory-service/src/main/java/com/orchestrix/inventory_service/infrastructure/messaging/InventoryRollbackListener.java`

**Compensation Consumer:**

```java
@Idempotent(commandType = "RELEASE_INVENTORY")
@Transactional
@KafkaListener(
    topics = "inventory-rollbacks", 
    groupId = "inventory-service-rollback-group"
)
public void consumeRollbackCommand(String payload) {
    try {
        ReserveInventoryCommand command = 
            objectMapper.readValue(payload, ReserveInventoryCommand.class);
        
        inventoryService.releaseStock(command);
        
    } catch (Exception e) {
        // Publish compensation failure to saga orchestrator
        CompensationFailedEvent failedEvent = 
            new CompensationFailedEvent(orderId, e.getMessage());
        OutboxEvent outboxEvent = OutboxEvent.builder()
            .aggregateId(orderId)
            .aggregateType("compensation-events")
            .eventType("COMPENSATION_FAILED")
            .payload(objectMapper.writeValueAsString(failedEvent))
            .build();
        outboxEventRepository.save(outboxEvent);
        
        throw new RuntimeException("Rollback failed, triggering retry", e);
    }
}
```

---

## 7. Transactional Outbox Pattern

### 7.1 Why Outbox Pattern?

**The Dual-Write Problem:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    THE DUAL-WRITE PROBLEM                                    │
│                                                                             │
│  Without Outbox:                                                            │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Service                                                                     │    │
│  │     │                                                                     │    │
│  │     ├──▶ Write to PostgreSQL ────────────────────────── ✅ Success   │    │
│  │     │                                                                     │    │
│  │     └──▶ Publish to Kafka ───────────────────────────────── ❌ FAILED │    │
│  │            │                                                             │    │
│  │            └──▶ DB has committed, Kafka doesn't have event!              │    │
│  │                  └──▶ INCONSISTENCY!                                     │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  With Outbox:                                                               │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Service                                                                     │    │
│  │     │                                                                     │    │
│  │     ├──▶ Write Order to PostgreSQL ──────────────────── ✅ Committed │    │
│  │     │                                                                     │    │
│  │     └──▶ Write Event to outbox_events ──────────────── ✅ Committed  │    │
│  │            (Same transaction!)                                          │    │
│  │                                                                           │    │
│  │  Result: Either BOTH commit or BOTH rollback - CONSISTENT!               │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  Outbox Relay Worker (Background):                                           │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  Periodically polls: SELECT * FROM outbox_events WHERE processed=false   │    │
│  │                                                                           │    │
│  │  For each event:                                                         │    │
│  │     ├──▶ Publish to Kafka                                               │    │
│  │     └──▶ Mark processed=true                                            │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Outbox Event Entity

**File:** `order-service/src/main/java/com/orchestrix/order_service/domain/model/OutboxEvent.java`

```java
@Entity
@Table(name = "outbox_events")
public class OutboxEvent {
    @Id
    private String id;  // Time-ordered UUID for natural ordering
    
    @Column(nullable = false)
    private String aggregateId;  // Order ID - used as Kafka partition key
    
    @Column(nullable = false)
    private String aggregateType;  // Routing hint (e.g., "ORDER")
    
    @Column(nullable = false)
    private String eventType;  // Event name (e.g., "ORDER_CREATED")
    
    @Column(nullable = false, columnDefinition = "TEXT")
    private String payload;  // JSON event data
    
    @Column(nullable = false)
    private Instant createdAt;  // For ordering
    
    @Column(nullable = false)
    private boolean processed;  // Relay worker marks as true
    
    @PrePersist
    public void prePersist() {
        if (this.id == null) {
            this.id = UuidCreator.getTimeOrderedEpoch().toString();
        }
        this.createdAt = Instant.now();
        this.processed = false;
    }
}
```

### 7.3 Outbox Relay Worker

**File:** `order-service/src/main/java/com/orchestrix/order_service/infrastructure/messaging/OutboxRelayWorker.java`

**Reliability Features:**

1. **Transactional Batch Processing:** Fetches unprocessed events, publishes to Kafka, then marks as processed - all within one transaction
2. **Stop-on-Failure:** Breaks loop on failure to maintain chronological ordering
3. **Trace Context Propagation:** Injects `X-B3-TraceId` header for distributed tracing
4. **Graceful Shutdown:** Spring's `@Scheduled` handles interruption cleanly

```java
@Scheduled(fixedDelay = 5000)  // Poll every 5 seconds
@Transactional
public void relayEvents() {
    List<OutboxEvent> events = outboxEventRepository.findUnprocessedEventsForUpdate();
    
    for (OutboxEvent event : events) {
        try {
            // Topic determined by aggregateType
            String topic = event.getAggregateType();
            
            // Create Kafka record with trace header
            ProducerRecord<String, String> record = 
                new ProducerRecord<>(topic, event.getAggregateId(), event.getPayload());
            record.headers().add("X-B3-TraceId", traceId.getBytes());
            
            kafkaTemplate.send(record).get();  // Synchronous send
            
            // Mark as processed only after successful publish
            event.setProcessed(true);
            
        } catch (Exception e) {
            log.error("Failed to relay event: {}", event.getAggregateId());
            break;  // Stop processing to maintain order
        }
    }
    // Transaction commits, marking processed=true
}
```

### 7.4 Inventory Service Outbox Relay

**File:** `inventory-service/src/main/java/com/orchestrix/inventory_service/infrastructure/messaging/OutboxRelayWorker.java`

**Differences from Order Service:**

| Aspect | Order Service | Inventory Service |
|--------|---------------|-------------------|
| Poll Interval | 5000ms | 2000ms (more latency-sensitive) |
| Topics | `order-events` | `inventory-events` |

---

## 8. Idempotency Guards

### 8.1 The Kafka At-Least-Once Delivery Problem

Kafka guarantees **at-least-once delivery**, meaning messages may be delivered multiple times due to:
- Consumer crashes before offset commit
- Network partitions causing retries
- Dead Letter Queue reprocessing

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                 KAFKA DUPLICATE DELIVERY SCENARIO                           │
│                                                                             │
│  Producer                                                                   │
│  ─────────                                                                   │
│     │                                                                        │
│     │  Send "Reserve Stock" ───────────────▶ Kafka                          │
│     │                                        │                               │
│     │                                        ▼                               │
│     │                                   ┌─────────┐                          │
│     │                                   │ Topic   │                          │
│     │                                   │[msg: 1] │                          │
│     │                                   └─────────┘                          │
│     │                                        │                               │
│     │                    ┌───────────────────┼───────────────────┐          │
│     │                    ▼                   ▼                   ▼          │
│     │              Consumer 1            Consumer 2          Consumer 3      │
│     │                (ok)                 (ok)                (crash!)     │
│     │                    │                   │                   │          │
│     │                    ▼                   ▼                   │          │
│     │              Stock deducted       Stock deducted      Not processed   │
│     │                   100                   100                 │          │
│     │                                                        │          │
│     │                           Kafka retries after crash ◀───┘          │
│     │                                        │                               │
│     │                                        ▼                               │
│     │                                   ┌─────────┐                          │
│     │                                   │[msg: 1] │ ─── Duplicate!           │
│     │                                   │  again! │                          │
│     │                                   └─────────┘                          │
│     │                                        │                               │
│     │                                        ▼                               │
│     │                               If no idempotency:                       │
│     │                               Stock goes to 0 (WRONG!)                 │
│     │                               If with idempotency:                    │
│     │                               Skipped (CORRECT!)                      │
│     │                                                                        │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 8.2 Idempotency Aspect Implementation

**File:** `saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/infrastructure/idempotency/IdempotencyAspect.java`

**AOP-Based Approach:**

```java
@Aspect
@Component
public class IdempotencyAspect {
    
    private final ProcessedCommandRepository repository;
    private final ObjectMapper objectMapper;
    
    @Around("@annotation(idempotentAnnotation)")
    public Object processIdempotently(
            ProceedingJoinPoint joinPoint, 
            Idempotent idempotentAnnotation) throws Throwable {
        
        String payload = getPayloadArgument(joinPoint);
        String commandId = extractOrderIdFromJson(payload);
        String commandType = idempotentAnnotation.commandType();
        
        try {
            // Try to insert idempotency record
            ProcessedCommand p = ProcessedCommand.builder()
                .commandId(commandId)
                .commandType(commandType)
                .build();
            repository.saveAndFlush(p);  // UNIQUE constraint will fail if duplicate
            
            log.debug("Idempotency lock acquired for {} - {}", commandType, commandId);
            
        } catch (DataIntegrityViolationException e) {
            // Duplicate! Skip processing
            log.warn("🔁 Idempotency Guard: Already processed {} - {}", 
                commandType, commandId);
            return null;  // Bypass business logic
        }
        
        // First time - proceed with actual processing
        return joinPoint.proceed();
    }
}
```

### 8.3 Processed Command Entity

**File:** `saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/domain/model/ProcessedCommand.java`

```java
@Entity
@Table(name = "processed_commands", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"command_id", "command_type"})
})
public class ProcessedCommand {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(name = "command_id", nullable = false)
    private String commandId;  // orderId extracted from payload
    
    @Column(name = "command_type", nullable = false)
    private String commandType;  // "ORDER_CREATED", "RESERVE_INVENTORY", etc.
    
    @Column(nullable = false, updatable = false)
    private Instant processedAt;
}
```

**Why Unique Constraint Instead of Check?**

```java
// Unique constraint is checked by the database - no race conditions
// Check constraint would require checking before insert - race condition possible

// Using UNIQUE CONSTRAINT:
INSERT INTO processed_commands (command_id, command_type) VALUES ('123', 'ORDER_CREATED');
-- First call: SUCCESS
-- Second call: DataIntegrityViolationException

// Using CHECK:
SELECT COUNT(*) FROM processed_commands WHERE command_id='123';  -- Returns 0
INSERT INTO processed_commands ...;  -- Another thread could insert first!
// Race condition!
```

### 8.4 @Idempotent Annotation

**File:** `saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/infrastructure/idempotency/Idempotent.java`

```java
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Idempotent {
    String commandType();  // e.g., "ORDER_CREATED", "RESERVE_INVENTORY"
}
```

**Usage:**

```java
// On Kafka listener method
@Idempotent(commandType = "ORDER_CREATED")
@KafkaListener(topics = "order-events", groupId = "saga-group")
public void consumeOrderEvent(String payload) {
    // Only processes if commandId is new
    // Duplicates are silently skipped
}
```

---

## 9. Distributed Tracing & Observability

### 9.1 Trace ID Filter

**File:** `order-service/src/main/java/com/orchestrix/order_service/infrastructure/logging/TraceIdFilter.java`

**MDC Integration:**

```java
@Component
public class TraceIdFilter implements Filter {
    
    public static final String TRACE_ID_HEADER = "X-B3-TraceId";
    
    @Override
    public void doFilter(ServletRequest request, ServletResponse response, 
            FilterChain chain) throws IOException, ServletException {
        
        HttpServletRequest req = (HttpServletRequest) request;
        String traceId = req.getHeader(TRACE_ID_HEADER);
        
        // Generate if not present
        if (traceId == null) {
            traceId = UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        }
        
        MDC.put(TRACE_ID_MDC_KEY, traceId);
        
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove(TRACE_ID_MDC_KEY);
        }
    }
}
```

### 9.2 Structured Logging Format

**Log Pattern:**

```
[SAGA-TRACE-{traceId}] [{service}] | action="{action}" entity="{entity}" entity_id="{id}" status="{status}" message="{message}"
```

**Example Log Entries:**

```java
// Order Service - Checkout initiated
log.info("[SAGA-TRACE-{}] [ORDER_SVC] | action=\"create_order\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Order saved and OutboxEvent created\"", 
    traceId, savedOrder.getId());

// Saga Orchestrator - Inventory reservation sent
log.info("[SAGA-ORCHESTRATOR] [SAGA_STATE] | action=\"initialize_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"PENDING\" message=\"Inventory reservation command published to Outbox\"", 
    event.orderId());

// Inventory Service - Stock reserved
log.info("[INVENTORY_SVC] [RESERVE_STOCK] | action=\"deduct_item\" entity=\"Stock\" entity_id=\"{}\" quantity_deducted=\"{}\" status=\"SUCCESS\"", 
    item.productId(), item.quantity());

// Idempotency - Duplicate detected
log.warn("🔁 Idempotency Guard: Message already processed. Ignoring duplicate for {} - {}", 
    commandType, commandId);
```

### 9.3 Saga Timeout Sweeper

**File:** `saga-orchestrator/src/main/java/com/orchestrix/saga_orchestrator/service/SagaTimeoutSweeper.java`

**Memory-Safe Implementation:**

```java
@Scheduled(fixedRate = 60000)  // Run every minute
@Transactional
public void sweepOrphanedSagas() {
    log.info("[SAGA-ORCHESTRATOR] [TIMEOUT_SWEEPER] | action=\"sweep_sagas\" status=\"RUNNING\"");
    
    Instant timeoutThreshold = Instant.now().minus(5, ChronoUnit.MINUTES);
    
    // Push filter to database - O(1) memory instead of O(n)
    List<SagaInstance> stuckSagas = sagaRepository.findStuckSagas(
        List.of(SagaStatus.PENDING_INVENTORY, SagaStatus.PENDING_PAYMENT),
        timeoutThreshold
    );
    
    for (SagaInstance saga : stuckSagas) {
        // Emit compensation events for timed-out sagas
        if (saga.getStatus() == SagaStatus.PENDING_PAYMENT) {
            // Release inventory
            OutboxEvent rollbackEvent = OutboxEvent.builder()
                .aggregateId(saga.getOrderId())
                .aggregateType("inventory-rollbacks")
                .eventType("RELEASE_INVENTORY")
                .payload(...)
                .build();
            outboxEventRepository.save(rollbackEvent);
        }
        
        // Notify order service
        SagaResultEvent resultEvent = new SagaResultEvent(
            saga.getOrderId(), "FAILED", "Saga Timed Out");
        OutboxEvent sagaResultOutbox = OutboxEvent.builder()
            .aggregateId(saga.getOrderId())
            .aggregateType("saga-results")
            .eventType("SAGA_COMPLETED")
            .payload(...)
            .build();
        outboxEventRepository.save(sagaResultOutbox);
        
        saga.setStatus(SagaStatus.TIMEOUT);
        saga.setFailureReason("Saga timed out in state: " + previousStatus.name());
        sagaRepository.save(saga);
    }
}
```

**Database Query (No OOM Risk):**

```java
@Query("SELECT s FROM SagaInstance s WHERE s.status IN :statuses " +
       "AND (s.updatedAt IS NOT NULL AND s.updatedAt < :threshold " +
       "OR  s.updatedAt IS NULL AND s.createdAt < :threshold)")
List<SagaInstance> findStuckSagas(
    @Param("statuses") List<SagaStatus> statuses,
    @Param("threshold") Instant threshold
);
```

---

## 10. Complete Happy Path Flow

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                           HAPPY PATH CHECKOUT FLOW                                       │
│                                                                                          │
│  User                                                                                    │
│   │                                                                                      │
│   │  1. POST /api/orders/checkout                                                        │
│   │     Headers: X-User-Id, Authorization: Bearer <jwt>                                  │
│   │     Body: { addressId: "addr-123" }                                                 │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  API GATEWAY                                                                             │
│  ├── JWT verified (claims extracted)                                                     │
│  ├── X-User-Id injected (from JWT 'sub')                                                 │
│  └── Routed to Order Service                                                             │
│                                                                                          │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  ORDER SERVICE                                                                           │
│  │                                                                                      │
│  ├── 1.1. Check idempotency key (if exists, return cached order)                         │
│  │                                                                                      │
│  ├── 1.2. Fetch cart from Redis (cart:user:{userId})                                     │
│  │                                                                                      │
│  ├── 1.3. Validate items against local product_reference table                           │
│  │       └── If any item invalid/out-of-stock → 400 BAD_REQUEST                          │
│  │                                                                                      │
│  ├── 1.4. Calculate total amount from product_reference prices                           │
│  │                                                                                      │
│  ├── 1.5. Save Order to PostgreSQL (status: CREATED)                                    │
│  │                                                                                      │
│  ├── 1.6. Save ORDER_CREATED event to outbox_events (same transaction!)                  │
│  │                                                                                      │
│  ├── 1.7. Register afterCommit() callback → Clear Redis cart                            │
│  │                                                                                      │
│  ├── 1.8. Commit transaction                                                             │
│  │                                                                                      │
│  └── 1.9. Return OrderResponse (202 Created)                                             │
│                                                                                          │
│  │  OrderCreatedEvent published to Kafka (via Outbox Relay)                              │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  SAGA ORCHESTRATOR                                                                       │
│  │                                                                                      │
│  ├── 2.1. Consume ORDER_CREATED from order-events topic                                  │
│  │                                                                                      │
│  ├── 2.2. Check if saga already exists for orderId (idempotency)                         │
│  │       └── If exists → SKIP                                                            │
│  │                                                                                      │
│  ├── 2.3. Create SagaInstance (status: PENDING_INVENTORY)                                │
│  │                                                                                      │
│  ├── 2.4. Save RESERVE_INVENTORY command to outbox_events                                │
│  │                                                                                      │
│  └── 2.5. Commit transaction                                                             │
│                                                                                          │
│  │  ReserveInventoryCommand published to Kafka (via Outbox Relay)                        │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  INVENTORY SERVICE                                                                       │
│  │                                                                                      │
│  ├── 3.1. Consume RESERVE_INVENTORY from inventory-commands topic                         │
│  │                                                                                      │
│  ├── 3.2. Idempotency check (skip if already processed)                                   │
│  │                                                                                      │
│  ├── 3.3. For each item:                                                                │
│  │       ├── Fetch Stock row from PostgreSQL                                             │
│  │       ├── Check: stock >= requested_quantity                                         │
│  │       └── Update: stock = stock - quantity (with optimistic lock)                    │
│  │                                                                                      │
│  ├── 3.4. If ALL items reserved:                                                         │
│  │       └── Save INVENTORY_RESERVED (success=true) to outbox_events                    │
│  │                                                                                      │
│  └── 3.5. If ANY item fails:                                                             │
│          └── Save INVENTORY_RESERVED (success=false) to outbox_events                   │
│                                                                                          │
│  │  InventoryReservedEvent published to Kafka                                           │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  SAGA ORCHESTRATOR                                                                       │
│  │                                                                                      │
│  ├── 4.1. Consume INVENTORY_RESERVED from inventory-events topic                        │
│  │                                                                                      │
│  ├── 4.2. Check saga status (must be PENDING_INVENTORY)                                 │
│  │       └── If wrong state → SKIP (duplicate or wrong order)                           │
│  │                                                                                      │
│  ├── 4.3. If success=true:                                                               │
│  │       ├── Update saga status → PENDING_PAYMENT                                       │
│  │       ├── Save PROCESS_PAYMENT command to outbox_events                             │
│  │       └── Commit transaction                                                          │
│  │                                                                                      │
│  └── 4.4. If success=false:                                                              │
│          ├── Update saga status → INVENTORY_RESERVATION_FAILED                           │
│          ├── Save SagaResultEvent (FAILED) to outbox_events                              │
│          └── Commit transaction                                                           │
│                                                                                          │
│  │  ProcessPaymentCommand published to Kafka                                             │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  PAYMENT SERVICE                                                                         │
│  │                                                                                      │
│  ├── 5.1. Consume PROCESS_PAYMENT from payment-commands topic                            │
│  │                                                                                      │
│  ├── 5.2. Acquire PESSIMISTIC_WRITE lock on Wallet row                                   │
│  │                                                                                      │
│  ├── 5.3. Check: wallet.balance >= totalAmount                                           │
│  │       └── If insufficient → PaymentProcessedEvent (success=false)                   │
│  │                                                                                      │
│  ├── 5.4. Debit wallet: balance = balance - totalAmount                                 │
│  │                                                                                      │
│  ├── 5.5. Create TransactionLedger entry (audit trail)                                  │
│  │                                                                                      │
│  └── 5.6. Save PaymentProcessedEvent (success=true) to outbox_events                    │
│                                                                                          │
│  │  PaymentProcessedEvent published to Kafka                                             │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  SAGA ORCHESTRATOR                                                                       │
│  │                                                                                      │
│  ├── 6.1. Consume PAYMENT_PROCESSED from payment-events topic                            │
│  │                                                                                      │
│  ├── 6.2. Check saga status (must be PENDING_PAYMENT)                                    │
│  │       └── If wrong state → SKIP                                                       │
│  │                                                                                      │
│  ├── 6.3. If success=true:                                                               │
│  │       ├── Update saga status → COMPLETED                                              │
│  │       ├── Save SagaResultEvent (COMPLETED) to outbox_events                           │
│  │       └── Commit transaction                                                          │
│  │                                                                                      │
│  └── 6.4. If success=false:                                                               │
│          ├── Update saga status → PAYMENT_FAILED                                         │
│          ├── Parse original payload to get items                                          │
│          ├── Save RELEASE_INVENTORY command to outbox_events                              │
│          ├── Update saga status → COMPENSATING_INVENTORY                                 │
│          └── Commit transaction                                                           │
│                                                                                          │
│  │  SagaResultEvent published to saga-results topic                                      │
│   ▼                                                                                      │
│   ▼                                                                                      │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  ORDER SERVICE                                                                           │
│  │                                                                                      │
│  ├── 7.1. Consume SAGA_COMPLETED from saga-results topic                                 │
│  │                                                                                      │
│  ├── 7.2. If sagaStatus=COMPLETED:                                                      │
│  │       └── Update Order status → CONFIRMED                                             │
│  │                                                                                      │
│  └── 7.3. If sagaStatus=FAILED:                                                          │
│          └── Update Order status → CANCELLED                                             │
│                                                                                          │
│   ▼                                                                                      │
│   ▼                                                                                      │
│  Order Status Updated → User can view in "My Orders"                                    │
│                                                                                          │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 11. Failure Scenarios & Compensation Flows

### 11.1 Inventory Reservation Failure

```
┌─────────────────────────────────────────────────────────────────────────────┐
│          SCENARIO: PRODUCT OUT OF STOCK DURING CHECKOUT                    │
└─────────────────────────────────────────────────────────────────────────────┘

Order Svc    Saga Orch    Inventory Svc    Order Svc
─────────    ──────────    ──────────────  ─────────
    │            │              │              │
    │──checkout─▶│              │              │
    │            │              │              │
    │            │──reserve─────▶│              │
    │            │              │              │
    │            │              │──check stock │
    │            │              │──INSUFFICIENT│
    │            │              │              │
    │            │◀───failure───│              │
    │            │              │              │
    │            │──SagaResult(FAILED)─────────▶│
    │            │              │              │
    │            │              │     Update status=CANCELLED
    │            │              │              │
    │◀────────────┴──────────────┴──────────────│
    │         Return 400 to user               │
    │                                           │
    │  Saga Status: INVENTORY_RESERVATION_FAILED
    │  No compensation needed (nothing reserved)
    │  Order: CANCELLED
    │
    END
```

### 11.2 Payment Failure with Compensation

```
┌─────────────────────────────────────────────────────────────────────────────┐
│          SCENARIO: INSUFFICIENT WALLET BALANCE                              │
└─────────────────────────────────────────────────────────────────────────────┘

Order Svc    Saga Orch    Inventory Svc    Payment Svc
─────────    ──────────    ──────────────  ────────────
    │            │              │              │
    │──checkout─▶│              │              │
    │            │──reserve─────▶│              │
    │            │◀──success────│              │
    │            │              │              │
    │            │──────────────pay─────────────▶│
    │            │              │              │
    │            │              │ ──check wallet│
    │            │              │  ─INSUFFICIENT│
    │            │              │              │
    │            │◀─────────────failure─────────│
    │            │              │              │
    │            │──release─────▶│              │
    │            │              │              │
    │            │              │──restore qty│
    │            │              │──success────│
    │            │              │              │
    │            │──SagaResult(FAILED)─────────▶│
    │            │              │              │
    │◀──────────────────────────────────────────│
    │       Saga Status: COMPENSATED           │
    │       Order: CANCELLED                    │
    │       Stock: RESTORED                     │
    │
    END
```

### 11.3 Timeout Scenario

```
┌─────────────────────────────────────────────────────────────────────────────┐
│          SCENARIO: PAYMENT SERVICE UNRESPONSIVE FOR > 5 MINUTES              │
└─────────────────────────────────────────────────────────────────────────────┘

Saga Orchestrator                    Inventory Svc    Order Svc
───────────────                      ──────────────  ─────────
    │                                    │              │
    │──reserve──▶│                       │              │
    │◀──success──│                       │              │
    │                                    │              │
    │──────────────pay─────────────────▶│              │
    │                                    │              │
    │[Payment service down]              │              │
    │                                    │              │
    │[5 minutes pass...]                 │              │
    │                                    │              │
    │[Timeout Sweeper runs]              │              │
    │──Saga status → TIMEOUT            │              │
    │──release inventory ──────────────▶│              │
    │──SagaResult(FAILED)───────────────▶│              │
    │                                    │              │
    │              Saga Status: TIMEOUT │              │
    │              Order: CANCELLED      │              │
    │              Stock: RESTORED       │              │
    │                                    │              │
    │[Alert: COMPENSATION_FAILED requires manual review] │
    │
    END
```

### 11.4 Compensation Failure (Critical Alert)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│          SCENARIO: INVENTORY SERVICE CRASHED DURING COMPENSATION            │
└─────────────────────────────────────────────────────────────────────────────┘

Saga Orchestrator                    Inventory Svc    Order Svc
───────────────                      ──────────────  ─────────
    │                                    │              │
    │Payment failed                      │              │
    │                                    │              │
    │──release──▶│                       │              │
    │[Service is down]                   │              │
    │[Kafka retries 3 times, then DLT]  │              │
    │                                    │              │
    │[CompensationFailedEvent consumed]  │              │
    │                                    │              │
    │──Saga status → COMPENSATION_FAILED│              │
    │                                    │              │
    │[CRITICAL LOG]                      │              │
    │"Saga requires manual engineering   │              │
    │ intervention!"                      │              │
    │                                    │              │
    │              Saga Status: COMPENSATION_FAILED     │
    │              Order: UNKNOWN        │
    │              Stock: UNKNOWN       │              │
    │                                    │              │
    │[PagerDuty/Slack alert triggered]   │              │
    │
    ACTION REQUIRED: Manual intervention to reconcile state
```

---

## 12. File Inventory

### 12.1 API Gateway

| File Path | Purpose |
|-----------|---------|
| `filter/JwtAuthenticationFilter.java` | JWT verification, header stripping/injection |
| `config/GatewayConfig.java` | Route definitions, CORS configuration |
| `exception/GlobalExceptionHandler.java` | WebFlux-compatible error handling |

### 12.2 Order Service

| File Path | Purpose |
|-----------|---------|
| `controller/CartController.java` | Cart REST endpoints |
| `controller/OrderController.java` | Checkout endpoint |
| `service/impl/CartServiceImpl.java` | Cart business logic |
| `service/impl/OrderServiceImpl.java` | Checkout with outbox pattern |
| `service/CartService.java` | Cart interface |
| `service/OrderService.java` | Order interface |
| `infrastructure/repository/redis/RedisCartRepository.java` | Redis cart operations |
| `infrastructure/messaging/OutboxRelayWorker.java` | Event-to-Kafka relay |
| `infrastructure/messaging/SagaResultListener.java` | Consume saga results |
| `infrastructure/messaging/ProductEventConsumer.java` | Sync product reference |
| `infrastructure/logging/TraceIdFilter.java` | Distributed tracing |
| `domain/model/OutboxEvent.java` | Outbox event entity |
| `domain/model/Order.java` | Order entity |
| `domain/model/OrderItem.java` | Order item entity |
| `domain/model/Cart.java` | Cart value object |
| `domain/model/ProductReference.java` | Materialized product view |
| `domain/repository/OutboxEventRepository.java` | Outbox queries |
| `domain/repository/OrderRepository.java` | Order queries |
| `domain/repository/ProductReferenceRepository.java` | Product ref queries |

### 12.3 Saga Orchestrator

| File Path | Purpose |
|-----------|---------|
| `service/impl/SagaOrchestratorServiceImpl.java` | State machine logic |
| `service/SagaOrchestratorService.java` | Service interface |
| `service/SagaTimeoutSweeper.java` | Orphan saga cleanup |
| `infrastructure/messaging/InventoryEventListener.java` | Consume inventory events |
| `infrastructure/idempotency/IdempotencyAspect.java` | AOP idempotency guard |
| `infrastructure/idempotency/Idempotent.java` | Idempotency annotation |
| `domain/model/SagaInstance.java` | Saga state entity |
| `domain/model/SagaStatus.java` | State enum |
| `domain/model/OutboxEvent.java` | Outbox event entity |
| `domain/model/ProcessedCommand.java` | Idempotency tracking |
| `domain/repository/SagaInstanceRepository.java` | Saga queries |
| `domain/repository/OutboxEventRepository.java` | Outbox queries |
| `domain/repository/ProcessedCommandRepository.java` | Idempotency queries |

### 12.4 Inventory Service

| File Path | Purpose |
|-----------|---------|
| `service/impl/InventoryServiceImpl.java` | Stock reservation/release |
| `service/InventoryService.java` | Service interface |
| `infrastructure/messaging/InventoryCommandListener.java` | Consume reserve commands |
| `infrastructure/messaging/InventoryRollbackListener.java` | Consume rollback commands |
| `infrastructure/messaging/OutboxRelayWorker.java` | Event-to-Kafka relay |
| `infrastructure/idempotency/IdempotencyAspect.java` | AOP idempotency guard |
| `infrastructure/idempotency/Idempotent.java` | Idempotency annotation |
| `domain/model/Stock.java` | Stock entity |
| `domain/model/OutboxEvent.java` | Outbox event entity |
| `domain/model/ProcessedCommand.java` | Idempotency tracking |
| `domain/repository/StockRepository.java` | Stock queries |
| `domain/repository/OutboxEventRepository.java` | Outbox queries |
| `domain/repository/ProcessedCommandRepository.java` | Idempotency queries |

### 12.5 User Service (Address Resolution)

| File Path | Purpose |
|-----------|---------|
| `infrastructure/web/UserController.java` | Address endpoints |
| `application/service/UserService.java` | User service interface |

---

## 13. Database Schema Changes

### 13.1 New Tables

```sql
-- Order Service: Outbox for reliable event publishing
CREATE TABLE outbox_events (
    id VARCHAR(36) PRIMARY KEY,
    aggregate_id VARCHAR(255) NOT NULL,
    aggregate_type VARCHAR(100) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    INDEX idx_processed (processed),
    INDEX idx_aggregate (aggregate_id, aggregate_type)
);

-- Order Service: Materialized product reference (CQRS)
CREATE TABLE product_reference (
    product_id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    in_stock BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Saga Orchestrator: Saga state instances
CREATE TABLE saga_instances (
    id VARCHAR(36) PRIMARY KEY,
    order_id VARCHAR(255) NOT NULL UNIQUE,
    customer_id VARCHAR(255) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(50) NOT NULL,
    failure_reason TEXT,
    original_payload TEXT,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP,
    version BIGINT DEFAULT 0,
    INDEX idx_status (status),
    INDEX idx_updated (updated_at)
);

-- Saga Orchestrator: Idempotency guard
CREATE TABLE processed_commands (
    id BIGSERIAL PRIMARY KEY,
    command_id VARCHAR(255) NOT NULL,
    command_type VARCHAR(100) NOT NULL,
    processed_at TIMESTAMP NOT NULL,
    UNIQUE (command_id, command_type)
);

-- Inventory Service: Outbox
CREATE TABLE outbox_events (
    id VARCHAR(36) PRIMARY KEY,
    aggregate_id VARCHAR(255) NOT NULL,
    aggregate_type VARCHAR(100) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL,
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    INDEX idx_processed (processed)
);

-- Inventory Service: Idempotency guard
CREATE TABLE processed_commands (
    id BIGSERIAL PRIMARY KEY,
    command_id VARCHAR(255) NOT NULL,
    command_type VARCHAR(100) NOT NULL,
    processed_at TIMESTAMP NOT NULL,
    UNIQUE (command_id, command_type)
);
```

### 13.2 Modified Tables

```sql
-- Orders table: Added idempotency key for safe replay
ALTER TABLE orders ADD COLUMN idempotency_key VARCHAR(255) UNIQUE;

-- Orders table: Added shipping address reference
ALTER TABLE orders ADD COLUMN shipping_address_id VARCHAR(36);
```

---

## 14. Kafka Topics Reference

| Topic Name | Producers | Consumers | Purpose |
|------------|----------|----------|---------|
| `order-events` | Order Service (Outbox) | Saga Orchestrator | Order creation events |
| `inventory-commands` | Saga Orchestrator (Outbox) | Inventory Service | Reserve stock commands |
| `inventory-events` | Inventory Service (Outbox) | Saga Orchestrator | Reservation results |
| `inventory-rollbacks` | Saga Orchestrator (Outbox) | Inventory Service | Release stock commands |
| `payment-commands` | Saga Orchestrator (Outbox) | Payment Service | Process payment commands |
| `payment-events` | Payment Service (Outbox) | Saga Orchestrator | Payment results |
| `saga-results` | Saga Orchestrator (Outbox) | Order Service | Saga completion notifications |
| `compensation-events` | Inventory Service (Outbox) | Saga Orchestrator | Compensation failure alerts |
| `product-events` | Catalog Service | Order Service | Product catalog updates |

---

## Appendix A: Configuration Reference

### A.1 Order Service application.yml

```yaml
spring:
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: ${REDIS_PORT:6379}
  datasource:
    url: jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/order_service
    username: ${DB_USER:postgres}
    password: ${DB_PASSWORD:postgres}
  kafka:
    bootstrap-servers: ${KAFKA_BOOTSTRAP_SERVERS:localhost:9092}
    consumer:
      group-id: order-service-group
      auto-offset-reset: earliest
```

### A.2 Saga Orchestrator application.yml

```yaml
spring:
  datasource:
    url: jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/saga_orchestrator
    username: ${DB_USER:postgres}
    password: ${DB_PASSWORD:postgres}
  kafka:
    bootstrap-servers: ${KAFKA_BOOTSTRAP_SERVERS:localhost:9092}
    consumer:
      group-id: saga-orchestrator-group
      auto-offset-reset: earliest
```

### A.3 Inventory Service application.yml

```yaml
spring:
  datasource:
    url: jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/inventory_service
    username: ${DB_USER:postgres}
    password: ${DB_PASSWORD:postgres}
  kafka:
    bootstrap-servers: ${KAFKA_BOOTSTRAP_SERVERS:localhost:9092}
    consumer:
      group-id: inventory-service-group
      auto-offset-reset: earliest
```

### A.4 API Gateway application.yml

```yaml
spring:
  cloud:
    gateway:
      routes: ${ROUTES}  # Externalized routes
application:
  security:
    jwt:
      secret-key: ${JWT_SECRET_KEY}  # REQUIRED - fails fast if missing
services:
  auth:
    url: ${AUTH_SERVICE_URL:http://auth-service:8080}
  catalog:
    url: ${CATALOG_SERVICE_URL:http://catalog-service:8080}
  order:
    url: ${ORDER_SERVICE_URL:http://order-service:8080}
  payment:
    url: ${PAYMENT_SERVICE_URL:http://payment-service:8080}
  inventory:
    url: ${INVENTORY_SERVICE_URL:http://inventory-service:8080}
  user:
    url: ${USER_SERVICE_URL:http://user-service:8080}
```

---

## Appendix B: Error Codes Reference

| Code | HTTP Status | Service | Description |
|------|-------------|---------|-------------|
| `CART_EMPTY` | 400 | Order Service | No items in cart for checkout |
| `PRODUCT_NOT_FOUND` | 400 | Order Service | Product in cart not in reference table |
| `OUT_OF_STOCK` | 409 | Order/Inventory | Insufficient stock |
| `INVALID_ADDRESS` | 400 | Order Service | Shipping address not found |
| `UNAUTHORIZED` | 401 | API Gateway | Missing or invalid JWT |
| `IDEMPOTENCY_CONFLICT` | 409 | Order Service | Different request with same idempotency key |
| `SAGA_TIMEOUT` | 504 | All | Saga exceeded 5-minute timeout |
| `COMPENSATION_FAILED` | 500 | All | Rollback operation failed |

---

## Appendix C: Health Check Endpoints

| Endpoint | Service | Purpose |
|----------|---------|---------|
| `GET /actuator/health` | All | Overall health status |
| `GET /actuator/health/db` | All | PostgreSQL connectivity |
| `GET /actuator/health/redis` | Order Service | Redis connectivity |
| `GET /actuator/health/kafka` | All | Kafka connectivity |

---

*Document Version: 1.0*  
*Phase: 6 - Saga Orchestration & Enterprise Hardening*  
*Last Updated: Phase 6 Implementation Complete*
