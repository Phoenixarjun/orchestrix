from datetime import datetime, UTC
from sqlalchemy import Column, String, Integer, Float, DateTime, Boolean, JSON, Text
from pgvector.sqlalchemy import Vector
from app.core.database import Base

class ProductEmbedding(Base):
    """
    Knowledge Base for Hybrid RAG.
    Stores dense vectors for semantic search and JSON metadata for sparse filtering.
    """
    __tablename__ = "product_embeddings"

    id = Column(String, primary_key=True, index=True)
    product_id = Column(String, index=True, nullable=False) # Maps to the Go Catalog Service
    
    # The raw text chunk embedded
    content = Column(Text, nullable=False) 
    
    # The 1536-dimensional vector (Standard for OpenAI text-embedding-3-small or similar)
    # If using local embedding models like BAAI/bge-small, this might be 384.
    embedding = Column(Vector(1024), nullable=False)
    
    # Metadata for BM25 / exact filtering (e.g., {"category": "electronics", "price": 999})
    metadata_blob = Column(JSON, nullable=False, default={})
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(UTC))


class AITelemetryLog(Base):
    """
    Observability and ROI tracking table.
    Tracks token compression savings, latency, and guardrail triggers.
    """
    __tablename__ = "ai_telemetry_logs"

    interaction_id = Column(String, primary_key=True, index=True)
    user_id = Column(String, index=True, nullable=True)
    session_id = Column(String, index=True, nullable=True)

    # Prompt details
    raw_prompt = Column(Text, nullable=False)
    compressed_prompt = Column(Text, nullable=True) # The TOON-optimized payload
    
    # Routing Data
    intent_classified = Column(String, nullable=True) # e.g., "product_discovery"
    routed_model = Column(String, nullable=True) # e.g., "groq/llama3-8b"
    
    # ROI & Performance Metrics
    raw_tokens = Column(Integer, default=0)
    toon_tokens = Column(Integer, default=0)
    latency_ms = Column(Integer, default=0)
    
    # Security / Guardrails
    guardrail_triggered = Column(Boolean, default=False)
    severity_level = Column(String, nullable=True) # e.g., "CRITICAL", "WARNING"
    
    timestamp = Column(DateTime(timezone=True), default=lambda: datetime.now(UTC))