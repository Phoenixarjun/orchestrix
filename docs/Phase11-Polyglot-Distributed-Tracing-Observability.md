# Phase 11: Polyglot Distributed Tracing & Observability

## Document Information
- **Phase**: 11
- **Version**: 1.0
- **Date**: April 2026
- **Author**: Platform Engineering Team
- **Classification**: Technical Specification

---

## 1. Executive Summary

This document details the distributed tracing architecture implemented in the Orchestrix platform. The system successfully achieves full-stack observability across a polyglot environment comprising Java (Spring Boot), Go (Gin), and Python (FastAPI) services. The implementation resolved a critical cross-service tracing gap—identified as the "Baton Pass" issue—where trace context was lost during WebFlux gateway forwarding.

---

## 2. The Observability Stack

### 2.1 Component Overview

| Component | Technology | Port | Role |
|-----------|------------|------|------|
| Zipkin | openzipkin/zipkin | 9411 | Storage & UI for traces |
| OTel Collector | otel/opentelemetry-collector-contrib | 4318 | OTLP-to-Zipkin bridge |
| Prometheus | prom/prometheus | 9090 | Metrics scrapping & storage |
| Grafana | grafana/grafana | 3005 | Visualization dashboards |

### 2.2 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Orchestrix Observability                       │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐               │
│  │   Java       │    │    Go        │    │   Python     │               │
│  │  Services    │    │  Services    │    │  Services    │               │
│  │  (Micrometer)│    │   (OTel)     │    │   (OTel)     │               │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘               │
│         │                   │                   │                        │
│         ▼                   ▼                   ▼                        │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐               │
│  │ Zipkin       │    │   Zipkin     │    │  OTel        │               │
│  │ Direct       │    │   Direct     │    │  Collector   │               │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘               │
│         │                   │                   │                        │
│         └───────────────────┴───────────────────┘                        │
│                             │                                           │
│                             ▼                                           │
│                    ┌────────────────┐                                   │
│                    │    Zipkin      │                                   │
│                    │    Storage     │                                   │
│                    │    (9411)      │                                   │
│                    └────────────────┘                                   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2.3 Component Details

#### Zipkin (Trace Storage & UI)

- **Image**: `openzipkin/zipkin`
- **Endpoint**: `http://zipkin:9411/api/v2/spans`
- **Storage**: In-memory (development) / Elasticsearch (production)
- **Purpose**: Aggregates traces from all services, provides visualization UI

#### OTel Collector (Protocol Bridge)

- **Image**: `otel/opentelemetry-collector-contrib:latest`
- **Endpoint**: `http://otel-collector:4318` (HTTP/OTLP)
- **Purpose**: Receives OTLP-format traces from Python services, converts to Zipkin format

#### Configuration

```yaml
# otel-collector-config.yaml
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318

exporters:
  zipkin:
    endpoint: "http://zipkin:9411/api/v2/spans"

service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [zipkin]
```

---

## 3. Distributed Tracing Flow

### 3.1 Request Journey

A complete trace originates at the API Gateway and propagates through multiple services:

```
[User Request]
      │
      ▼
┌─────────────────┐
│  API Gateway    │ ◄─── Trace Start (B3 Headers Generated)
│  (Java/Spring)  │
└────────┬────────┘
         │
         │ HTTP (B3: X-B3-TraceId, X-B3-SpanId)
         ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│ Discovery Svc   │  │   Auth Svc     │  │   User Svc      │
│    (Go/Gin)     │  │   (Java)       │  │   (Java)        │
└────────┬────────┘  └────────┬────────┘  └────────┬────────┘
         │                   │                   │
         ▼                   ▼                   ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  Order Svc     │  │  Inventory Svc  │  │    AI Svc       │
│   (Java)       │  │   (Java)        │  │   (Python)     │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

### 3.2 Trace Context Propagation

Each service performs the following:

1. **Extract**: Read B3 headers from incoming request
2. **Attach**: Associate trace context with current span
3. **Create**: Generate child span for current operation
4. **Inject**: Add B3 headers to outgoing requests
5. **Export**: Send completed span to Zipkin

---

## 4. B3 Context Propagation Implementation

### 4.1 Header Specification

B3 (Big Bang Trace) is a trace context propagation format with single and multi-value formats:

| Header | Description | Example |
|--------|-------------|---------|
| `X-B3-TraceId` | 16-character hex trace ID | `463ac35c9f6413ad48485a3953bb6124` |
| `X-B3-SpanId` | 16-character hex span ID | `0020000000000000` |
| `X-B3-ParentSpanId` | Parent span ID (optional) | `0020000000000001` |
| `X-B3-Sampled` | Sampling decision (1=keep) | `1` |
| `X-B3-Flags` | Debug flag (optional) | `1` |

### 4.2 Java Implementation (Micrometer)

**Configuration**: `TracingConfig.java`

```java
@Configuration
public class TracingConfig {

    @Value("${management.zipkin.tracing.endpoint:http://zipkin:9411/api/v2/spans}")
    private String zipkinEndpoint;

    @Bean
    public ZipkinConnectionDetails zipkinConnectionDetails() {
        return () -> zipkinEndpoint;
    }
}
```

**Environment Variable**: Spring Boot Auto-configuration reads:

```yaml
management:
  zipkin:
    tracing:
      endpoint: ${ZIPKIN_TRACE_URL}
```

### 4.3 Go Implementation (OpenTelemetry)

**Propagator Registration**: `internal/tracing/tracing.go`

```go
import (
    "go.opentelemetry.io/contrib/propagators/b3"
    "go.opentelemetry.io/otel"
    "go.opentelemetry.io/otel/propagation"
)

func InitTracing(serviceName string) *sdktrace.TracerProvider {
    // ... exporter setup ...
    
    otel.SetTextMapPropagator(propagation.NewCompositeTextMapPropagator(
        b3.New(),
    ))
    
    return tp
}
```

**Middleware Injection**: `cmd/api/main.go` (Gin)

```go
import "go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"

func main() {
    tracing.InitTracing("discovery-service")
    
    router := gin.Default()
    router.Use(otelgin.Middleware("discovery-service"))
    
    // ... routes ...
}
```

### 4.4 Python Implementation (OpenTelemetry)

**Tracing Setup**: `main.py`

```python
from opentelemetry import trace, propagate
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.propagators.b3 import B3MultiFormat
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor

def setup_otel_tracing(app: FastAPI):
    otel_endpoint = os.getenv("OTEL_COLLECTOR_ENDPOINT", "http://otel-collector:4318")
    
    trace.set_tracer_provider(
        TracerProvider(resource=Resource.create({SERVICE_NAME: "ai-service"}))
    )
    
    # Send to OTel Collector (OTLP format)
    otel_exporter = OTLPSpanExporter(endpoint=otel_endpoint, insecure=True)
    trace.get_tracer_provider().add_span_processor(
        BatchSpanProcessor(otel_exporter)
    )
    
    # B3 propagation for incoming requests
    trace_propagator = B3MultiFormat()
    propagate.set_global_textmap(trace_propagator)
    
    # Auto-instrument FastAPI
    FastAPIInstrumentor.instrument_app(app)
```

---

## 5. The OTel Bridge Strategy

### 5.1 Problem Statement

The Python `ai-service` encountered dependency conflicts when attempting to use the Zipkin exporter directly:

```
Conflicting Dependencies:
- opentelemetry-exporter-zipkin (requires grpcio < 1.50)
- fastapi, uvicorn (require grpcio > 1.50)
```

### 5.2 Solution: OTLP-to-Zipkin Bridge

Instead of direct Zipkin export, Python services send OTLP-format traces to the OTel Collector, which performs protocol translation:

```
┌─────────────┐      OTLP (4318)      ┌─────────────┐     Zipkin      ┌──────────┐
│   Python    │ ─────────────────────▶│   OTel      │ ──────────────▶│  Zipkin  │
│  (ai-service│                      │  Collector  │                 │          │
└─────────────┘                      └─────────────┘                 └──────────┘
```

### 5.3 Environment Configuration

```yaml
# docker-compose.dev.yml
ai-service:
  environment:
    - OTEL_COLLECTOR_ENDPOINT=${OTEL_COLLECTOR_URL}

# infra/.env
OTEL_COLLECTOR_URL=http://otel-collector:4318
```

---

## 6. Debugging Wins: The "Baton Pass" Issue

### 6.1 Problem Description

Initially, the Go services (`discovery-service`, `engagement-service`, `analytics-service`) were missing from the Zipkin trace spans, despite Java and Python services appearing correctly.

**Symptom**: Trace timeline showed API Gateway → downstream Java services, but Go services were absent.

### 6.2 Root Cause Analysis

| Component | Status | Issue |
|-----------|--------|-------|
| Java services | ✅ Working | Micrometer correctly configured |
| Python services | ✅ Working | OTel → Collector → Zipkin |
| Go services | ❌ Missing | No HTTP middleware applied |

**Initial Investigation**:

1. **Propagator Check**: B3 propagator correctly registered in all Go services
2. **Exporter Check**: Zipkin exporter properly initialized
3. **Environment Check**: `ZIPKIN_ENDPOINT` correctly injected

**Final Finding**: The Gin router initialization in all three Go services lacked the OpenTelemetry middleware:

```go
// BEFORE (broken)
router := gin.Default()

// AFTER (fixed)
router := gin.Default()
router.Use(otelgin.Middleware("discovery-service"))
```

### 6.3 Resolution Applied

**File**: `backend/discovery-service/cmd/api/main.go`

```go
import (
    // ... existing imports ...
    "go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"
)

func main() {
    tracing.InitTracing("discovery-service")
    
    router := gin.Default()
    router.Use(otelgin.Middleware("discovery-service"))
    // ...
}
```

Applied to all three Go services:
- `discovery-service` (cmd/api/main.go)
- `engagement-service` (internal/server/server.go)
- `analytics-service` (cmd/server/main.go)

### 6.4 Verification

```bash
# After fix, run go mod tidy for each service
cd backend/discovery-service && go mod tidy
cd backend/engagement-service && go mod tidy
cd backend/analytics-service && go mod tidy
```

---

## 7. Environment Variable Reference

### 7.1 Tracing Configuration

| Variable | Service | Default | Purpose |
|----------|---------|---------|---------|
| `ZIPKIN_TRACE_URL` | All Java/Go | `http://zipkin:9411/api/v2/spans` | Zipkin endpoint |
| `OTEL_COLLECTOR_URL` | Python | `http://otel-collector:4318` | OTel Collector endpoint |
| `MANAGEMENT_ZIPKIN_TRACING_ENDPOINT` | Java Spring | Inherited from `ZIPKIN_TRACE_URL` | Spring Boot auto-config |

### 7.2 Service-Specific Mapping

| Service | Technology | Exporter | Endpoint |
|---------|------------|----------|----------|
| api-gateway | Java 21 | Micrometer | Zipkin (direct) |
| auth-service | Java 25 | Micrometer | Zipkin (direct) |
| user-service | Java 21 | Micrometer | Zipkin (direct) |
| order-service | Java 21 | Micrometer | Zipkin (direct) |
| inventory-service | Java 21 | Micrometer | Zipkin (direct) |
| payment-service | Java 21 | Micrometer | Zipkin (direct) |
| bpo-service | Java 21 | Micrometer | Zipkin (direct) |
| saga-orchestrator | Java 21 | Micrometer | Zipkin (direct) |
| discovery-service | Go | OTel | Zipkin (direct) |
| engagement-service | Go | OTel | Zipkin (direct) |
| analytics-service | Go | OTel | Zipkin (direct) |
| ai-service | Python | OTel | OTel Collector (4318) |

---

## 8. Metrics & Dashboards

### 8.1 Prometheus Integration

```yaml
prometheus:
  image: prom/prometheus:latest
  ports:
    - "9090:9090"
  volumes:
    - ./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
```

### 8.2 Grafana Dashboards

- **Image**: `grafana/grafana:latest`
- **Port**: 3005 (mapped to avoid Next.js conflict on 3000)
- **Plugins**: `grafana-clickhouse-datasource` (pre-installed)

### 8.3 Metrics Collected

| Metric Type | Source | Example |
|-------------|--------|---------|
| Request rate | All services | `http_server_requests_seconds_count` |
| Latency | All services | `http_server_requests_seconds_sum` |
| JVM metrics | Java services | `jvm_memory_used_bytes` |
| Custom metrics | Python | `prometheus_fastapi_instrumentator` |

---

## 9. Troubleshooting Guide

### 9.1 Trace Missing Service

**Symptom**: Service not appearing in Zipkin trace

**Diagnosis Steps**:

1. Check if `ZIPKIN_ENDPOINT` is set in container environment
2. Verify B3 propagator is registered
3. Confirm HTTP middleware is applied to router
4. Check Zipkin UI for service name in dropdown

**Common Fix**:

```go
// Ensure middleware is applied
router.Use(otelgin.Middleware("service-name"))
```

### 9.2 Trace Broken Between Services

**Symptom**: New trace ID created at each hop

**Diagnosis**:

1. Verify B3 propagator on both client and server
2. Check that downstream service extracts headers correctly
3. Confirm HTTP client injects headers (for outgoing calls)

### 9.3 Python Service Not Reporting

**Symptom**: No traces from Python services

**Diagnosis**:

1. Verify `OTEL_COLLECTOR_ENDPOINT` is set
2. Check OTel Collector is running and healthy
3. Confirm `B3MultiFormat` propagator is registered
4. Check for dependency conflicts in logs

---

## 10. Best Practices

### 10.1 Naming Conventions

- Use consistent service names across all configs
- Match `SERVICE_NAME` in OTel resource to Zipkin service name

### 10.2 Sampling

For high-volume production environments, implement sampling:

```java
// Java - probability-based sampling
management:
  traces:
    sampler: probability
    sampler-param: 0.1  # 10% of traces
```

### 10.3 Span Attributes

Add custom attributes for business context:

```go
// Go
span.SetAttributes(
    attribute.String("order.id", orderID),
    attribute.String("customer.id", customerID),
)
```

---

## 11. Appendix: Service Tracing Files

### 11.1 Java Tracing Configuration

| Service | Config File |
|---------|-------------|
| api-gateway | `config/TracingConfig.java` |
| auth-service | `config/TracingConfig.java` |
| user-service | `config/TracingConfig.java` |
| order-service | `config/TracingConfig.java` |
| inventory-service | `config/TracingConfig.java` |
| payment-service | `config/TracingConfig.java` |
| bpo-service | `config/TracingConfig.java` |
| saga-orchestrator | `config/TracingConfig.java` |

### 11.2 Go Tracing Files

| Service | Config File | Middleware File |
|---------|-------------|-----------------|
| discovery-service | `internal/tracing/tracing.go` | `cmd/api/main.go` |
| engagement-service | `internal/tracing/tracing.go` | `internal/server/server.go` |
| analytics-service | `internal/tracing/tracing.go` | `cmd/server/main.go` |

### 11.3 Python Tracing Files

| Service | Config File |
|---------|-------------|
| ai-service | `main.py` (setup_otel_tracing function) |

---

*Document Version: 1.0*
*Last Updated: April 2026*