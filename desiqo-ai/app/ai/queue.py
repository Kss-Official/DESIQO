"""Persistent retry queue for jobs that hit the quota. Bounded, with growing delays."""
import time

from app.agents import service
from app.ai import client
from app.ai.store import db
from app.config import settings

DELAYS = [60, 300, 1800, 7200, 43200]   # seconds


def enqueue(agent: str, req) -> int:
    with db() as con:
        return con.execute(
            "INSERT INTO ai_jobs(agent,payload,status,attempts,next_run_at) VALUES(?,?,?,?,?)",
            (agent, req.model_dump_json(), "QUEUED", 0, time.time() + DELAYS[0])).lastrowid


def process_due(now: float | None = None):
    now = now or time.time()
    with db() as con:
        jobs = con.execute("SELECT * FROM ai_jobs WHERE status='QUEUED' AND next_run_at<=? "
                           "ORDER BY id", (now,)).fetchall()
    for job in jobs:
        attempts = job["attempts"] + 1
        status, result, error, next_run = "DONE", None, None, job["next_run_at"]
        quota_hit = False
        try:
            req = service.AGENTS[job["agent"]][0].model_validate_json(job["payload"])
            result = service.run(job["agent"], req).model_dump_json()
        except client.QuotaExhausted as e:
            quota_hit = True
            error = str(e)
            status = "FAILED" if attempts >= settings.max_queue_attempts else "QUEUED"
            next_run = now + DELAYS[min(attempts, len(DELAYS) - 1)]
        except Exception as e:
            status, error = "FAILED", str(e)
        with db() as con:
            con.execute("UPDATE ai_jobs SET status=?,attempts=?,next_run_at=?,result=?,error=? "
                        "WHERE id=?", (status, attempts, next_run, result, error, job["id"]))
        if quota_hit:
            break   # do not hammer an exhausted quota
