"""Hybrid Agentic Orchestrator: AI Supervisor plans & revises; Python enforces safety & approval."""
import json
from pathlib import Path
import time
from typing import Literal

from pydantic import BaseModel

from app.ai import client
from app.ai.store import create_alert, db, log_audit
from app.config import settings
from pipeline_lib.ai_steps import (
    PrivacyError,
    run_content_step,
    run_design_brief_step,
    run_quality_step,
    run_research_step,
)
from pipeline_lib.calendar_csv import CalendarEvent, load_calendar
from pipeline_lib.critic import evaluate_poster_deterministic, evaluate_poster_with_vision
from pipeline_lib.imaging import (
    SUPPORTED_EXTENSIONS,
    find_logo,
    generate_images_for_event,
    render_poster,
)
from pipeline_lib.jobs import (
    approve_job,
    compute_approval_hash,
    load_brand_config,
    load_job,
    load_models_config,
    reject_job,
    save_job,
)

Action = Literal[
    "RUN_RESEARCH",
    "RUN_CONTENT",
    "REVISE_CONTENT",
    "RUN_DESIGN_BRIEF",
    "REVISE_DESIGN",
    "GENERATE_IMAGE",
    "RENDER_POSTER",
    "RUN_CRITIC_AND_QUALITY",
    "READY_FOR_HUMAN_APPROVAL",
    "STOP_NO_CONTENT",
]

SUPERVISOR_PROMPT = """You are the AI Campaign Supervisor for DESIQO.
Given the current campaign job state, decide the single best next action.

RULES:
1. Never skip missing prerequisites:
   - No research -> RUN_RESEARCH
   - research.content_required is false -> STOP_NO_CONTENT
   - No content -> RUN_CONTENT
   - No design_brief -> RUN_DESIGN_BRIEF
   - No background images -> GENERATE_IMAGE
   - No rendered posters -> RENDER_POSTER
   - No quality or design_critic -> RUN_CRITIC_AND_QUALITY
2. If quality.status == "NEEDS_REVIEW" or any design_critic entry has status == "NEEDS_REVIEW":
   - If revision_count < max_revisions:
     - Choose REVISE_CONTENT if issues are about text/facts/captions/hashtags/prohibited claims/headline length.
     - Choose REVISE_DESIGN if issues are about visual overlap, contrast, layout, missing artwork, or composition.
     - Provide concise, actionable feedback_for_agent summarizing the exact issues to fix.
   - If revision_count >= max_revisions:
     - Choose READY_FOR_HUMAN_APPROVAL so a human administrator can review the warnings.
3. If quality.status == "OK" and all design_critic entries are "OK":
   - Choose READY_FOR_HUMAN_APPROVAL.
4. You can NEVER approve or publish a campaign yourself."""


class SupervisorDecision(BaseModel):
    next_action: Action
    reasoning: str
    feedback_for_agent: str = ""


def _summarize_state(job: dict, has_images: bool, max_revisions: int) -> dict:
    critic = job.get("design_critic") or {}
    critic_summary = {
        k: {"status": v.get("status"), "issues": v.get("issues", [])[:5]}
        for k, v in critic.items()
    }
    quality = job.get("quality") or {}
    return {
        "event": job.get("event"),
        "revision_count": job.get("revision_count", 0),
        "max_revisions": max_revisions,
        "has_research": "research" in job,
        "content_required": (job.get("research") or {}).get("content_required"),
        "has_content": "content" in job,
        "content_status": (job.get("content") or {}).get("status"),
        "content_warnings": (job.get("content") or {}).get("warnings", [])[:5],
        "has_design_brief": "design_brief" in job,
        "has_images": has_images,
        "has_posters": bool(job.get("posters")),
        "has_critic": bool(critic),
        "critic_summary": critic_summary,
        "has_quality": "quality" in job,
        "quality_status": quality.get("status"),
        "quality_issues": quality.get("issues", [])[:5],
        "human_rejection_reason": job.get("rejection_reason"),
    }


def _ask_supervisor(job: dict, has_images: bool, max_revisions: int, model_id: str) -> SupervisorDecision:
    summary = _summarize_state(job, has_images, max_revisions)
    prev = settings.gemini_model
    settings.gemini_model = model_id
    try:
        return client.generate(
            SUPERVISOR_PROMPT,
            json.dumps(summary),
            SupervisorDecision,
            purpose="agentic_supervisor",
            data_category="public",
        )
    finally:
        settings.gemini_model = prev


def _guard_decision(decision: SupervisorDecision, job: dict, has_images: bool, max_revisions: int) -> SupervisorDecision:
    """Deterministic Python safety guard so the AI Supervisor cannot skip steps or loop forever."""
    if "research" not in job:
        return SupervisorDecision(next_action="RUN_RESEARCH", reasoning="Guard: research required first.")
    if not job["research"].get("content_required", True):
        return SupervisorDecision(next_action="STOP_NO_CONTENT", reasoning="Guard: research determined no post needed.")
    if "content" not in job:
        return SupervisorDecision(next_action="RUN_CONTENT", reasoning="Guard: content required.")
    if "design_brief" not in job:
        return SupervisorDecision(next_action="RUN_DESIGN_BRIEF", reasoning="Guard: design brief required.")
    if not has_images:
        return SupervisorDecision(next_action="GENERATE_IMAGE", reasoning="Guard: background image required.")
    if not job.get("posters"):
        return SupervisorDecision(next_action="RENDER_POSTER", reasoning="Guard: rendered poster required.")
    if "quality" not in job or "design_critic" not in job:
        return SupervisorDecision(next_action="RUN_CRITIC_AND_QUALITY", reasoning="Guard: critic and quality required.")

    rev = int(job.get("revision_count", 0))
    if decision.next_action in ("REVISE_CONTENT", "REVISE_DESIGN") and rev >= max_revisions:
        return SupervisorDecision(
            next_action="READY_FOR_HUMAN_APPROVAL",
            reasoning=f"Guard: reached max_revisions ({max_revisions}); handing off to human review.",
        )
    return decision


def _sync_campaign_db(base_dir: Path, event: CalendarEvent, job: dict) -> int | None:
    """Persist campaign state and versioned post snapshot into SQLite."""
    ws = settings.workspace_id
    now = time.time()
    campaign_id = f"{ws}:{event.id}"
    version_id = None

    poster_paths: list[Path] = []
    for rel in (job.get("posters") or {}).values():
        p = Path(rel)
        if not p.is_absolute():
            p = base_dir / p
        if p.is_file():
            poster_paths.append(p)

    content_hash = None
    if "content" in job and poster_paths:
        content_hash = compute_approval_hash(job["content"], poster_paths)

    validation = {
        "quality": job.get("quality"),
        "design_critic": job.get("design_critic"),
    }

    with db() as con:
        existing = con.execute("SELECT id, current_version_id FROM campaigns WHERE id=?", (campaign_id,)).fetchone()
        if existing is None:
            con.execute(
                "INSERT INTO campaigns(id,workspace_id,event_id,event_name,calendar_date,state,"
                "revision_count,last_error,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
                (campaign_id, ws, event.id, event.name, event.date.isoformat(), job.get("state", "NEW"),
                 int(job.get("revision_count", 0)), job.get("last_error"), now, now),
            )
        if "content" in job:
            row = con.execute(
                "SELECT COALESCE(MAX(version_num), 0) AS v FROM post_versions WHERE campaign_id=?",
                (campaign_id,),
            ).fetchone()
            next_v = int(row["v"]) + 1
            version_id = con.execute(
                "INSERT INTO post_versions(campaign_id,workspace_id,version_num,research_json,"
                "content_json,design_brief_json,posters_json,validation_json,content_hash,created_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,?)",
                (
                    campaign_id,
                    ws,
                    next_v,
                    json.dumps(job.get("research")),
                    json.dumps(job.get("content")),
                    json.dumps(job.get("design_brief")),
                    json.dumps(job.get("posters")),
                    json.dumps(validation),
                    content_hash,
                    now,
                ),
            ).lastrowid
            job["current_version_id"] = version_id
        con.execute(
            "UPDATE campaigns SET state=?, revision_count=?, current_version_id=COALESCE(?, current_version_id), "
            "last_error=?, updated_at=? WHERE id=?",
            (job.get("state", "NEW"), int(job.get("revision_count", 0)), version_id,
             job.get("last_error"), now, campaign_id),
        )
    return version_id


def run_agentic_campaign(
    event_id: str,
    base_dir: Path,
    *,
    max_revisions: int | None = None,
    use_vision_critic: bool | None = None,
    revision_feedback: str = "",
    reference_id: str | None = None,
    category: str | None = None,
) -> dict:
    """Run the autonomous AI-driven campaign loop until ready for human approval."""
    events, _ = load_calendar(base_dir / "calendar" / "events.csv")
    event = next((e for e in events if e.id == event_id), None)
    if event is None:
        raise ValueError(f"Event '{event_id}' not found in valid calendar rows.")

    models_cfg = load_models_config(base_dir)
    models = models_cfg["models"]
    brand_cfg = load_brand_config(base_dir)
    rev_limit = settings.max_revisions if max_revisions is None else max_revisions
    vision_on = settings.vision_critic_enabled if use_vision_critic is None else use_vision_critic

    job = load_job(base_dir, event.id) or {
        "event": event.id,
        "calendar_date": event.date.isoformat(),
        "state": "NEW",
        "revision_count": 0,
        "agent_trace": [],
    }
    if job.get("state") == "APPROVED":
        return job

    images_dir = base_dir / "jobs" / event.id / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    if revision_feedback:
        job["rejection_reason"] = revision_feedback
        job["revision_count"] = int(job.get("revision_count", 0)) + 1
        job.pop("approval", None)
        job.pop("quality", None)
        job.pop("design_critic", None)
        job.pop("posters", None)
        job.pop("design_brief", None)
        job.pop("content", None)
        if "research" in job and isinstance(job["research"], dict):
            job["research"]["revision_feedback"] = revision_feedback
        for old_img in images_dir.iterdir():
            if old_img.is_file() and old_img.suffix.lower() in SUPPORTED_EXTENSIONS:
                old_img.unlink(missing_ok=True)
    supervisor_model = models.get("quality") or models.get("research") or settings.gemini_model

    try:
        for _step in range(20):
            existing_images = sorted(
                p for p in images_dir.iterdir()
                if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS
            )
            raw_decision = _ask_supervisor(job, bool(existing_images), rev_limit, supervisor_model)
            decision = _guard_decision(raw_decision, job, bool(existing_images), rev_limit)
            job.setdefault("agent_trace", []).append({
                "action": decision.next_action,
                "reasoning": decision.reasoning,
                "feedback": decision.feedback_for_agent,
                "at": time.time(),
            })

            act = decision.next_action
            if act == "RUN_RESEARCH":
                job["research"] = run_research_step(event, models["research"])
                job["state"] = "RESEARCHED"
            elif act == "STOP_NO_CONTENT":
                job["state"] = "STOPPED_NO_CONTENT"
                save_job(base_dir, event.id, job)
                _sync_campaign_db(base_dir, event, job)
                return job
            elif act in ("RUN_CONTENT", "REVISE_CONTENT"):
                if act == "REVISE_CONTENT":
                    job["revision_count"] = int(job.get("revision_count", 0)) + 1
                    job.pop("quality", None)
                    job.pop("design_critic", None)
                    job.pop("posters", None)
                    fb = decision.feedback_for_agent or job.get("rejection_reason") or ""
                    if fb:
                        job["research"]["revision_feedback"] = fb
                job["content"] = run_content_step(event, job["research"], brand_cfg, models["content"])
                job["state"] = "CONTENT_DRAFTED"
            elif act in ("RUN_DESIGN_BRIEF", "REVISE_DESIGN"):
                if act == "REVISE_DESIGN":
                    job["revision_count"] = int(job.get("revision_count", 0)) + 1
                    job.pop("quality", None)
                    job.pop("design_critic", None)
                    job.pop("posters", None)
                    for old in existing_images:
                        old.unlink(missing_ok=True)
                    fb = decision.feedback_for_agent or job.get("rejection_reason") or ""
                    if fb:
                        job["content"]["revision_feedback"] = fb
                brief, refs_used, _ = run_design_brief_step(
                    base_dir,
                    event,
                    job["research"],
                    job["content"],
                    brand_cfg,
                    models["design_brief"],
                    reference_id=reference_id,
                    category=category,
                )
                job["design_brief"] = brief
                job["image_prompt"] = brief["image_prompt"]
                job["references_used"] = refs_used
                job["state"] = "DESIGN_BRIEFED"
            elif act == "GENERATE_IMAGE":
                imgs, img_records = generate_images_for_event(
                    base_dir, event.id, job["design_brief"]["image_prompt"], models_cfg
                )
                job.setdefault("image_generation", []).extend(img_records)
                if not imgs:
                    job["state"] = "IMAGE_GENERATION_FAILED"
                    save_job(base_dir, event.id, job)
                    _sync_campaign_db(base_dir, event, job)
                    create_alert("HIGH", "image_generation", f"All image providers failed for {event.id}")
                    return job
                job["state"] = "IMAGE_GENERATED"
            elif act == "RENDER_POSTER":
                logo_path = find_logo(base_dir)
                posters = {}
                render_metas = {}
                sim_reports = {}
                brief = job.get("design_brief") or {}
                ref_prof_dict = brief.get("reference_profile")
                eyebrow = brief.get("eyebrow_text") or job["research"].get("event_type") or ""
                for img_path in existing_images:
                    target = base_dir / "jobs" / event.id / f"poster_{img_path.stem}.png"
                    if ref_prof_dict is not None:
                        from design_system.correction_engine import run_targeted_corrections
                        from design_system.reference_intel import ReferenceDesignProfile

                        prof_obj = ReferenceDesignProfile.model_validate(ref_prof_dict)
                        corr = run_targeted_corrections(
                            bg_path=img_path,
                            profile=prof_obj,
                            headline=job["content"]["poster_headline"],
                            subtext=job["content"]["poster_subtext"],
                            company_name=brand_cfg["company_name"],
                            logo_path=logo_path,
                            out_path=target,
                            eyebrow=eyebrow,
                            ribbon_label=brief.get("ribbon_label") or "",
                            brand_contact=brand_cfg.get("contact"),
                            base_dir=base_dir,
                            max_iterations=2,
                            use_vision=False,
                        )
                        meta = corr["best_meta"]
                        if corr.get("best_report"):
                            sim_reports[img_path.stem] = corr["best_report"]
                    else:
                        meta = render_poster(
                            img_path,
                            job["content"]["poster_headline"],
                            job["content"]["poster_subtext"],
                            brand_cfg["company_name"],
                            logo_path,
                            target,
                            design_brief=brief,
                            eyebrow=eyebrow,
                            brand_contact=brand_cfg.get("contact"),
                            base_dir=base_dir,
                        )
                    render_metas[img_path.stem] = meta
                    posters[img_path.stem] = str(target.relative_to(base_dir))
                job["posters"] = posters
                job["render_meta"] = render_metas
                if sim_reports:
                    job["similarity_report"] = next(iter(sim_reports.values()))
                job["state"] = "POSTER_RENDERED"
            elif act == "RUN_CRITIC_AND_QUALITY":
                critic_results = {}
                for stem, rel_poster in (job.get("posters") or {}).items():
                    p_path = base_dir / rel_poster
                    if p_path.is_file():
                        meta = (job.get("render_meta") or {}).get(stem, {})
                        if vision_on:
                            critic_results[stem] = evaluate_poster_with_vision(
                                p_path, meta, job.get("design_brief"), models["quality"]
                            )
                        else:
                            critic_results[stem] = evaluate_poster_deterministic(
                                p_path, meta, job.get("design_brief")
                            )
                job["design_critic"] = critic_results
                job["quality"] = run_quality_step(
                    event, job["research"], job["content"], job["design_brief"], brand_cfg, models["quality"]
                )
                job["state"] = "VALIDATED"
            elif act == "READY_FOR_HUMAN_APPROVAL":
                job["state"] = "AWAITING_APPROVAL"
                save_job(base_dir, event.id, job)
                vid = _sync_campaign_db(base_dir, event, job)
                log_audit("agentic_supervisor", "READY_FOR_APPROVAL", "campaign", event.id,
                          {"version_id": vid, "revisions": job.get("revision_count", 0)})
                return job

            save_job(base_dir, event.id, job)

        job["state"] = "AWAITING_APPROVAL"
        save_job(base_dir, event.id, job)
        _sync_campaign_db(base_dir, event, job)
        return job
    except (client.QuotaExhausted, PrivacyError, client.AIError) as exc:
        job["last_error"] = str(exc)
        if isinstance(exc, client.QuotaExhausted):
            job["state"] = "PAUSED_QUOTA"
        elif "503" in str(exc) or "UNAVAILABLE" in str(exc):
            job["state"] = "PAUSED_TRANSIENT"
        else:
            job["state"] = "FAILED"
        save_job(base_dir, event.id, job)
        _sync_campaign_db(base_dir, event, job)
        create_alert("HIGH", "agentic_orchestrator", f"{event.id} stopped: {exc}")
        raise


def approve_campaign(event_id: str, base_dir: Path, approver: str = "admin") -> dict:
    job = approve_job(base_dir, event_id)
    ws = settings.workspace_id
    campaign_id = f"{ws}:{event_id}"
    with db() as con:
        row = con.execute("SELECT current_version_id FROM campaigns WHERE id=?", (campaign_id,)).fetchone()
        vid = int(row["current_version_id"]) if row and row["current_version_id"] else 0
        con.execute(
            "INSERT INTO approvals(campaign_id,workspace_id,version_id,decision,approver,reason,content_hash,created_at) "
            "VALUES(?,?,?,?,?,?,?,?)",
            (campaign_id, ws, vid, "APPROVED", approver, "", job["approval"]["hash"], time.time()),
        )
        con.execute(
            "UPDATE campaigns SET state='APPROVED', updated_at=? WHERE id=?",
            (time.time(), campaign_id),
        )
    log_audit(approver, "APPROVE_CAMPAIGN", "campaign", event_id, {"hash": job["approval"]["hash"], "version_id": vid})
    return job


def reject_campaign(event_id: str, reason: str, base_dir: Path, approver: str = "admin") -> dict:
    job = reject_job(base_dir, event_id, reason)
    ws = settings.workspace_id
    campaign_id = f"{ws}:{event_id}"
    with db() as con:
        row = con.execute("SELECT current_version_id FROM campaigns WHERE id=?", (campaign_id,)).fetchone()
        vid = int(row["current_version_id"]) if row and row["current_version_id"] else 0
        con.execute(
            "INSERT INTO approvals(campaign_id,workspace_id,version_id,decision,approver,reason,content_hash,created_at) "
            "VALUES(?,?,?,?,?,?,?,?)",
            (campaign_id, ws, vid, "REJECTED", approver, reason, "", time.time()),
        )
        con.execute(
            "UPDATE campaigns SET state='CHANGES_REQUESTED', updated_at=? WHERE id=?",
            (time.time(), campaign_id),
        )
    log_audit(approver, "REJECT_CAMPAIGN", "campaign", event_id, {"reason": reason, "version_id": vid})
    return job

