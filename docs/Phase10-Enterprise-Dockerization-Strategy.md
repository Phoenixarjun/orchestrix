# Phase 10: Enterprise Dockerization Strategy

## Document Information
- **Phase**: 10
- **Version**: 1.0
- **Date**: April 2026
- **Author**: Platform Engineering Team
- **Classification**: Technical Specification

---

## 1. Architecture Overview

### 1.1 24-Container Topology

The Orchestrix platform employs a polyglot microservices architecture deployed as 24 distinct containers across the Docker Compose development environment. This topology is organized into five primary tiers:

| Tier | Container Count | Services |
|------|-----------------|----------|
| Data Layer | 9 | PostgreSQL (8 databases), ClickHouse (1 OLAP) |
| Cache Layer | 5 | Valkey (distributed caches) |
| Event Layer | 2 | Redpanda (broker), Redpanda Console |
| Compute Layer | 5 | Java (4), Go (3), Python (1) services |
| Observability | 4 | Zipkin, OTel Collector, Prometheus, Grafana |

### 1.2 Container Inventory

| # | Service Name | Technology | Port | Purpose |
|---|--------------|------------|------|---------|
| 1 | postgres-order | PostgreSQL 16 | 5432 | Order management persistence |
| 2 | postgres-saga | PostgreSQL 16 | 5433 | Saga state orchestration |
| 3 | postgres-payment | PostgreSQL 16 | 5434 | Payment processing |
| 4 | postgres-auth | PostgreSQL 16 | 5435 | Authentication/Authorization |
| 5 | postgres-user | PostgreSQL 16 | 5436 | User profiles |
| 6 | postgres-inventory | PostgreSQL 16 | 5437 | Inventory management |
| 7 | postgres-bpo | PostgreSQL 16 | 5438 | Business Process Operations |
| 8 | postgres-ai | pgvector | 5439 | Vector embeddings & AI telemetry |
| 9 | postgres-engagement | PostgreSQL 16 | 5440 | Comments, likes, interactions |
| 10 | clickhouse | ClickHouse | 8123/9000 | Analytics OLAP |
| 11 | valkey | Valkey 8.0 | 6379 | Product cache |
| 12 | valkey-cart | Valkey 8.0 | 6380 | Shopping cart |
| 13 | valkey-inventory | Valkey 8.0 | 6381 | Inventory cache |
| 14 | valkey-ai | Valkey 8.0 | 6382 | AI service cache |
| 15 | valkey-engagement | Valkey 8.0 | 6383 | Engagement cache |
| 16 | redpanda | Redpanda | 9092/8081 | Event streaming |
| 17 | api-gateway | Java 21 (Spring) | 8000 | Entry point routing |
| 18 | auth-service | Java 25 (Spring) | 9001 | JWT issuance & validation |
| 19 | user-service | Java 21 (Spring) | 8083 | User CRUD |
| 20 | saga-orchestrator | Java 21 (Spring) | 9004 | Choreography engine |
| 21 | order-service | Java 21 (Spring) | 9003 | Order intake |
| 22 | inventory-service | Java 21 (Spring) | 9005 | Stock management |
| 23 | payment-service | Java 21 (Spring) | 9006 | Payment processing |
| 24 | bpo-service | Java 21 (Spring) | 9007 | BPO operations |

---

## 2. Containerization Strategy

### 2.1 Multi-Stage Build Patterns

The platform employs language-specific multi-stage builds to minimize image size and attack surface.

#### Java (Maven + Spring Boot)

```dockerfile
# Stage 1: Builder
FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -Dmaven.test.skip=true -B

# Stage 2: Runner
FROM eclipse-temurin:21-jre-alpine AS runner
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
RUN chown -R appuser:appgroup /app
USER appuser
EXPOSE 8000
ENTRYPOINT ["java", "-jar", "app.jar"]
```

**Rationale**: 
- Uses Alpine-based JRE (~80MB vs 250MB+ for full JDK)
- Separates build-time dependencies from runtime
- Non-root user execution for security

#### Go (Gin Framework)

```dockerfile
# Stage 1: Builder
FROM golang:alpine AS builder
RUN apk add --no-cache ca-certificates gcc musl-dev
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o discovery-service ./cmd/api/main.go

# Stage 2: Runner
FROM alpine:latest
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /app/discovery-service .
EXPOSE 9011
ENTRYPOINT ["./discovery-service"]
```

**Rationale**:
- CGO_ENABLED=0 produces statically linked binary
- Alpine base (~5MB) contains only CA certs
- Single binary deployment, no runtime dependencies

#### Python (FastAPI + Uvicorn)

```dockerfile
# Stage 1: Builder
FROM python:3.12-slim AS builder
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
ENV PYTHONUNBUFFERED=1 UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
WORKDIR /app
COPY pyproject.toml ./
RUN uv venv /app/.venv && . /app/.venv/bin/activate && uv pip install --no-cache -r pyproject.toml

# Stage 2: Runner
FROM python:3.12-slim AS runner
RUN addgroup --gid 1000 appgroup && adduser --uid 1000 --ingroup appgroup appuser
WORKDIR /app
COPY --from=builder /app/.venv /app/.venv
COPY --chown=appuser:appgroup . .
USER appuser
ENV PATH="/app/.venv/bin:$PATH"
EXPOSE 9008
ENTRYPOINT ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "9008"]
```

**Rationale**:
- Uses `uv` for ultra-fast dependency resolution
- Virtual environment isolates runtime from base Python
- Pre-compiled bytecode reduces startup time

### 2.2 Image Size Comparison

| Service | Technology | Base Image | Final Size | Reduction |
|---------|------------|------------|------------|-----------|
| api-gateway | Java 21 | eclipse-temurin:21 | ~280MB | 85% vs single-stage |
| discovery-service | Go 1.23 | alpine | ~15MB | 95% vs debian |
| ai-service | Python 3.12 | python:3.12-slim | ~180MB | 40% vs full Python |

---

## 3. Network Topology

### 3.1 Docker Internal DNS

Docker Compose creates an internal network with DNS-based service discovery. Each service container is reachable by its service name defined in `docker-compose.dev.yml`.

#### Service Discovery Mapping

| Internal Hostname | External Port | Purpose |
|------------------|---------------|---------|
| postgres-order | 5432 | Order DB |
| postgres-saga | 5433 | Saga DB |
| postgres-auth | 5435 | Auth DB |
| redpanda | 29092 | Kafka broker (internal) |
| valkey-ai | 6379 | AI cache |
| clickhouse | 9000 | ClickHouse native |

#### Network Configuration

```yaml
# Implicit default network (bridge)
networks:
  default:
    driver: bridge
    ipam:
      driver: default
      config:
        - subnet: 172.20.0.0/16
```

### 3.2 Service-to-Service Communication

Services communicate via internal DNS hostnames defined in the `environment` section:

```yaml
# Example: Discovery Service connecting to Kafka
discovery-service:
  environment:
    - KAFKA_BROKER=redpanda:29092
    - REDIS_HOST=valkey-ai:6379

# Example: AI Service connecting to PostgreSQL
ai-service:
  environment:
    - DATABASE_URL=postgresql+asyncpg://ai_admin:ai_password@postgres-ai:5432/ai_db
```

---

## 4. Environment Management

### 4.1 Centralized .env Architecture

The platform uses a layered environment variable injection strategy:

#### File Structure

```
infra/
├── .env                    # Shared defaults (gitignored)
├── .env.local             # Local overrides (gitignored)
├── docker-compose.dev.yml  # Composition definition
└── otel-collector-config.yaml
```

#### Variable Injection Flow

| Layer | Source | Scope |
|-------|--------|-------|
| Base | `infra/.env` | All services |
| Override | `infra/.env.local` | Developer local |
| Compose | `docker-compose.dev.yml` | Service-specific |

#### Key Environment Variables

| Variable | Default Value | Used By |
|----------|---------------|---------|
| `ZIPKIN_TRACE_URL` | `http://zipkin:9411/api/v2/spans` | All Java/Go services |
| `OTEL_COLLECTOR_URL` | `http://otel-collector:4318` | Python (ai-service) |
| `KAFKA_BROKER` | `redpanda:29092` | All async services |
| `POSTGRES_*` | Service-specific credentials | All DB-dependent services |

### 4.2 Environment Variable Mapping by Tier

#### Compute Tier

```yaml
api-gateway:
  environment:
    - SERVICES_AUTH_URL=http://auth-service:9001
    - SERVICES_CATALOG_URL=http://discovery-service:9011
    - SERVICES_ORDER_URL=http://order-service:9003
    - MANAGEMENT_ZIPKIN_TRACING_ENDPOINT=${ZIPKIN_TRACE_URL}
```

#### Data Tier

```yaml
postgres-auth:
  environment:
    - POSTGRES_USER=auth_user
    - POSTGRES_PASSWORD=auth_password
    - POSTGRES_DB=auth_db
```

---

## 5. Health & Lifecycle Management

### 5.1 Health Check Configuration

The platform implements tiered health checks with varying strictness based on service dependencies.

#### PostgreSQL Health Check

```yaml
postgres-auth:
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U auth_user -d auth_db"]
    interval: 5s
    timeout: 5s
    retries: 5
```

#### ClickHouse Health Check (Extended Startup)

```yaml
clickhouse:
  healthcheck:
    test: ["CMD", "clickhouse-client", "--user", "analytics_admin", "--password", "analytics_password", "--query", "SELECT 1"]
    interval: 10s
    timeout: 5s
    retries: 5
    start_period: 60s  # ClickHouse requires extended initialization
```

#### Service Health Check

```yaml
api-gateway:
  healthcheck:
    test: ["CMD", "wget", "--spider", "-q", "-O", "-", "http://localhost:8000/actuator/health"]
    interval: 10s
    timeout: 5s
    retries: 10
    start_period: 60s  # Java Spring Boot has slow startup
```

### 5.2 Cascading Startup Dependencies

The `depends_on` directive with `condition` ensures proper service initialization order:

#### Dependency Graph

```yaml
api-gateway:
  depends_on:
    valkey-ai:
      condition: service_healthy  # Requires Redis operational

engagement-service:
  depends_on:
    postgres-engagement:
      condition: service_healthy   # Requires DB ready
    valkey-engagement:
      condition: service_started  # Cache can be warm
    redpanda:
      condition: service_started # Broker can accept connections
```

#### Startup Sequence

1. **Phase 1**: Infrastructure (DBs, Caches, Broker)
2. **Phase 2**: Observability (Zipkin, OTel Collector)
3. **Phase 3**: Compute Services (Java, Go, Python)
4. **Phase 4**: API Gateway
5. **Phase 5**: Frontend

### 5.3 Health Status Mapping

| Condition | Service | Wait For |
|-----------|---------|----------|
| `service_healthy` | PostgreSQL, ClickHouse | `pg_isready` / `clickhouse-client` |
| `service_healthy` | Valkey | `valkey-cli ping` |
| `service_started` | Redpanda | Container start |
| `service_healthy` | API Gateway | HTTP 200 on `/actuator/health` |
| `service_started` | Go/Python services | Process start |

---

## 6. Security Considerations

### 6.1 Non-Root Execution

All service containers run as non-root users:

- **Java**: `appuser` (UID 1000)
- **Go**: Default root (Alpine minor attack surface)
- **Python**: `appuser` (UID 1000)

### 6.2 Secrets Management

| Secret Type | Storage | Injection |
|-------------|---------|-----------|
| Database passwords | Docker env vars | `environment:` section |
| API keys | `.env.local` | `env_file:` |
| Credentials | Docker secrets (production) | Runtime injection |

---

## 7. Volumes & Persistence

### 7.1 Named Volumes

```yaml
volumes:
  pg_order_data:        # PostgreSQL data directory
  valkey_product_data:  # Valkey AOF/RDB persistence
  clickhouse_data:      # ClickHouse store
  prometheus_data:     # Time-series retention
```

### 7.2 Volume Mount Strategy

| Type | Use Case | Example |
|------|----------|---------|
| Named volumes | Data persistence | `pg_*_data`, `valkey_*_data` |
| Bind mounts | Configuration | `./otel-collector-config.yaml:/etc/...` |
| tmpfs | Ephemeral storage | Not used (production consideration) |

---

## 8. Build Optimization

### 8.1 Build Caching Strategy

```
Layer Order (optimized):
1. System dependencies (apt/apk/pip install)
2. Package manager files (pom.xml, go.mod, pyproject.toml)
3. Application source code
4. Build artifacts
```

### 8.2 Build Context Optimization

Each service uses focused build context to minimize transfer time:

```yaml
discovery-service:
  build:
    context: ../backend/discovery-service
    dockerfile: Dockerfile
```

---

## Appendix A: Docker Commands Reference

```bash
# Start all services
docker-compose -f docker-compose.dev.yml up -d

# View service status
docker-compose -f docker-compose.dev.yml ps

# View logs
docker-compose -f docker-compose.dev.yml logs -f api-gateway

# Rebuild specific service
docker-compose -f docker-compose.dev.yml build --no-cache discovery-service

# Stop all services
docker-compose -f docker-compose.dev.yml down
```

---

## Appendix B: Port Mapping Reference

| Service | Internal | External | Protocol |
|---------|----------|----------|----------|
| API Gateway | 8000 | 8000 | HTTP |
| Auth Service | 9001 | 9001 | HTTP |
| User Service | 8083 | 8083 | HTTP |
| Discovery Service | 9011 | 9011 | HTTP |
| Order Service | 9003 | 9003 | HTTP |
| Inventory Service | 9005 | 9005 | HTTP |
| Payment Service | 9006 | 9006 | HTTP |
| BPO Service | 9007 | 9007 | HTTP |
| AI Service | 9008 | 9008 | HTTP |
| Engagement Service | 9009 | 9009 | HTTP |
| Analytics Service | 9010 | 9010 | HTTP |
| Frontend | 3000 | 3000 | HTTP |
| Zipkin | 9411 | 9411 | HTTP |
| Prometheus | 9090 | 9090 | HTTP |
| Grafana | 3000 | 3005 | HTTP |
| Redpanda | 9092 | 9092 | Kafka |
| ClickHouse | 8123 | 8123 | HTTP |

---

*Document Version: 1.0*
*Last Updated: April 2026*