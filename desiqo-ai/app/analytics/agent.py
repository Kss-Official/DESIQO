"""Analytics Agent (TAD-001 3.2.7): backend calculations + shared Gemini summary."""
import json
import time

from pydantic import BaseModel

from app.ai import client
from app.ai.store import db
from app.config import settings

ANALYTICS_PROMPT = """You are the Analytics Agent for DESIQO.
You receive pre-calculated metrics from the backend.
RULES:
1. Explain only the numbers provided. Never calculate, alter, or invent metrics.
2. If metrics are empty or unavailable, state that clearly.
3. Provide 2-3 concise, actionable recommendations for future event campaigns."""


class AnalyticsSummary(BaseModel):
    headline: str
    summary: str
    recommendations: list[str]


def record_metric(
    *,
    campaign_id: str,
    platform: str,
    metric_name: str,
    metric_value: float,
    external_post_id: str | None = None,
) -> None:
    ws = settings.workspace_id
    with db() as con:
        con.execute(
            "INSERT INTO analytics_metrics(workspace_id,campaign_id,platform,external_post_id,"
            "metric_name,metric_value,collected_at) VALUES(?,?,?,?,?,?,?)",
            (ws, campaign_id, platform.upper(), external_post_id, metric_name, float(metric_value), time.time()),
        )


def compute_analytics_report(include_ai_summary: bool = True) -> dict:
    ws = settings.workspace_id
    with db() as con:
        pub_rows = [
            dict(r)
            for r in con.execute(
                "SELECT platform, status, COUNT(*) AS cnt FROM publishing_logs "
                "WHERE workspace_id=? GROUP BY platform, status",
                (ws,),
            ).fetchall()
        ]
        metric_rows = [
            dict(r)
            for r in con.execute(
                "SELECT platform, metric_name, SUM(metric_value) AS total, COUNT(*) AS samples "
                "FROM analytics_metrics WHERE workspace_id=? GROUP BY platform, metric_name",
                (ws,),
            ).fetchall()
        ]

    report = {
        "workspace_id": ws,
        "publishing_counts": pub_rows,
        "metrics": metric_rows,
        "metrics_available": bool(metric_rows),
        "ai_summary": None,
    }
    if include_ai_summary:
        try:
            out = client.generate(
                ANALYTICS_PROMPT,
                json.dumps({"publishing_counts": pub_rows, "metrics": metric_rows}),
                AnalyticsSummary,
                purpose="analytics_summary",
                data_category="public",
            )
            report["ai_summary"] = out.model_dump(mode="json")
        except (client.QuotaExhausted, client.AIError) as exc:
            report["ai_summary_error"] = str(exc)
    return report

