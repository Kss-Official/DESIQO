"""Time-zone-aware scheduler, idempotent publishing, and calendar event watcher."""
import hashlib
import json
from pathlib import Path
import time

from app.ai.crypto import decrypt_token
from app.ai.store import create_alert, db, is_stop_all_posts, log_audit
from app.config import settings
from app.orchestrator.agentic import run_agentic_campaign
from app.publishing.adapters import PublishError, publish_instagram, publish_linkedin
from pipeline_lib.calendar_csv import load_calendar, upcoming_events
from pipeline_lib.jobs import is_approval_valid, load_job

SUPPORTED_PUBLISH_PLATFORMS = {"LINKEDIN", "INSTAGRAM"}


def _idempotency_key(workspace_id: str, campaign_id: str, version_id: int, platform: str) -> str:
    raw = f"{workspace_id}:{campaign_id}:{version_id}:{platform.upper()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _format_caption(variant: dict) -> str:
    parts = [variant.get("hook", "").strip(), variant.get("caption", "").strip()]
    cta = (variant.get("call_to_action") or "").strip()
    if cta:
        parts.append(cta)
    tags = " ".join(variant.get("hashtags") or []).strip()
    if tags:
        parts.append(tags)
    return "\n\n".join(p for p in parts if p)


def _resolve_first_poster(base_dir: Path, job: dict) -> Path:
    posters = job.get("posters") or {}
    for rel in sorted(posters.values()):
        p = Path(rel)
        if not p.is_absolute():
            p = base_dir / p
        if p.is_file():
            return p
    raise FileNotFoundError("No rendered poster file found for job.")


def _get_platform_credentials(platform: str) -> tuple[str, str]:
    ws = settings.workspace_id
    with db() as con:
        row = con.execute(
            "SELECT account_ref, encrypted_token, status FROM social_accounts "
            "WHERE workspace_id=? AND platform=? AND status='CONNECTED' ORDER BY id DESC LIMIT 1",
            (ws, platform.upper()),
        ).fetchone()
    if row:
        return row["account_ref"], decrypt_token(row["encrypted_token"])
    if platform.upper() == "LINKEDIN":
        return settings.linkedin_org_urn, settings.linkedin_access_token
    if platform.upper() == "INSTAGRAM":
        return settings.instagram_business_account_id, settings.meta_access_token
    return "", ""


def schedule_campaign_posts(
    *,
    event_id: str,
    platforms: list[str],
    base_dir: Path,
    scheduled_for: float | None = None,
    time_zone: str = "Asia/Kolkata",
) -> list[dict]:
    """Schedule approved campaign posts for each requested platform with idempotency keys."""
    job = load_job(base_dir, event_id)
    if not job or job.get("state") != "APPROVED":
        raise ValueError(f"Campaign '{event_id}' must be APPROVED before scheduling.")
    if not is_approval_valid(base_dir, job):
        raise ValueError(f"Approval for '{event_id}' is invalid or voided by edits.")

    ws = settings.workspace_id
    campaign_id = f"{ws}:{event_id}"
    version_id = int(job.get("current_version_id") or 1)
    run_at = float(scheduled_for if scheduled_for is not None else time.time())
    now = time.time()

    resolved_creds = {}
    for plat in platforms:
        p_upper = plat.upper()
        if p_upper not in SUPPORTED_PUBLISH_PLATFORMS:
            raise ValueError(f"Unsupported publishing platform: {plat}")
        resolved_creds[p_upper] = _get_platform_credentials(p_upper)[0]

    created: list[dict] = []
    with db() as con:
        for plat in platforms:
            p_upper = plat.upper()
            idem = _idempotency_key(ws, campaign_id, version_id, p_upper)
            existing = con.execute(
                "SELECT id, status FROM scheduled_posts WHERE idempotency_key=?", (idem,)
            ).fetchone()
            if existing:
                created.append({
                    "scheduled_post_id": existing["id"],
                    "platform": p_upper,
                    "status": existing["status"],
                    "idempotency_key": idem,
                })
                continue
            account_ref = resolved_creds[p_upper]
            post_id = con.execute(
                "INSERT INTO scheduled_posts(workspace_id,campaign_id,version_id,platform,account_ref,"
                "scheduled_for,time_zone,idempotency_key,status,attempts,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,0,?,?)",
                (ws, campaign_id, version_id, p_upper, account_ref, run_at, time_zone, idem, "SCHEDULED", now, now),
            ).lastrowid
            created.append({
                "scheduled_post_id": post_id,
                "platform": p_upper,
                "status": "SCHEDULED",
                "idempotency_key": idem,
            })
    log_audit("scheduler", "SCHEDULE_POSTS", "campaign", event_id, {"platforms": platforms, "version_id": version_id})
    return created


def process_due_posts(base_dir: Path, now: float | None = None, dry_run: bool = False) -> list[dict]:
    """Publish due scheduled posts, honouring stop-all-posts, paused platforms, and approval validity."""
    now = now or time.time()
    ws = settings.workspace_id
    stop_all, paused_platforms = is_stop_all_posts(ws)
    if stop_all:
        return []

    with db() as con:
        due = con.execute(
            "SELECT * FROM scheduled_posts WHERE workspace_id=? AND status IN ('SCHEDULED','RETRYING') "
            "AND scheduled_for<=? ORDER BY id",
            (ws, now),
        ).fetchall()

    results: list[dict] = []
    for row in due:
        platform = row["platform"].upper()
        if platform in paused_platforms:
            continue

        event_id = row["campaign_id"].split(":", 1)[-1]
        job = load_job(base_dir, event_id)
        if not job or job.get("state") != "APPROVED" or not is_approval_valid(base_dir, job):
            err = "Approval missing or voided; refusing to publish."
            with db() as con:
                con.execute(
                    "UPDATE scheduled_posts SET status='FAILED', last_error=?, updated_at=? WHERE id=?",
                    (err, now, row["id"]),
                )
            create_alert("HIGH", "publishing", f"{event_id} ({platform}): {err}", ws)
            results.append({"id": row["id"], "platform": platform, "status": "FAILED", "error": err})
            continue

        variants = {v["platform"].upper(): v for v in (job.get("content") or {}).get("variants", [])}
        variant = variants.get(platform)
        if not variant:
            err = f"No content variant found for {platform}."
            with db() as con:
                con.execute(
                    "UPDATE scheduled_posts SET status='FAILED', last_error=?, updated_at=? WHERE id=?",
                    (err, now, row["id"]),
                )
            results.append({"id": row["id"], "platform": platform, "status": "FAILED", "error": err})
            continue

        caption = _format_caption(variant)
        poster_path = _resolve_first_poster(base_dir, job)
        account_ref, token = _get_platform_credentials(platform)
        attempts = int(row["attempts"]) + 1

        try:
            if platform == "LINKEDIN":
                res = publish_linkedin(
                    caption=caption,
                    image_path=poster_path,
                    org_urn=account_ref,
                    access_token=token,
                    dry_run=dry_run,
                )
            elif platform == "INSTAGRAM":
                pub_url = (
                    f"{settings.public_base_url.rstrip('/')}/jobs/{event_id}/{poster_path.name}"
                    if settings.public_base_url
                    else ""
                )
                res = publish_instagram(
                    caption=caption,
                    image_path=poster_path,
                    image_public_url=pub_url,
                    ig_account_id=account_ref,
                    access_token=token,
                    dry_run=dry_run,
                )
            else:
                raise PublishError(f"Unsupported platform {platform}")

            with db() as con:
                con.execute(
                    "UPDATE scheduled_posts SET status='PUBLISHED', attempts=?, last_error=NULL, updated_at=? WHERE id=?",
                    (attempts, now, row["id"]),
                )
                con.execute(
                    "INSERT INTO publishing_logs(workspace_id,scheduled_post_id,platform,status,external_post_id,response_json,created_at) "
                    "VALUES(?,?,?,?,?,?,?)",
                    (ws, row["id"], platform, "PUBLISHED", res.get("external_post_id"), json.dumps(res), now),
                )
            log_audit("publishing_agent", "PUBLISH_SUCCESS", "scheduled_post", str(row["id"]), res, ws)
            results.append({"id": row["id"], "platform": platform, "status": "PUBLISHED", **res})
        except Exception as exc:
            err = str(exc)
            new_status = "FAILED" if attempts >= 3 else "RETRYING"
            next_time = now + (60 * attempts)
            with db() as con:
                con.execute(
                    "UPDATE scheduled_posts SET status=?, attempts=?, scheduled_for=?, last_error=?, updated_at=? WHERE id=?",
                    (new_status, attempts, next_time, err, now, row["id"]),
                )
                con.execute(
                    "INSERT INTO publishing_logs(workspace_id,scheduled_post_id,platform,status,error,created_at) "
                    "VALUES(?,?,?,?,?,?)",
                    (ws, row["id"], platform, new_status, err, now),
                )
            create_alert("HIGH", "publishing", f"{event_id} ({platform}) publish failed: {err}", ws)
            results.append({"id": row["id"], "platform": platform, "status": new_status, "error": err})
    return results


def watch_upcoming_events(base_dir: Path, days: int | None = None) -> list[str]:
    """Detect upcoming calendar events without campaigns and launch agentic drafting."""
    events, _ = load_calendar(base_dir / "calendar" / "events.csv")
    items = upcoming_events(events, days=days or settings.auto_watch_days)
    ws = settings.workspace_id
    with db() as con:
        existing = {
            r["event_id"]
            for r in con.execute("SELECT event_id FROM campaigns WHERE workspace_id=?", (ws,)).fetchall()
        }
    triggered: list[str] = []
    for ev in items:
        if ev.id not in existing:
            run_agentic_campaign(ev.id, base_dir)
            triggered.append(ev.id)
    return triggered

