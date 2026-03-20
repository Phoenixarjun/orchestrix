# 🚪 Orchestrix Phase 2: API Gateway & Edge Security Detailed Architecture

**Status:** ✅ Completed
**Architecture:** API Gateway Pattern (Spring Cloud Gateway MVC)
**Date:** March 4, 2026

## 1. Phase Overview and Strategic Objectives

The core objective of Phase 2 was to construct a robust, high-performance **API Gateway** (`api-gateway`). In a microservices mesh, clients (web, mobile) should absolutely never communicate directly with backend services across varied ports. The API Gateway acts as the single unified entry point (the "Front Door") operating on Port `8080`.

This service is fundamentally responsible for three major distributed-systems tasks:
1. **Dynamic Routing:** Proxying requests to the appropriate internal microservices.
2. **Edge Security ("The Bouncer"):** Terminating and validating authentication tokens before traffic reaches internal subnets.
3. **Global Edge Resiliency:** Catching connection timeouts and internal failures before they cascade to the client ecosystem.

## 2. Technical Stack and Core Libraries

- **Language:** Java 25
- **Framework:** Spring Boot 4.0.3
- **Gateway Engine:** Spring Cloud Gateway MVC 5.0.0
- **Underlying Server:** Apache Tomcat (Servlet-based architecture)
- **Authentication Parsing:** JSON Web Token (JWT) via `jjwt` library
- **Routing Paradigm:** Functional Java configuration (instead of YAML)

---

## 3. Deep Dive: Architectural Implementations

### A. Compile-Safe Programmatic Routing (`GatewayConfig.java`)

A major architectural decision was made to entirely abandon legacy `.yml` or `.properties` based routing definitions. YAML representations are notoriously brittle, lacking syntax highlighting for logical errors, and susceptible to silent whitespace failure.

Instead, we utilized the new **Functional Router** paradigm introduced in Spring Cloud Gateway MVC. Routing is defined via a Spring `@Bean` returning a `RouterFunction<ServerResponse>`.

**Routing Topologies Implemented:**
1. **Public Routes (Auth Service):**
   - The gateway intercepts requests matching `/api/auth/**`.
   - Using `RequestPredicates.path` and `HandlerFunctions.http()`, the traffic is forwarded completely unfiltered to `http://localhost:9001` (The Auth Service).
   - This explicitly bypasses the security filter, as users logging in or registering inherently cannot possess a JWT yet.
2. **Protected Routes (Order Service & Future Services):**
   - Routes targeting downstream domains like `/api/orders/**` are configured with a strict `.filter(authenticationFilter)` injection.
   - Traffic is dynamically routed to `http://localhost:9002` only *after* the request has survived the Edge Security phase.

If a developer makes a typo in this Java configuration, the compiler halts the build. This compile-time safety prevents production routing outages.

### B. The Edge Security Filter ("The Bouncer")

The absolute most critical aspect of the gateway is the `AuthenticationFilter`, which implements `HandlerFilterFunction<ServerResponse, ServerResponse>`. This component completely centralizes security. Downstream microservices (like Order, Product, Inventory) are intentionally built to be "dumb" regarding cryptographic token validation. They rely entirely on the Gateway.

**The Filter Lifecycle:**
1. **Header Extraction:** The filter intercepts the inbound HTTP request and attempts to extract the `Authorization` header. If missing, or if it lacks the `Bearer ` prefix, the filter short-circuits and immediately returns a `401 Unauthorized` JSON payload.
2. **Cryptographic Parsing:** The token string is passed to `JwtUtil`. The utility uses the shared cryptographic `SecretKey` to parse the token mathematically.
3. **Implicit Validation:** Because it uses the `jjwt` parser, validation is inherent. If the signature was tampered with, a `SignatureException` is thrown. If the token is too old, an `ExpiredJwtException` is thrown. If it's malformed garbage, a `MalformedJwtException` is thrown.
4. **Identity Propagation (The "Trust Header" Pattern):** Assuming validation succeeds, the filter extracts the `sub` (User ID) and custom `role` claims defined during Phase 1. 
   - The Gateway constructs a **mutated duplicate** of the original `ServerRequest`.
   - It statically injects `X-User-Id` and `X-User-Role` as raw HTTP headers.
   - The mutated request is then passed down the chain via `next.handle(modifiedRequest)`.
   
Because of this pattern, internal microservices only ever read standard HTTP headers to determine identity, drastically reducing CPU overhead across the internal network mesh.

### C. Performance Optimization in Cryptography

Parsing tokens at the edge implies high throughput. Recalculating the cryptographic Hash-Based Message Authentication Code (HMAC) byte array for the `SecretKey` on every single incoming HTTP request creates a massive computational bottleneck.

In `JwtUtil`, the Base64 decoding of the application secret and the instantiation of the `SecretKey` happen exactly **once** via constructor injection when the Spring Application Context initializes. All subsequent thousands of requests per minute share this pre-calculated immutable key in memory, drastically maximizing request latency efficiency.

---

## 4. Edge Resilience & Error Encapsulation

Just as in Phase 1, we implemented extreme rigor around error responses. When an API client receives a failure, it must be parseable.

### Security Exception Mapping
Caught security exceptions inside the `AuthenticationFilter` bypass normal Spring controller advice because they occur at the servlet perimeter. Thus, the filter explicitly constructs its own `ServerResponse.status(HttpStatus.UNAUTHORIZED).body(errorResponse)` maps.
- **"JWT token is expired"** specifically flags timeouts for clients to trigger a refresh flow.
- **"JWT signature is invalid"** flags malicious tampering.

### Upstream Service Failure Protection
A microservice architecture guarantees that, eventually, an internal service will crash or go offline. If the Gateway attempts to forward traffic to `localhost:9002` (Order Service) but the service is down, the underlying HTTP client throws a `java.net.ConnectException`.

We implemented a `@RestControllerAdvice` within the gateway. When a `ConnectException` bubbles up from the routing tier, the `GlobalExceptionHandler` intercepts it. Instead of the Gateway failing or dropping the TCP connection abruptly, it gracefully returns a formatted JSON `503 Service Unavailable` response to the client. This contains the failure domain and protects the Gateway’s CPU threads from stalling.

### Cross-Origin Resource Sharing (CORS)

As the entry point for all frontend traffic, the Gateway must manage Cross-Origin restrictions globally. We created a `CorsConfig` declaring a `WebMvcConfigurer` bean.
- It explicitly maps all routes (`/**`) to allow traffic originating strictly from `http://localhost:3000` (the planned React/Next.js frontend).
- It permits required HTTP verbs (`GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`).
- It enables `allowCredentials(true)` to ensure cookies or specific authentication headers can traverse the browser security boundaries safely.
