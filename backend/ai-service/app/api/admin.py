from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, Integer, Date, cast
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
    Includes time-series data for ROI tracking.
    """
    # 1. Strict RBAC - Zero Zero Trust
    if x_user_role != "ROLE_ADMIN":
        raise HTTPException(status_code=403, detail="Forbidden. Admin access required.")

    try:
        # 1. Total interactions & Averages
        stats_query = select(
            func.count(AITelemetryLog.interaction_id).label("total_interactions"),
            func.avg(AITelemetryLog.latency_ms).label("avg_latency"),
            func.min(AITelemetryLog.latency_ms).label("min_latency"),
            func.max(AITelemetryLog.latency_ms).label("max_latency"),
            func.sum(AITelemetryLog.raw_tokens).label("total_raw_tokens"),
            func.sum(AITelemetryLog.toon_tokens).label("total_toon_tokens"),
            func.sum(cast(AITelemetryLog.guardrail_triggered, Integer)).label("total_blocked")
        )
        stats_result = await db.execute(stats_query)
        stats = stats_result.one()

        # 2. Intent Distribution (Pie Chart)
        intent_query = select(
            AITelemetryLog.intent_classified,
            func.count(AITelemetryLog.interaction_id)
        ).group_by(AITelemetryLog.intent_classified)
        
        intent_result = await db.execute(intent_query)
        intent_distribution = {row[0]: row[1] for row in intent_result.all()}

        # Model Distribution (Bar Chart)
        model_query = select(
            AITelemetryLog.routed_model,
            func.count(AITelemetryLog.interaction_id)
        ).filter(AITelemetryLog.routed_model.is_not(None)).group_by(AITelemetryLog.routed_model)
        model_result = await db.execute(model_query)
        model_distribution = {row[0]: row[1] for row in model_result.all()}

        # Security Distribution (Stacked KPI map)
        security_query = select(
            AITelemetryLog.severity_level,
            func.count(AITelemetryLog.interaction_id)
        ).filter(AITelemetryLog.guardrail_triggered == True).group_by(AITelemetryLog.severity_level)
        security_result = await db.execute(security_query)
        security_distribution = {row[0] or "UNKNOWN": row[1] for row in security_result.all()}

        # 3. TIME-SERIES DATA (Line Chart: Tokens by Day)
        time_series_query = (
            select(
                cast(AITelemetryLog.timestamp, Date).label("date"),
                func.sum(AITelemetryLog.raw_tokens).label("raw_tokens"),
                func.sum(AITelemetryLog.toon_tokens).label("toon_tokens")
            )
            .group_by(cast(AITelemetryLog.timestamp, Date))
            .order_by(cast(AITelemetryLog.timestamp, Date))
        )
        time_series_result = await db.execute(time_series_query)
        
        token_trends = [
            {"date": row[0].strftime("%b %d"), "raw_tokens": row[1] or 0, "toon_tokens": row[2] or 0} 
            for row in time_series_result.all()
        ]

        # Calculate estimated cost savings
        saved_tokens = (stats.total_raw_tokens or 0) - (stats.total_toon_tokens or 0)
        estimated_savings = saved_tokens * 0.0001

        return {
            "overview": {
                "total_interactions": stats.total_interactions or 0,
                "avg_latency_ms": round(stats.avg_latency or 0, 2),
                "min_latency_ms": stats.min_latency or 0,
                "max_latency_ms": stats.max_latency or 0,
                "total_blocked_requests": stats.total_blocked or 0,
                "token_compression_savings_usd": round(estimated_savings, 4)
            },
            "intents": intent_distribution,
            "models": model_distribution,
            "security_events": security_distribution,
            "token_trends": token_trends
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))