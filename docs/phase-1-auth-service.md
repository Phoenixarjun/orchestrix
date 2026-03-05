# 🛡️ Orchestrix Phase 1: Identity Provider (Auth-Service) Detailed Architecture

**Status:** ✅ Completed
**Architecture:** Hexagonal (Ports & Adapters)
**Date:** March 3-4, 2026

## 1. Phase Overview and Strategic Objectives

The primary objective of Phase 1 was to establish a highly secure, stateless, and horizontally scalable **Identity Provider** (`auth-service`). In a microservices ecosystem, centralized authentication is paramount. This service acts as the absolute "Source of Truth" for user identity, credentials, and role-based access control (RBAC).

Unlike monolithic applications that rely on stateful, server-side sessions (e.g., `JSESSIONID`), Orchestrix requires a completely decoupled approach. We elected to use **JSON Web Tokens (JWT)** to allow downstream services to verify user identity cryptographically without needing to make continuous network calls back to the authorization server or a shared database.

## 2. Technical Stack and Core Libraries

- **Language:** Java 25
- **Framework:** Spring Boot 4.0.3
- **Security Engine:** Spring Security 6.x
- **Token Standard:** JSON Web Token (JWT) via `jjwt` library
- **Persistence Layer:** Spring Data JPA with Hibernate
- **Database Engine:** PostgreSQL 16.13 (Dockerized container)
- **Database Migrations:** Flyway (Versioned SQL script execution)
- **Hashing Algorithm:** BCrypt (`BCryptPasswordEncoder`)

---

## 3. Deep Dive: Architectural Implementations

### A. Evolutionary Database Design (Flyway & PostgreSQL)

The foundation of the identity provider is a hardened data layer. We implemented Flyway for version-controlled database migrations, ensuring identical schema deployments across all environments.

**Schema Analysis (`users` table):**
- **Primary Key Integrity:** We completely avoided auto-incrementing integers (`SERIAL` or `BIGINT`) to mitigate Insecure Direct Object Reference (IDOR) and user enumeration attacks. Instead, the primary key is a `UUID`, generated automatically via a `@PrePersist` lifecycle callback in JPA (`this.id = UUID.randomUUID()`).
- **Data Indexing:** The `email` column is marked `UNIQUE` and acts as the primary lookup index during authentication flows, guaranteeing $O(1)$ search complexity.
- **Cryptographic Storage:** The `password_hash` column never stores plaintext. It exclusively stores BCrypt hashes, which include built-in random salting to defeat rainbow table attacks.
- **Concurrency Control:** We implemented **Principal-Level Optimistic Locking**. The `UserEntity` class includes a `@Version` field (`private Integer version;`). If two parallel transactions attempt to modify the same user record simultaneously, JPA will throw an `OptimisticLockException`, preventing silent data overwrites.
- **Audit Trails:** A `created_at` timestamp is permanently locked (`updatable = false`) during the initial persist phase.

### B. Hexagonal Architecture (Domain-Driven Design)

We adhered strictly to the "Inside-Out" architectural pattern, preventing infrastructure logic (like HTTP or databases) from polluting our core business rules.

1. **Domain Layer:** The `UserEntity` encapsulates the state of the user. Exceptions like `InvalidCredentialsException` and `UserAlreadyExistsException` belong here, representing domain-specific violations rather than HTTP errors.
2. **Application (Ports) Layer:** The `AuthUseCase` interface serves as the primary entry point. The `AuthService` implementation orchestrates business rules (e.g., checking if an email exists, hashing a password, delegating to `JwtService` for token generation).
3. **Infrastructure (Adapters) Layer:** 
   - **Web Adapter:** `AuthController` maps HTTP requests to UseCases.
   - **Persistence Adapter:** `UserRepository` extends `JpaRepository` to abstract Postgres queries.

### C. Advanced Security Hardening

- **Spring Security Configuration:** The `SecurityConfig` class is heavily customized.
   - `csrf(csrf -> csrf.disable())`: Cross-Site Request Forgery protection is explicitly disabled. This is safe because REST APIs utilizing stateless JWTs sent via Authorization headers are inherently immune to CSRF.
   - `sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))`: This is the **most critical** configuration. It explicitly forbids Spring Security from ever creating an `HttpSession`, enforcing total statelessness.
   - `authorizeHttpRequests`: The boundary is drawn where `/api/auth/**` is entirely open (`permitAll()`), while all other unmapped requests require authentication.

- **Data Transfer Object (DTO) Validation:**
   - Instead of manual validation, we leverage Jakarta Validation (`@Valid`) on `RegisterRequest` and `LoginRequest` records.
   - The password policy is ruthlessly enforced via Regex: `^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=!]).{8,}$`. This mandates: minimum 8 characters, one number, one lowercase, one uppercase, and one special character. Validations fail at the controller boundary before business logic ever executes.

---

## 4. Distributed Systems Cryptography & Token Generation

The `JwtService` handles the cryptographic generation of tokens using the `jjwt` library.

### Cryptographic Signing
The system uses an **HS384** (HMAC with SHA-384) signing algorithm. The `SecretKey` is instantiated from a Base64-encoded environment variable (`application.security.jwt.secret-key`).

```java
private SecretKey getSignInKey() {
    byte[] keyBytes = io.jsonwebtoken.io.Decoders.BASE64.decode(secretKey);
    return Keys.hmacShaKeyFor(keyBytes);
}
```

### JWT Claims Payload
When a token is minted (`Jwts.builder()`), it is strictly packed with only necessary identity information:
- **`sub` (Subject):** The user's UUID (`user.getId().toString()`).
- **`email` (Custom Claim):** For display utility on the frontend.
- **`role` (Custom Claim):** Injected as `ROLE_CUSTOMER`. This is paramount, as the API Gateway relies entirely on this claim to authorize downstream requests based on RBAC.
- **`iat` & `exp`:** Issued At and Expiration (set strictly to 24 hours, or 86,400,000 milliseconds).

---

## 5. Resilience: Global API Exception Handling

To ensure clients (like React/Next.js) can reliably parse errors, we implemented a robust `@RestControllerAdvice` named `GlobalExceptionHandler`. This intercepts exceptions deeply embedded in the application and transforms them into consistent, standardized JSON responses.

### Exception Mappings
1. **`MethodArgumentNotValidException` -> 400 Bad Request:** Intercepts DTO validation failures (e.g., weak passwords, invalid emails). It dynamically extracts the specific validation message (`ex.getBindingResult().getFieldErrors()`) and surfaces it to the user.
2. **`InvalidCredentialsException` -> 401 Unauthorized:** Thrown by `AuthService` when either an email is not found or a BCrypt password hash does not match. **Security Note:** The error message ("Invalid email or password") is intentionally identical for both failure modes to prevent user enumeration reconnaissance.
3. **`UserAlreadyExistsException` -> 409 Conflict:** Thrown when a registration attempt violates the database `UNIQUE` constraint on the email column.
4. **`Exception.class` -> 500 Internal Server Error:** A global safety net to catch null pointers or database outages, guaranteeing a stack trace never leaks to the client envelope.

### Standardized JSON Envelope
Every error universally returns a `LinkedHashMap` containing:
- `timestamp` (ISO 8601 representation)
- `status` (Integer HTTP code)
- `error` (String textual representation of the code)
- `message` (Developer or User-friendly description)
- `path` (The exact endpoint URI that failed)

This absolute consistency ensures the frontend can map errors programmatically without nested generic `try/catch` checks.
