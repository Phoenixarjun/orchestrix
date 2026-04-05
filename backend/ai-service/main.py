from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator, metrics

from app.core.config import settings
from app.api.chat import router as chat_router
from app.api.admin import router as admin_router
from app.core.kafka import kafka_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Boot the Kafka Consumer
    await kafka_service.start()
    yield
    # Shutdown: Stop the Kafka Consumer gracefully
    await kafka_service.stop()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="FAANG-grade Multi-Agent Orchestrator",
    lifespan=lifespan,
)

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
