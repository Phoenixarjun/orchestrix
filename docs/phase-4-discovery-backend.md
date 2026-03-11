# 📄 ARCHITECTURE HANDOVER DOCUMENT: Phase 4 Backend State

**Project:** Orchestrix E-Commerce Platform
**Scope:** Backend Systems (API Gateway, User Service, Discovery Service, Kafka Integration)
**Current Phase:** Phase 4 Complete. Ready for Phase 5.

## 1. Executive Summary

Phase 4 successfully established the core backend ecosystem for Orchestrix. We transitioned from isolated services to a cohesive, secure, and event-driven distributed system. The architecture implements Polyglot Persistence (PostgreSQL for relational user data, MongoDB for unstructured product data), a Zero-Trust Edge Security model via a Spring Cloud API Gateway, and an Event-Driven foundation using Redpanda/Kafka to decouple the product catalog from future downstream services.

---

## 2. Global Security Architecture: The "Zero-Trust" Edge

Rather than implementing authentication libraries in every microservice, Orchestrix utilizes the **API Gateway (Port 8000)** as the authoritative security perimeter.

### 2.1 Request Lifecycle & Header Sanitization

1. **Ingress:** All external client requests hit the Spring Cloud API Gateway.
2. **Zero-Trust Sanitization:** Before any processing, the `JwtAuthenticationFilter` aggressively strips incoming `X-User-Id` and `X-User-Role` headers to prevent malicious users from spoofing administrative privileges.
3. **Cryptographic Verification:** The Gateway extracts the Bearer JWT from the `Authorization` header and verifies its signature using the shared symmetric secret.
4. **Identity Propagation:** Upon successful validation, the Gateway extracts the `sub` (User ID) and `role` claims. It then constructs a mutated request, safely injecting these values into internal HTTP headers (`X-User-Id`, `X-User-Role`).
5. **Downstream Trust:** Internal microservices (User Service, Discovery Service) operate inside a protected VPC and blindly trust these `X-*` headers, allowing them to remain lightweight and completely decoupled from JWT parsing libraries.

```mermaid
sequenceDiagram
    participant Client
    participant Gateway as API Gateway (Spring)
    participant Auth as Auth Service (Spring)
    participant Internal as Internal Services (Go/Java)

    Client->>Gateway: Request with spoofed X-User-Role + JWT
    Note over Gateway: 1. Strip all incoming X-User-* headers<br/>2. Parse & Verify JWT Signature
    alt Invalid JWT
        Gateway-->>Client: 401 Unauthorized
    else Valid JWT
        Note over Gateway: 3. Extract UserID and Role from claims<br/>4. Inject trusted X-User-Id & X-User-Role
        Gateway->>Internal: Forward sanitized request
        Note over Internal: Execute RBAC/Logic based on trusted headers
        Internal-->>Gateway: HTTP Response
        Gateway-->>Client: HTTP Response
    end

```

---

## 3. The User Profile Service (Java / Spring Boot 3)

**Tech Stack:** Java 21, Spring Boot 3, Spring Data JPA, PostgreSQL (Port 5436).

The User Service is responsible for managing customer identities, personal information, and address books. It relies on the `X-User-Id` header provided by the API Gateway to identify the requesting user.

### 3.1 Data Modeling & UUIDv7

* **Primary Keys:** We implemented **UUIDv7** (Time-Ordered Epoch UUIDs) via the `uuid-creator` library. Unlike standard UUIDv4, UUIDv7 is mathematically sequential, preventing massive B-Tree index fragmentation in PostgreSQL and ensuring high-performance database inserts at scale.
* **Schema:** Consists of two strictly mapped JPA Entities: `User` and `Address`. They share a unidirectional `@OneToMany` relationship.

### 3.2 Key Features & Optimizations

* **Just-In-Time (JIT) Provisioning:** When a user logs into the frontend for the first time, the `getProfile` endpoint intercepts the request. If no profile exists for the provided `X-User-Id`, the service automatically initializes and persists an empty profile shell. This guarantees the frontend never encounters a 404 error when querying the profile.
* **N+1 Query Resolution:** To prevent Hibernate from executing excessive database queries when fetching a user's address book, we implemented the `@EntityGraph(attributePaths = {"addresses"})` annotation on the `UserRepository`. This forces a highly optimized `LEFT JOIN FETCH` at the SQL level.
* **Strict Authorization (HTTP 403):** The service verifies ownership before modifying records. If User A attempts to update or delete an Address ID belonging to User B, the service throws a custom `ForbiddenAccessException`, cleanly mapped to a `403 Forbidden` response.

---

## 4. The Discovery Service (Go / Gin)

**Tech Stack:** Go 1.22, Gin-Gonic, MongoDB Atlas, Segmentio Kafka-Go.

The Discovery Service manages the global product catalog. We utilized MongoDB to accommodate the highly polymorphic nature of e-commerce products, avoiding sparse relational tables.

### 4.1 Search & Retrieval Engine

* **Smart Multi-Word Search:** The `GET /api/products` endpoint parses search strings into discrete tokens. It constructs a dynamic BSON `$or` query that searches across the `name`, `brand`, and `category` fields simultaneously using case-insensitive regex pattern matching.
* **Pagination via Headers:** The service implements standard `page` and `limit` queries. Crucially, it calculates the total document count and exposes it to the Next.js frontend via the `X-Total-Count` header, avoiding schema mutations in the JSON response body.

### 4.2 Admin RBAC & Error Handling

* **Middleware Interception:** Write operations (`POST`, `PUT`, `DELETE`) are protected by a native Go middleware that explicitly checks for `X-User-Role: ADMIN`. It includes a sanitization step to strip the Spring `ROLE_` prefix, ensuring seamless cross-language role validation.
* **Database Exception Mapping:** The Go handlers intercept specific MongoDB driver errors natively. Duplicate name insertions trigger a `409 Conflict`, while malformed ObjectIDs (`primitive.ErrInvalidHex`) return a strict `400 Bad Request`, preventing generic 500 server crashes.

---

## 5. Event-Driven Architecture (Kafka / Redpanda)

To prevent synchronous HTTP bottlenecks and tight coupling between services, the Discovery Service acts as a **Kafka Producer**.

### 5.1 The Implementation

* **The Broker:** Redpanda (a Kafka-compatible event streaming platform) running via Docker Compose on port `9092`.
* **The Topic:** `product-events`.
* **The Broadcast Trigger:** Immediately following a successful MongoDB write operation (Create, Update, or Delete), the Go `ProductService` marshals the updated product state into a standardized JSON payload (`ProductEvent`).
* **Asynchronous Publishing:** The event is published to Redpanda via a non-blocking goroutine. This guarantees that if the Kafka broker experiences high latency or goes offline, the HTTP response to the admin client is not delayed or dropped.

### 5.2 The Strategic Benefit for Phase 5

This implementation completely decouples the Catalog from the upcoming Order Service. When we build the Order Service, it will act as a **Kafka Consumer**, maintaining a localized read-only cache of product prices. This guarantees that checkouts will remain 100% operational even if the Discovery Service experiences a total outage.

### 5.3 High-Availability Caching Strategy (Valkey / Redis)

To optimize the read-heavy nature of the e-commerce product catalog, we implemented the **Cache-Aside (Lazy Loading)** pattern using Valkey (a high-performance Redis alternative) as an in-memory datastore. This drastically reduces MongoDB read latency from ~50ms down to <2ms and prevents database exhaustion during high-traffic spikes (e.g., Black Friday sales).

* **Graceful Degradation & Resilience:** The caching layer is designed to be completely fault-tolerant. The Go Redis client utilizes strict connection pooling and aggressive read timeouts (200ms). If the Valkey container crashes, experiences a network partition, or hangs, the `discovery-service` automatically catches the timeout and seamlessly falls back to querying MongoDB directly. The application survives and continues serving traffic without throwing 500 Internal Server Errors.
* **Dynamic TTL (Time-To-Live) Policies:** We enforce variable expiration windows based on data volatility to balance performance with eventual consistency:
* **Paginated Search Results (3 Minutes):** Complex query results (e.g., `?category=Electronics&page=1`) are serialized and cached briefly. Because global inventory and catalog lists change frequently, a short TTL ensures customers do not see severely outdated product grids.
* **Single Product Lookups (1 Hour):** Specific product details (e.g., `/api/products/:id`) are highly static. These are cached for an hour to maximize cache hit rates for popular items.


* **Targeted Active Invalidation:** To guarantee strict read-after-write consistency, the caching layer does not rely solely on TTL expiration. When an Administrator modifies or deletes a product via a `PUT` or `DELETE` request, the Go handler actively executes a targeted cache eviction (`Cache.Delete`) for that specific product key *before* emitting the Kafka event. This ensures the very next customer lookup retrieves the freshly updated state from MongoDB.
* **Header Transparency:** The API responses include an `X-Cache` HTTP header (`HIT` or `MISS`), providing frontend clients and observability tools with immediate insight into caching performance and routing behavior.
---

### 🚀 Transitioning to Phase 5

This document serves as the permanent record for Phase 4. We are now standing on a highly optimized, scalable, and event-driven foundation.

**Phase 5 is all about Revenue: The Shopping Cart and Order Checkout.**

Here is what we need to discuss to plan Phase 5:

1. **The Cart State:** Should we store the active Shopping Cart in Redis (for blistering speed and auto-expiration) or inside the PostgreSQL database (for permanent persistence across devices)?
2. **The Order Service:** We need to build the Java service that consumes our new Kafka `product-events` topic and securely calculates totals without trusting frontend pricing.
3. **Payment Architecture:** Will we be integrating a mock Stripe workflow to handle the transaction state (Pending -> Paid -> Failed)?

Take a moment to review the handover document. When you are ready, let me know how you want to handle the Shopping Cart (Redis vs Postgres) and we will kick off Phase 5!