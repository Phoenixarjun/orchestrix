from contextlib import asynccontextmanager
import os
from opentelemetry import trace, propagate
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.sdk.resources import Resource, SERVICE_NAME
from opentelemetry.propagators.b3 import B3MultiFormat
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator, metrics

from app.core.config import settings
from app.api.chat import router as chat_router
from app.api.admin import router as admin_router
from app.core.kafka import kafka_service
from init_db import setup_database


def setup_otel_tracing(app: FastAPI):
    otel_endpoint = os.getenv("OTEL_COLLECTOR_ENDPOINT", "http://otel-collector:4318")
    if otel_endpoint:
        trace.set_tracer_provider(
            TracerProvider(resource=Resource.create({SERVICE_NAME: "ai-service"}))
        )
        traces_url = otel_endpoint.rstrip("/")
        if not traces_url.endswith("/v1/traces"):
            traces_url = f"{traces_url}/v1/traces"
        otel_exporter = OTLPSpanExporter(endpoint=traces_url)
        trace.get_tracer_provider().add_span_processor(
            BatchSpanProcessor(otel_exporter)
        )
        trace_propagator = B3MultiFormat()
        propagate.set_global_textmap(trace_propagator)
        FastAPIInstrumentor.instrument_app(app)
        print(f"[OTel] Tracing initialized - exporting to {traces_url}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await setup_database()
    except Exception as exc:
        print(f"[DB] Startup schema initialization skipped or failed: {exc}")
    await kafka_service.start()
    yield
    await kafka_service.stop()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="FAANG-grade Multi-Agent Orchestrator",
    lifespan=lifespan,
)

setup_otel_tracing(app)
Instrumentator().instrument(app).expose(app)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict to Next.js URL in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check() -> dict:
    return {
        "status": "online",
        "service": "orchestrix-ai",
        "providers_loaded": ["groq", "openrouter", "nvidia"],
    }


app.include_router(chat_router, prefix="/api/v1")

app.include_router(admin_router, prefix="/api/v1/admin")

# Metrics are handled by Instrumentator().expose(app) above


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=9008, reload=True)
