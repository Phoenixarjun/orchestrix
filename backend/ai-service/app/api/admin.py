from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, Integer
from app.core.database import get_db
from app.models.domain import AITelemetryLog
from typing import Optional

router = APIRouter()

@router.get("/telemetry/stats")
async def get_telemetry_stats(
    x_user_role: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db)
):
    """
    Hyper-optimized SQL aggregations for the Admin Dashboard.
    Returns a tiny JSON payload even if there are millions of rows.
    """
    # 1. Strict RBAC - Zero Trust
    if x_user_role != "ROLE_ADMIN":
        raise HTTPException(status_code=403, detail="Forbidden. Admin access required.")

    # 2. Database Aggregations (Executed natively in C/Postgres)
    try:
        # Total interactions & Averages
        stats_query = select(
            func.count(AITelemetryLog.interaction_id).label("total_interactions"),
            func.avg(AITelemetryLog.latency_ms).label("avg_latency"),
            func.sum(AITelemetryLog.raw_tokens).label("total_raw_tokens"),
            func.sum(AITelemetryLog.toon_tokens).label("total_toon_tokens"),
            func.sum(func.cast(AITelemetryLog.guardrail_triggered, Integer)).label("total_blocked")
        )
        stats_result = await db.execute(stats_query)
        stats = stats_result.one()

        # Intent Distribution (For the Pie Chart)
        intent_query = select(
            AITelemetryLog.intent_classified,
            func.count(AITelemetryLog.interaction_id)
        ).group_by(AITelemetryLog.intent_classified)
        
        intent_result = await db.execute(intent_query)
        intent_distribution = {row[0]: row[1] for row in intent_result.all()}

        # Calculate estimated cost savings (Assuming $0.0001 per token roughly)
        saved_tokens = (stats.total_raw_tokens or 0) - (stats.total_toon_tokens or 0)
        estimated_savings = saved_tokens * 0.0001

        return {
            "overview": {
                "total_interactions": stats.total_interactions or 0,
                "avg_latency_ms": round(stats.avg_latency or 0, 2),
                "total_blocked_requests": stats.total_blocked or 0,
                "token_compression_savings_usd": round(estimated_savings, 4)
            },
            "intents": intent_distribution
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))