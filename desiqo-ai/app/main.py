import asyncio
import json
from contextlib import asynccontextmanager
from pathlib import Path
import time

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.agents import service
from app.agents.schemas import ContentRequest, ResearchRequest
from app.ai import client, privacy, queue
from app.ai.crypto import encrypt_token
from app.ai.store import db, is_stop_all_posts, set_stop_all_posts
from app.analytics.agent import compute_analytics_report
from app.api_v1_bridge import router as api_v1_ai_router
from app.config import settings
from app.orchestrator.agentic import approve_campaign, reject_campaign, run_agentic_campaign
from app.publishing.scheduler import process_due_posts, schedule_campaign_posts, watch_upcoming_events

BASE_DIR = Path(__file__).resolve().parent.parent


async def worker():
    while True:
        try:
            await asyncio.to_thread(queue.process_due)
            await asyncio.to_thread(process_due_posts, BASE_DIR)
            if settings.auto_watch_calendar:
                await asyncio.to_thread(watch_upcoming_events, BASE_DIR)
        except Exception as e:
            print("queue worker error:", type(e).__name__)
        await asyncio.sleep(30)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(worker())
    yield
    task.cancel()


app = FastAPI(title="DESIQO AI module", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3004",
        "http://127.0.0.1:3004",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(api_v1_ai_router)
JOBS_DIR = BASE_DIR / "jobs"
JOBS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/jobs-files", StaticFiles(directory=str(JOBS_DIR)), name="jobs-files")


def handle(agent: str, req):
    found = privacy.find_sensitive(req.model_dump_json(exclude={"data_category"}))
    if found:
        raise HTTPException(422, f"Not sent to Gemini. Possible sensitive data: {found}")
    try:
        return service.run(agent, req)
    except client.QuotaExhausted:
        job_id = queue.enqueue(agent, req)
        return JSONResponse({"status": "QUEUED", "job_id": job_id}, status_code=202)
    except client.AIError as e:
        raise HTTPException(502, str(e))


@app.post("/agents/research")
def research(req: ResearchRequest):
    return handle("research", req)


@app.post("/agents/content")
def content(req: ContentRequest):
    return handle("content", req)


@app.get("/jobs/{job_id}")
def job(job_id: int):
    with db() as con:
        row = con.execute("SELECT id,agent,status,attempts,result,error FROM ai_jobs "
                          "WHERE id=?", (job_id,)).fetchone()
    if not row:
        raise HTTPException(404, "job not found")
    data = dict(row)
    data["result"] = json.loads(data["result"]) if data["result"] else None
    return data


@app.get("/usage")
def usage():
    with db() as con:
        return [dict(r) for r in con.execute(
            "SELECT * FROM ai_usage_records ORDER BY id DESC LIMIT 100")]


@app.get("/health")
def health():
    stop_all, paused = is_stop_all_posts()
    return {
        "model": settings.gemini_model,
        "api_key_set": bool(settings.gemini_api_key),
        "workspace_id": settings.workspace_id,
        "stop_all_posts": stop_all,
        "paused_platforms": paused,
    }


# ---------- Hybrid Agentic Campaigns, Approval, Publishing & Analytics ----------
class CampaignRunRequest(BaseModel):
    max_revisions: int | None = None
    use_vision_critic: bool | None = None
    revision_feedback: str = ""


class ApproveRequest(BaseModel):
    approver: str = "admin"


class RejectRequest(BaseModel):
    reason: str
    approver: str = "admin"
    auto_revise: bool = True


class ScheduleRequest(BaseModel):
    platforms: list[str] = ["LINKEDIN", "INSTAGRAM"]
    scheduled_for: float | None = None
    time_zone: str = "Asia/Kolkata"


class StopAllRequest(BaseModel):
    stop: bool
    paused_platforms: list[str] | None = None
    actor: str = "admin"


class SocialAccountRequest(BaseModel):
    platform: str
    account_ref: str
    access_token: str
    scopes: str = ""


@app.post("/campaigns/{event_id}/run")
def campaign_run(event_id: str, req: CampaignRunRequest | None = None):
    req = req or CampaignRunRequest()
    try:
        return run_agentic_campaign(
            event_id,
            BASE_DIR,
            max_revisions=req.max_revisions,
            use_vision_critic=req.use_vision_critic,
            revision_feedback=req.revision_feedback,
        )
    except ValueError as e:
        raise HTTPException(404, str(e))
    except client.QuotaExhausted as e:
        raise HTTPException(429, str(e))
    except Exception as e:
        raise HTTPException(502, str(e))


@app.get("/campaigns")
def list_campaigns():
    with db() as con:
        return [
            dict(r)
            for r in con.execute(
                "SELECT * FROM campaigns WHERE workspace_id=? ORDER BY updated_at DESC",
                (settings.workspace_id,),
            )
        ]


@app.get("/campaigns/{event_id}")
def get_campaign(event_id: str):
    cid = f"{settings.workspace_id}:{event_id}"
    with db() as con:
        row = con.execute("SELECT * FROM campaigns WHERE id=?", (cid,)).fetchone()
        if not row:
            raise HTTPException(404, "campaign not found")
        versions = [
            dict(v)
            for v in con.execute(
                "SELECT id, version_num, content_hash, created_at FROM post_versions "
                "WHERE campaign_id=? ORDER BY version_num DESC",
                (cid,),
            )
        ]
    return {**dict(row), "versions": versions}


@app.post("/campaigns/{event_id}/approve")
def campaign_approve(event_id: str, req: ApproveRequest | None = None):
    req = req or ApproveRequest()
    try:
        return approve_campaign(event_id, BASE_DIR, approver=req.approver)
    except (ValueError, FileNotFoundError) as e:
        raise HTTPException(400, str(e))


@app.post("/campaigns/{event_id}/reject")
def campaign_reject(event_id: str, req: RejectRequest):
    try:
        job = reject_campaign(event_id, req.reason, BASE_DIR, approver=req.approver)
        if req.auto_revise:
            return run_agentic_campaign(event_id, BASE_DIR, revision_feedback=req.reason)
        return job
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.post("/campaigns/{event_id}/schedule")
def campaign_schedule(event_id: str, req: ScheduleRequest):
    try:
        return schedule_campaign_posts(
            event_id=event_id,
            platforms=req.platforms,
            base_dir=BASE_DIR,
            scheduled_for=req.scheduled_for,
            time_zone=req.time_zone,
        )
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.post("/publishing/run-due")
def publishing_run_due(dry_run: bool = False):
    return {"results": process_due_posts(BASE_DIR, dry_run=dry_run)}


@app.get("/controls/stop-all-posts")
def get_stop_controls():
    stop_all, paused = is_stop_all_posts()
    return {"stop_all_posts": stop_all, "paused_platforms": paused}


@app.post("/controls/stop-all-posts")
def update_stop_controls(req: StopAllRequest):
    set_stop_all_posts(req.stop, paused_platforms=req.paused_platforms, actor=req.actor)
    stop_all, paused = is_stop_all_posts()
    return {"stop_all_posts": stop_all, "paused_platforms": paused}


@app.post("/social-accounts")
def save_social_account(req: SocialAccountRequest):
    enc = encrypt_token(req.access_token)
    with db() as con:
        acc_id = con.execute(
            "INSERT INTO social_accounts(workspace_id,platform,account_ref,scopes,encrypted_token,status,updated_at) "
            "VALUES(?,?,?,?,?,'CONNECTED',?)",
            (settings.workspace_id, req.platform.upper(), req.account_ref, req.scopes, enc, time.time()),
        ).lastrowid
    return {"id": acc_id, "platform": req.platform.upper(), "account_ref": req.account_ref, "status": "CONNECTED"}


@app.get("/analytics/summary")
def analytics_summary(ai: bool = True):
    return compute_analytics_report(include_ai_summary=ai)


@app.get("/audit-logs")
def audit_logs():
    with db() as con:
        return [
            dict(r)
            for r in con.execute(
                "SELECT * FROM audit_logs WHERE workspace_id=? ORDER BY id DESC LIMIT 100",
                (settings.workspace_id,),
            )
        ]


@app.get("/alerts")
def list_alerts():
    with db() as con:
        return [
            dict(r)
            for r in con.execute(
                "SELECT * FROM alerts WHERE workspace_id=? ORDER BY id DESC LIMIT 100",
                (settings.workspace_id,),
            )
        ]
