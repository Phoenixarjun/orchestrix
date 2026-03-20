# Phase 6 Testing Infrastructure Documentation

## Overview

Phase 6 establishes a comprehensive Quality Assurance Framework that ensures reliability, consistency, and correctness across the distributed e-commerce platform. The testing infrastructure is designed to validate both individual components and cross-service interactions within the saga-based transaction system.

---

## Testing Stack

### Backend Testing

| Technology | Purpose |
|------------|---------|
| **JUnit 5** | Primary testing framework providing advanced features such as nested tests, parameterized tests, and dynamic test instances |
| **Mockito** | Mocking framework for isolating units under test by replacing external dependencies with controlled mocks |
| **Testcontainers** | Provides lightweight, throwaway instances of PostgreSQL and Redis databases that run in Docker containers |
| **Spring Boot Test** | Integration testing support with `@SpringBootTest`, `@DataJpaTest`, and web slice testing annotations |

### Frontend Testing

| Technology | Purpose |
|------------|---------|
| **Jest** | JavaScript testing framework with built-in mocking capabilities and assertion libraries |
| **React Testing Library** | Component testing approach that emphasizes testing behavior over implementation details |

---

## Backend Strategies

### Unit Testing

Unit tests focus exclusively on isolated business logic within the Service layer. Each service is tested in complete isolation with all dependencies mocked, ensuring that:

- Business rules are validated independently of infrastructure concerns
- Repository interactions are stubbed to return controlled data
- External service calls (Kafka publishers, Redis operations) are replaced with test doubles
- Edge cases and error conditions can be exercised without complex setup

### Integration Testing

Integration tests leverage Testcontainers to launch real database instances, enabling verification of:

- **Transactional Boundaries**: Ensuring that operations committed within a transaction are properly persisted and isolated
- **Repository Queries**: Validating that custom JPQL queries, pessimistic locking behavior, and data retrieval patterns execute correctly against actual database constraints
- **Outbox Pattern**: Verifying that events are correctly written to the outbox table and processed reliably

The integration test suite includes transaction commit tests that manually trigger `afterCommit()` callbacks to verify that side effects occur only after successful transaction completion.

### Concurrency Testing

Concurrency scenarios are validated using `CountDownLatch` and multi-threaded test execution. This approach is particularly critical for the Payment Service, where:

- Pessimistic locking mechanisms are exercised under concurrent load
- Race conditions between simultaneous payment requests are detected
- Double-spend prevention logic is verified to function correctly under stress

Tests spawn multiple threads that attempt concurrent operations on the same resources, asserting that the system maintains data integrity and prevents unauthorized state transitions.

---

## Frontend Strategies

### State Management Testing

Zustand store logic is tested to validate:

- Correct state mutations triggered by actions
- Computed selectors returning expected values
- Optimistic UI rollback behavior when server-side operations fail
- Cart merging logic when anonymous users authenticate

### Secure Fetching

The global `401` interceptor logic is tested to ensure:

- Unauthorized responses trigger automatic redirection to the login page
- Refresh token mechanisms function correctly
- Authentication state is properly synchronized across application tabs

---

## Key Scenarios Covered

### End-to-End Checkout Happy Paths

The integration test suite validates complete checkout flows from cart operations through order creation, confirming that all saga steps execute in sequence and that order state transitions are correctly persisted.

### Saga State Machine Transitions

Tests verify each valid state transition within the order saga:

- `CREATED` → `PENDING_INVENTORY` → `INVENTORY_RESERVED` → `PENDING_PAYMENT` → `COMPLETED`
- Compensation paths when inventory reservation or payment processing fails
- Timeout handling for sagas stuck in intermediate states

### Wallet Double-Spend Prevention

Concurrency tests validate that the wallet reservation system prevents double-spending by:

- Acquiring pessimistic locks before balance modifications
- Rejecting concurrent deduction attempts on the same wallet
- Properly rolling back failed transactions without corrupting balance state

### Anonymous-to-Authenticated Cart Merging

Cart service tests verify the cart merging logic that occurs when a guest user authenticates, ensuring that:

- Items from the anonymous cart are transferred to the authenticated user's cart
- Quantity conflicts are resolved according to business rules
- Duplicate products are handled correctly during merge

---

## Note on Future Hardening

The current test suite establishes a solid foundation for quality assurance. However, deep-tissue coverage and rigorous edge-case expansion are scheduled for the project's final **"Hardening & Optimization"** phase. This future phase will focus on:

- Expanding boundary value analysis for numerical operations
- Adding chaos engineering principles to test resilience
- Implementing property-based testing for complex domain objects
- Enhancing mutation testing to identify untested code paths
- Increasing stress test coverage for high-concurrency scenarios
