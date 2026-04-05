# Phase 9: Observability & Business Analytics

## Overview

This phase implements a **dual-pipeline observability strategy** for the Orchestrix microservices platform:

| Pipeline | Tool | Purpose | Audience |
|----------|------|---------|----------|
| **Engineering Observability** | Prometheus + Grafana | Real-time metrics: latency, error rates, JVM health, memory | SREs, Backend Engineers |
| **Business Analytics** | Kafka → ClickHouse → Grafana | Revenue trends, product performance, saga success rates | CEO, Product Managers, Business Analysts |

---

## 1. Business Analytics (OLAP Pipeline)

### 1.1 Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Order Service │───▶│      Kafka      │───▶│ analytics-      │───▶│   ClickHouse    │
│ (Spring Boot)   │    │   (Redpanda)    │    │ service (Go)    │    │   (OLAP DB)     │
└─────────────────┘    └─────────────────┘    └─────────────────┘    └─────────────────┘
                                                                              │
                                                                              ▼
                                                                    ┌─────────────────┐
                                                                    │   Grafana       │
                                                                    │ CEO Dashboard   │
                                                                    └─────────────────┘
```

The `analytics-service` runs Go-based Kafka consumers that ingest events from multiple topics and persist them to ClickHouse for analytical queries.

### 1.2 ClickHouse Schema

#### Fact Tables

**`fact_order_items`** - Records every line item in an order

| Column | Type | Description |
|--------|------|-------------|
| `order_id` | String | Unique order identifier |
| `product_id` | String | Product reference |
| `product_name` | String | Product display name |
| `category` | String | Product category |
| `quantity` | UInt32 | Items purchased |
| `unit_price` | Decimal(18,2) | Price per unit |
| `total_amount` | Decimal(18,2) | `quantity * unit_price` |
| `order_timestamp` | DateTime | When the order was placed |
| `ingested_at` | DateTime | When the record was inserted |

**`fact_saga_results`** - Tracks the outcome of saga orchestration events

| Column | Type | Description |
|--------|------|-------------|
| `saga_id` | String | Unique saga execution ID |
| `saga_type` | String | Type: `order_saga`, `inventory_saga`, etc. |
| `step_name` | String | Current step being executed |
| `step_status` | String | `started`, `completed`, `failed`, `compensated` |
| `duration_ms` | UInt64 | Step execution time in milliseconds |
| `error_message` | String (Nullable) | Error details if failed |
| `event_timestamp` | DateTime | When the event occurred |
| `ingested_at` | DateTime | When the record was inserted |

#### Dimension Table

**`dim_products`** - Product master data

| Column | Type | Description |
|--------|------|-------------|
| `product_id` | String | Primary key |
| `name` | String | Product name |
| `category` | String | Product category |
| `price` | Decimal(18,2) | Current price |
| `created_at` | DateTime | Product creation date |

### 1.3 Grafana CEO Dashboard

Located in `infra/grafana/dashboards/ceo-dashboard.json`, this dashboard provides business insights across three key areas:

#### Revenue Panels

| Panel | Visualization | Query Focus |
|-------|--------------|-------------|
| Total Revenue | Stat | Sum of `fact_order_items.total_amount` |
| Revenue Over Time | Time Series | Daily/hourly revenue trends |
| Revenue by Category | Pie Chart | Breakdown by product category |

#### Product Performance Panels

| Panel | Visualization | Query Focus |
|-------|--------------|-------------|
| Top Selling Products | Table | Ranked by total quantity sold |
| Top Products by Revenue | Bar Gauge | Top 10 products by revenue contribution |
| Orders by Category | Pie Chart | Distribution across categories |

#### Operational Panels

| Panel | Visualization | Query Focus |
|-------|--------------|-------------|
| Saga Success Rate | Gauge | Percentage of successful vs. failed sagas |
| Sagas by Status | Pie Chart | Distribution of saga states |
| Average Saga Duration | Stat | Mean execution time per saga type |

---

## 2. Engineering Observability (Prometheus Pipeline)

### 2.1 Architecture

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                           Prometheus (Scrape Target)                          │
│                                                                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │   Java      │  │   Go        │  │   Go        │  │   Python    │        │
│  │  Services   │  │  Services   │  │  Services   │  │  Services   │        │
│  │             │  │             │  │             │  │             │        │
│  │ /actuator/  │  │  /metrics   │  │  /metrics   │  │  /metrics   │        │
│  │ prometheus  │  │             │  │             │  │             │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
└─────────┼────────────────┼────────────────┼────────────────┼───────────────┘
          │                │                │                │
          ▼                ▼                ▼                ▼
     ┌─────────────────────────────────────────────────────────────┐
     │                    Grafana Dashboards                         │
     │  Dashboard 4701 (JVM)  │  Dashboard 6671 (Go)  │  22676    │
     └─────────────────────────────────────────────────────────────┘
```

### 2.2 Java/Spring Boot Services

**Services instrumented:** `order-service`, `user-service`, `inventory-service`, `saga-orchestrator`, `bpo-service`

#### Dependencies

```xml
<!-- pom.xml -->
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-registry-prometheus</artifactId>
</dependency>

<!-- Required for Spring Boot 4.x due to transitive dependency issue -->
<dependency>
    <groupId>io.prometheus</groupId>
    <artifactId>simpleclient_hotspot</artifactId>
    <version>0.16.0</version>
</dependency>
<dependency>
    <groupId>io.prometheus</groupId>
    <artifactId>simpleclient_common</artifactId>
    <version>0.16.0</version>
</dependency>
```

#### Configuration

```yaml
# application.yml
management:
  endpoints:
    web:
      exposure:
        include: health,info,prometheus,metrics
  endpoint:
    prometheus:
      enabled: true
    health:
      show-details: always
  metrics:
    tags:
      application: ${spring.application.name}
```

#### Prometheus Endpoint

All Java services expose metrics at: `http://<host>:<port>/actuator/prometheus`

#### Grafana Dashboard

| Dashboard | ID | Purpose |
|-----------|-----|---------|
| **JVM Micrometer** | 4701 | JVM metrics: heap usage, GC pauses, thread counts, HTTP request metrics |

### 2.3 Go/Gin Services

**Services instrumented:** `discovery-service`, `engagement-service`, `analytics-service`

#### Dependencies

```bash
go get github.com/zsais/go-gin-prometheus
```

#### Integration

Add the middleware to your Gin router:

```go
import (
    "github.com/gin-gonic/gin"
    ginprometheus "github.com/zsais/go-gin-prometheus"
)

func main() {
    router := gin.Default()
    
    // Initialize Prometheus middleware with service name
    p := ginprometheus.NewPrometheus("discovery-service")
    p.Use(router)
    
    // ... rest of router setup
}
```

#### Prometheus Endpoint

All Go services expose metrics at: `http://<host>:<port>/metrics`

#### Metrics Captured

| Metric | Type | Description |
|--------|------|-------------|
| `gin_requests_total` | Counter | Total HTTP requests by method, path, status |
| `gin_request_duration_seconds` | Histogram | Request latency distribution |
| `go_goroutines` | Gauge | Number of goroutines |
| `go_memstats_*` | Gauge | Memory statistics |
| `go_gc_*` | Gauge | Garbage collection metrics |

#### Grafana Dashboard

| Dashboard | ID | Purpose |
|-----------|-----|---------|
| **Go Processes** | 6671 | Go runtime metrics: memory, GC, file descriptors, HTTP traffic |

### 2.4 Python/FastAPI Service

**Service instrumented:** `ai-service`

#### Dependencies

```bash
pip install prometheus-fastapi-instrumentator>=6.1.0
```

> **Important:** Always use `pip install` or `uv pip install`. Avoid `uv add` as it may introduce compatibility issues with the instrumentator.

#### Integration

```python
from fastapi import FastAPI
from prometheus_fastapi_instrumentator import Instrumentation
from prometheus_fastapi_instrumentator.metrics import Info

app = FastAPI(...)

# Initialize and instrument
Instrumentation(app, metrics=[Info()]).instrument()

# Expose /metrics endpoint
from prometheus_fastapi_instrumentator.routing import get_metrics
app.add_api_route("/metrics", get_metrics, include_in_schema=False)
```

#### Prometheus Endpoint

The ai-service exposes metrics at: `http://<host>:9008/metrics`

#### Metrics Captured

| Metric | Type | Description |
|--------|------|-------------|
| `http_requests_total` | Counter | Total HTTP requests |
| `http_request_duration_seconds` | Histogram | Request duration |
| `http_request_size_bytes` | Histogram | Request body sizes |
| `http_response_size_bytes` | Histogram | Response body sizes |

#### Grafana Dashboard

| Dashboard | ID | Purpose |
|-----------|-----|---------|
| **FastAPI Observability** | 22676 | FastAPI-specific metrics from `prometheus_fastapi_instrumentator` |

---

## 3. Prometheus Configuration

The final `prometheus.yml` configuration scrapes all services from the host machine:

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']

  # Java/Spring Boot Services
  - job_name: 'order-service'
    metrics_path: '/actuator/prometheus'
    static_configs:
      - targets: ['host.docker.internal:9003']

  - job_name: 'user-service'
    metrics_path: '/actuator/prometheus'
    static_configs:
      - targets: ['host.docker.internal:8083']

  - job_name: 'inventory-service'
    metrics_path: '/actuator/prometheus'
    static_configs:
      - targets: ['host.docker.internal:9005']

  - job_name: 'saga-orchestrator'
    metrics_path: '/actuator/prometheus'
    static_configs:
      - targets: ['host.docker.internal:9004']

  - job_name: 'bpo-service'
    metrics_path: '/actuator/prometheus'
    static_configs:
      - targets: ['host.docker.internal:9007']

  # Go/Gin Services
  - job_name: 'discovery-service'
    static_configs:
      - targets: ['host.docker.internal:9002']

  - job_name: 'engagement-service'
    static_configs:
      - targets: ['host.docker.internal:9009']

  - job_name: 'analytics-service'
    static_configs:
      - targets: ['host.docker.internal:9010']

  # Python/FastAPI Services
  - job_name: 'ai-service'
    static_configs:
      - targets: ['host.docker.internal:9008']
```

### Service Port Reference

| Service | Port | Framework | Metrics Endpoint |
|---------|------|-----------|------------------|
| order-service | 9003 | Spring Boot | `/actuator/prometheus` |
| user-service | 8083 | Spring Boot | `/actuator/prometheus` |
| inventory-service | 9005 | Spring Boot | `/actuator/prometheus` |
| saga-orchestrator | 9004 | Spring Boot | `/actuator/prometheus` |
| bpo-service | 9007 | Spring Boot | `/actuator/prometheus` |
| discovery-service | 9002 | Go/Gin | `/metrics` |
| engagement-service | 9009 | Go/Gin | `/metrics` |
| analytics-service | 9010 | Go/Gin | `/metrics` |
| ai-service | 9008 | FastAPI | `/metrics` |

---

## 4. Known Quirks & Troubleshooting

### 4.1 Grafana Dashboard Variable Bug

**Issue:** When using Prometheus data sources with names containing hyphens (e.g., `DS_PROMETHEUS-APL`), Grafana dashboard imports may fail to render variables correctly.

**Solution:** After importing a dashboard:
1. Click the dashboard title → **Settings** → **Variables**
2. Edit each variable and re-select the data source
3. If variables still don't render, open **Dashboard Settings** → **JSON Model**
4. Search and replace `DS_PROMETHEUS-APL` with `DS_PROMETHEUS` (or your actual data source name)
5. Save and reload the dashboard

### 4.2 Python Dependency Installation

**Issue:** Using `uv add` for `prometheus-fastapi-instrumentator` may cause runtime import errors or unexpected behavior.

**Recommendation:** Always use:
```bash
pip install prometheus-fastapi-instrumentator
# or
uv pip install prometheus-fastapi-instrumentator
```

### 4.3 Spring Boot 4.x Prometheus Metrics

**Issue:** Spring Boot 4.x removed transitive dependencies on Prometheus. Without explicit inclusion, the `/actuator/prometheus` endpoint returns 404 or empty metrics.

**Solution:** Ensure `simpleclient_hotspot` and `simpleclient_common` are explicitly included in `pom.xml` as shown in Section 2.2.

### 4.4 Verifying Metrics Endpoints

After restarting services, verify metrics are exposed:

```bash
# Java services
curl http://localhost:9003/actuator/prometheus | grep "^# HELP"

# Go services
curl http://localhost:9002/metrics | grep "^# HELP"

# Python services
curl http://localhost:9008/metrics | grep "^# HELP"
```

### 4.5 Prometheus Container Restart

After modifying `prometheus.yml`, restart the Prometheus container:

```bash
docker restart orchestrix-prometheus
```

Verify the configuration is valid:
```bash
docker exec orchestrix-prometheus promtool check config /etc/prometheus/prometheus.yml
```

---

## 5. File Structure

```
orchestrix/
├── backend/
│   ├── analytics-service/
│   │   ├── cmd/server/main.go          # Kafka consumers + metrics server
│   │   └── internal/
│   │       ├── clickhouse/             # ClickHouse client
│   │       └── consumer/                # Kafka consumers
│   ├── ai-service/
│   │   ├── main.py                     # FastAPI + Prometheus instrumentator
│   │   └── requirements.txt           # Added prometheus-fastapi-instrumentator
│   ├── discovery-service/
│   │   └── cmd/api/main.go            # Added go-gin-prometheus middleware
│   ├── engagement-service/
│   │   └── internal/server/server.go  # Added go-gin-prometheus middleware
│   └── [other Java services]/
│       └── pom.xml                    # Added Micrometer + Prometheus deps
└── infra/
    ├── prometheus/
    │   └── prometheus.yml              # Updated with all service scrape configs
    └── grafana/
        └── dashboards/
            └── ceo-dashboard.json     # Business analytics dashboard
```

---

## 6. Summary

| Category | Technology | Status |
|----------|------------|--------|
| **OLAP Pipeline** | Kafka → Go → ClickHouse | ✅ Complete |
| **CEO Dashboard** | Grafana + ClickHouse | ✅ Complete |
| **Java Observability** | Micrometer + Actuator | ✅ Complete |
| **Go Observability** | go-gin-prometheus | ✅ Complete |
| **Python Observability** | prometheus-fastapi-instrumentator | ✅ Complete |
| **Prometheus Config** | All services scraped | ✅ Complete |
| **Documentation** | This file | ✅ Complete |
