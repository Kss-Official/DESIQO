"""Compatibility bridge exposing /api/v1/ai/* endpoints for DESIQO-frontend-repo."""
import datetime
from pathlib import Path
import re
import time
from typing import Any, Dict

from fastapi import APIRouter, Body, HTTPException, Request

from app.ai import client
from app.config import settings
from app.orchestrator.agentic import run_agentic_campaign
from design_system.correction_engine import run_targeted_corrections
from design_system.event_adapter import adapt_event_to_reference
from design_system.reference_intel import select_reference
from pipeline_lib.ai_steps import run_content_step, run_quality_step, run_research_step
from pipeline_lib.calendar_csv import CalendarEvent, load_calendar
from pipeline_lib.imaging import find_logo, generate_images_for_event
from pipeline_lib.jobs import load_brand_config, load_job, load_models_config, save_job

BASE_DIR = Path(__file__).resolve().parent.parent
router = APIRouter(prefix="/api/v1/ai", tags=["frontend-bridge"])


def _slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (text or "campaign").lower()).strip("-") or "campaign"


def _serialize_job(job: dict, base_url: str) -> dict:
    event_id = job.get("event", "")
    content = job.get("content") or {}
    research = job.get("research") or {}
    brief = job.get("design_brief") or {}
    variants = content.get("variants") or []
    first_var = variants[0] if variants else {}
    poster_rel = next(iter((job.get("posters") or {}).values()), "")
    image_url = None
    if poster_rel:
        rel_clean = poster_rel.replace("\\", "/")
        if rel_clean.startswith("jobs/"):
            rel_clean = rel_clean[len("jobs/"):]
        image_url = f"{base_url.rstrip('/')}/jobs-files/{rel_clean}"

    return {
        "id": f"aigen-{event_id}",
        "eventId": event_id,
        "agentId": "content-agent",
        "provider": "gemini",
        "modelName": settings.gemini_model,
        "title": research.get("summary") or content.get("poster_headline") or event_id,
        "platform": (first_var.get("platform") or "instagram").lower(),
        "mode": "full",
        "prompt": brief.get("image_prompt") or "",
        "visualPrompt": brief.get("image_prompt") or "",
        "caption": first_var.get("caption") or "",
        "hashtags": first_var.get("hashtags") or [],
        "headline": content.get("poster_headline") or "",
        "subheadline": content.get("poster_subtext") or "",
        "imageUrl": image_url,
        "status": "completed" if job.get("state") in ("AWAITING_APPROVAL", "APPROVED") else "failed",
        "similarity": (job.get("similarity_report") or {}).get("overall_similarity_pct"),
        "createdAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


@router.get("/generations")
def list_generations(request: Request):
    base_url = str(request.base_url).rstrip("/")
    jobs_dir = BASE_DIR / "jobs"
    items = []
    if jobs_dir.is_dir():
        for jp in sorted(jobs_dir.glob("*/job.json"), key=lambda p: p.stat().st_mtime, reverse=True)[:20]:
            try:
                job = load_job(BASE_DIR, jp.parent.name)
                if job and job.get("posters"):
                    items.append(_serialize_job(job, base_url))
            except Exception:
                continue

    events, _ = load_calendar(BASE_DIR / "calendar" / "events.csv")
    upcoming = [
        {
            "id": e.id,
            "title": e.name,
            "month_label": e.date.strftime("%b").upper(),
            "day_label": str(e.date.day),
            "category": e.type,
            "description": e.note,
        }
        for e in events[:20]
    ]
    brand = load_brand_config(BASE_DIR)
    return {
        "startupId": settings.workspace_id,
        "configured": bool(settings.gemini_api_key),
        "providers": [
            {"id": "gemini", "name": "Google Gemini", "category": "ai", "configured": bool(settings.gemini_api_key)},
            {"id": "flux", "name": "FLUX.1-schnell", "category": "ai", "configured": True},
        ],
        "brandContext": {
            "companyName": brand.get("company_name"),
            "contentTone": brand.get("tone"),
        },
        "upcomingEvents": upcoming,
        "generations": items,
    }


@router.post("/generate")
def generate_for_frontend(request: Request, body: Dict[str, Any] = Body(...)):
    """Bridge POST /api/v1/ai/generate to DESIQO's reference-driven AI engine."""
    base_url = str(request.base_url).rstrip("/")
    topic = str(body.get("topic") or body.get("title") or "Brand Campaign").strip()
    extra_prompt = str(body.get("prompt") or body.get("instructions") or "").strip()
    platform = str(body.get("platform") or "instagram").strip().upper()
    if platform not in ("INSTAGRAM", "LINKEDIN", "FACEBOOK", "PINTEREST"):
        platform = "INSTAGRAM"
    mode = str(body.get("mode") or "full").strip().lower()
    event_id = str(body.get("eventId") or "").strip()
    ref_id = str(body.get("referenceId") or "").strip() or None

    events, _ = load_calendar(BASE_DIR / "calendar" / "events.csv")
    if event_id and any(e.id == event_id for e in events):
        try:
            job = run_agentic_campaign(
                event_id,
                BASE_DIR,
                max_revisions=1,
                use_vision_critic=False,
                revision_feedback=extra_prompt,
                reference_id=ref_id,
            )
            return {"ok": True, "generation": _serialize_job(job, base_url)}
        except (client.QuotaExhausted, client.AIError) as exc:
            raise HTTPException(status_code=503, detail=str(exc))

    # Custom topic not in calendar/events.csv -> run the exact same AI stages directly
    slug = f"web-{_slugify(topic)}-{int(time.time())}"
    event_meta = body.get("event") if isinstance(body.get("event"), dict) else {}
    ev_date = datetime.date.today()
    raw_date = str(event_meta.get("dateIso") or "").strip()
    if raw_date:
        try:
            ev_date = datetime.date.fromisoformat(raw_date[:10])
        except ValueError:
            pass
    ev_desc = str(event_meta.get("description") or "").strip()
    ev = CalendarEvent(
        id=slug,
        name=topic,
        date=ev_date,
        region="India",
        type="major",
        note=f"{topic}. {ev_desc} {extra_prompt}".strip(),
    )
    models_cfg = load_models_config(BASE_DIR)
    models = models_cfg["models"]
    brand_cfg = load_brand_config(BASE_DIR)
    incoming_brand = body.get("brand") if isinstance(body.get("brand"), dict) else {}
    if incoming_brand:
        if incoming_brand.get("companyName"):
            brand_cfg["company_name"] = str(incoming_brand["companyName"]).strip()
        if incoming_brand.get("contentTone"):
            brand_cfg["tone"] = str(incoming_brand["contentTone"]).strip()
        if incoming_brand.get("industry"):
            brand_cfg["industry"] = str(incoming_brand["industry"]).strip()
        if incoming_brand.get("targetAudience"):
            brand_cfg["audience"] = str(incoming_brand["targetAudience"]).strip()
        if incoming_brand.get("websiteUrl"):
            contact = dict(brand_cfg.get("contact") or {})
            contact["website"] = str(incoming_brand["websiteUrl"]).strip()
            brand_cfg["contact"] = contact

    try:
        research = run_research_step(ev, models["research"])
        content = run_content_step(ev, research, brand_cfg, models["content"])
        prof = select_reference(BASE_DIR, reference_id=ref_id, event_type=research.get("event_type"))
        brief = adapt_event_to_reference(
            event_name=ev.name,
            event_type=research.get("event_type", "FESTIVAL"),
            event_date=ev.date.isoformat(),
            headline=content.get("poster_headline", topic),
            subtext=content.get("poster_subtext", ""),
            brand_tone=brand_cfg.get("tone", ""),
            profile=prof,
            model_id=models["design_brief"],
        )

        posters = {}
        render_metas = {}
        sim_report = None
        if mode != "caption":
            imgs, img_recs = generate_images_for_event(BASE_DIR, slug, brief["image_prompt"], models_cfg)
            if not imgs:
                err_detail = next((r.get("error") for r in img_recs if r.get("error")), None)
                raise HTTPException(
                    status_code=502,
                    detail=f"Image generation failed: {err_detail}" if err_detail else "Image generation failed.",
                )
            target = BASE_DIR / "jobs" / slug / f"poster_{imgs[0].stem}.png"
            corr = run_targeted_corrections(
                bg_path=imgs[0],
                profile=prof,
                headline=content["poster_headline"],
                subtext=content["poster_subtext"],
                company_name=brand_cfg["company_name"],
                logo_path=find_logo(BASE_DIR),
                out_path=target,
                eyebrow=brief.get("eyebrow_text") or "Wishes You",
                ribbon_label=brief.get("ribbon_label") or "",
                brand_contact=brand_cfg.get("contact"),
                base_dir=BASE_DIR,
                max_iterations=2,
                use_vision=False,
            )
            posters[imgs[0].stem] = str(target.relative_to(BASE_DIR))
            render_metas[imgs[0].stem] = corr["best_meta"]
            sim_report = corr["best_report"]

        quality = run_quality_step(ev, research, content, brief, brand_cfg, models["quality"])
        job = {
            "event": slug,
            "calendar_date": ev.date.isoformat(),
            "state": "AWAITING_APPROVAL",
            "research": research,
            "content": content,
            "design_brief": brief,
            "posters": posters,
            "render_meta": render_metas,
            "quality": quality,
            "similarity_report": sim_report,
        }
        save_job(BASE_DIR, slug, job)
        return {"ok": True, "generation": _serialize_job(job, base_url)}
    except (client.QuotaExhausted, client.AIError) as exc:
        raise HTTPException(status_code=503, detail=str(exc))

