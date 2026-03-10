# Phase 4: Product Catalog & Distributed Security Architecture

## 1. Executive Summary
Phase 4 implements the **Discovery Service** (Catalog) in Go, introducing Polyglot Persistence with **MongoDB Atlas** for flexible NoSQL document storage. It also establishes **Zero-Trust Security** at the Edge by transforming the Spring Cloud API Gateway into an authoritative security perimeter that verifies JWTs and strips malicious headers before forwarding requests to downstream services.

## 2. Architecture Diagram

```mermaid
sequenceDiagram
    participant Client
    participant Gateway as Spring Cloud Gateway (Java)
    participant Filter as JwtAuthenticationFilter
    participant Discovery as Discovery Service (Go)
    participant DB as MongoDB Atlas

    Client->>Gateway: POST /api/products (Header: X-User-Role: ADMIN)
    Gateway->>Filter: Intercept Request
    Note over Filter: 1. Strip fake X-User-Role header<br/>2. Extract Bearer Token<br/>3. Verify cryptographic signature
    Filter-->>Gateway: Invalid/No Token? (401 Unauthorized)
    Note over Filter: 4. Extract role from claims<br/>5. Inject real X-User-Role
    Filter->>Discovery: Forward with Verified Role
    Note over Discovery: gin-gonic middleware checks X-User-Role
    Discovery-->>Gateway: Forbidden? (403 if not ADMIN)
    Discovery->>DB: Insert new Product Document
    Note over DB: Enforce Name uniqueness index
    DB-->>Discovery: MongoDB DuplicateKey Error?
    Discovery-->>Filter: Return 409 Conflict
    DB-->>Discovery: Success
    Discovery-->>Client: 201 Created
```

## 3. Database Strategy: Polyglot Persistence
For the Catalog (Discovery Service), we opted for **MongoDB (NoSQL)** instead of a relational database like PostgreSQL.
*   **Flexible Schema:** E-commerce products have highly variable attributes (e.g., a TV has "Refresh Rate", while a T-Shirt has "Size"). Document databases naturally support this polymorphic data shape without sparse columns or complex EAV (Entity-Attribute-Value) tables.
*   **Performance:** MongoDB's document model allows us to retrieve an entire product and its embedded variations in a single read operation without computationally expensive Joins.
*   **Idempotency & Data Integrity:** We enforce Idempotency for Product Administration by creating an application-side Unique Index on the `name` field during the Go application startup. This prevents duplicate entries safely at the database layer.
*   *Note on PostgreSQL:* We reserve strict, ACID-compliant relational databases (PostgreSQL) for Order and Payment processing (Phase 5), adhering to the "Database-per-Service based on Data Shape" microservice pattern.

## 4. API Contract

### Discovery Service Endpoints (Port 9002 base, routed via Gateway Port 8000)

| Method | Endpoint | Auth Required | Expected Headers | Success | Error Codes | Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GET** | `/api/products` | No | None | `200 OK` | `500 Server Error` | Gets paginated, filtered, or fuzzy-searched products. |
| **GET** | `/api/products/:id` | No | None | `200 OK` | `404 Not Found`, `400 Bad Request` | Retrieves a single product by its MongoDB ObjectID. |
| **POST** | `/api/products` | Yes (ADMIN) | `Authorization: Bearer <token>` | `201 Created` | `401 Unauthorized`, `403 Forbidden`, `409 Conflict` | Creates a new product. Unique name enforced. |
| **PUT** | `/api/products/:id` | Yes (ADMIN) | `Authorization: Bearer <token>` | `200 OK` | `401 Unauthorized`, `403 Forbidden`, `400 Bad Request` | Updates existing product details. |
| **DELETE** | `/api/products/:id` | Yes (ADMIN) | `Authorization: Bearer <token>` | `200 OK` | `401 Unauthorized`, `403 Forbidden`, `400 Bad Request` | Deletes a product by ID. |

## 5. Security Pattern: Zero Trust / Bouncer
The API Gateway serves as the authoritative boundary for external traffic, implementing a "Zero Trust" policy.
1.  **Header Sanitization:** Before parsing JWTs, the Gateway strips any incoming security-related headers (like `X-User-Role`) sent directly by external clients to prevent role spoofing.
2.  **Cryptographic Verification:** The `JwtAuthenticationFilter` validates the JWT signature using the same shared secret as the Auth Service.
3.  **Role Injection:** Upon successful validation, the Gateway extracts the trusted `role` claim and injects it into a fresh `X-User-Role` header.
4.  **Downstream Simplicity:** The Go Service doesn't need robust JWT parsing libraries or the shared secret. It runs lightweight middleware that merely trusts the API Gateway's injected `X-User-Role` header for its RBAC (Role-Based Access Control) rules.

## 6. Code Quality Audit & Architecture Hardening
To ensure the backend system is production-ready, highly resilient, and adheres to strict security standards, the following architectural hardening measures were applied during the final audit:

### Go Discovery Service Hardening
*   **Graceful Shutdown:** The Gin web server in `cmd/api/main.go` was updated to run in an asynchronous goroutine, listening for OS signals (`SIGINT`, `SIGTERM`). Upon termination, it initiates a native `srv.Shutdown(ctx)` with a 5-second deadline context. This guarantees that any active MongoDB reads/writes complete safely and network connections are closed securely without data corruption.
*   **Invalid ObjectID Error Handling:** The standard REST handlers for `GET`, `PUT`, and `DELETE` were updated to actively intercept and handle MongoDB `primitive.ErrInvalidHex` errors via `product_handler.go`. Instead of crashing or returning ambiguous `"500 Internal Server Error" / "404 Not Found"`, the `gin` router now correctly returns a pristine `"400 Bad Request"` when a malformed hexadecimal ID is provided by the client, maintaining strict API contract integrity.
*   **MongoDB Duplicate Constraint Identification:** Instead of generically checking for insertion failures, `product_handler.go` intercepts standard database duplication errors natively via `mongo.IsDuplicateKeyError(err)`. This allows the handler to specifically return a clean `"409 Conflict"` strictly resolving the idempotency issue.

### Java API Gateway Hardening
*   **Reactive Exception Handling:** In the reactive WebFlux layer (`JwtAuthenticationFilter.java`), massive Java stack traces associated with invalid JWT parsing were explicitly suppressed. Instead of allowing exceptions to crash the WebFlux mono chain—potentially leaking internal cryptographic dependencies—we implemented strict exception catching (`ExpiredJwtException`, `SignatureException`, `MalformedJwtException`).
*   **Quiet & Secure Rejections:** The filter now handles these cryptographic violations with standard `log.warn() / log.error()` SLF4j outputs, cleanly halting the ServerWebExchange filter chain mapping, and instantly terminating the request with a sanitized `401 Unauthorized` body.
*   **CORS Metadata Exposure:** Enabled explicit exposure of custom pagination metadata via `.exposedHeaders("X-Total-Count")` in `CorsConfig.java` and `GatewayConfig.java` to prevent WebKit browsers from silently stripping the header required by the Next.js admin portal.

### Go Content Pagination Hardening
*   **Deterministic MongoDB Sorting:** Discovered that pure date-based sorting (`created_at`) leads to pagination duplicate-shifting when items are seeded synchronously. Upgraded the `bson.D` sort layer in `product_repository.go` to sort deterministically via `created_at` AND the unique `_id` field (`{Key: "_id", Value: 1}`).
*   **Total Count Pre-Calculation:** Refactored `GetProducts` handler to execute a fast underlying count query, exposing true `total` values to Next.js clients via the `X-Total-Count` HTTP response header without breaking the internal `[]Product` JSON representation schema expected by other microservices.

---

## 7. Testing Strategy: Go Backend

To ensure strict modularity and prevent the test suite from requiring a real MongoDB connection, we implemented a robust **Dependency Injection (DI)** testing architecture.

### 7.1 Interface Segregation
The `product_handler.go` natively accepted a literal `mongo.Client`. We refactored this by introducing a `ProductRepository` interface:
```go
type ProductRepository interface {
	GetProducts(ctx context.Context, filter interface{}, findOptions *options.FindOptions) (*[]models.Product, error)
	CreateProduct(ctx context.Context, product *models.Product) error
}
```

### 7.2 testify/mock Implementation
Using the popular `testify/mock` framework, we created a `MockRepository` that intercepts DB calls and returns synthetic `models.Product` definitions.

### 7.3 Unit Test Coverage
We employ the `net/http/httptest` package to simulate HTTP requests against the Gin router natively:
*   **GetProducts (`GET /api/products`)**: Tested to ensure pagination (`page`, `limit`) and smart search queries correctly generate the BSON filters without panicking.
*   **CreateProduct (`POST /api/products`)**: Tested to guarantee that the `X-User-Role: ADMIN` header is respected, returning `403 Forbidden` if missing or invalid, and `201 Created` upon successful DB mocking.
