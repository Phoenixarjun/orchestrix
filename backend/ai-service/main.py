from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.chat import router as chat_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="FAANG-grade Multi-Agent Orchestrator"
)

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
        "providers_loaded": ["groq", "openrouter", "nvidia"]
    }

app.include_router(chat_router, prefix="/api/v1")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)