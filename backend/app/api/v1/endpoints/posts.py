import json
import time
from typing import Any, Dict
from fastapi import APIRouter, Body, Depends, HTTPException, Query, Response, status
from app.api.deps import require_startup_context
from app.core.config import settings
from app.db.session import get_db_cursor
from app.services.publishing_service import execute_post_publish, parse_scheduled_datetime
from app.services.storage_service import presign_get_url
from app.services.tenancy_service import ServerAuthContext, write_audit_log

router = APIRouter()

VALID_POST_STATUSES = {
    "draft",
    "pending",
    "approved",
    "rejected",
    "scheduled",
    "published",
    "failed",
}


def serialize_post(row: Dict[str, Any]) -> Dict[str, Any]:
    created_at = row.get("created_at")
    updated_at = row.get("updated_at")
    published_at = row.get("published_at")
    scheduled_at = row.get("scheduled_at")
    image_url = row.get("image_url")
    if row.get("storage_key"):
        try:
            image_url = presign_get_url(row["storage_key"], expires_in=3600)
        except Exception:
            pass
    return {
        "id": row["id"],
        "startup_id": row["startup_id"],
        "title": row["title"],
        "platform": row["platform"],
        "status": row["status"],
        "caption": row.get("caption") or "",
        "scheduled_for": row.get("scheduled_for"),
        "scheduled_at": (
            scheduled_at.isoformat() if hasattr(scheduled_at, "isoformat") else scheduled_at
        ),
        "timezone": row.get("timezone") or "Asia/Kolkata",
        "image_url": image_url,
        "storage_key": row.get("storage_key"),
        "ai_generation_id": row.get("ai_generation_id"),
        "hashtags": row.get("hashtags") if isinstance(row.get("hashtags"), list) else [],
        "metadata": row.get("metadata") if isinstance(row.get("metadata"), dict) else {},
        "campaign": row.get("campaign") or "Campaign",
        "post_version": row.get("post_version") or "V1",
        "rejection_reason": row.get("rejection_reason"),
        "external_post_id": row.get("external_post_id"),
        "external_post_url": row.get("external_post_url"),
        "publish_error": row.get("publish_error"),
        "publish_attempts": int(row.get("publish_attempts") or 0),
        "likes_count": int(row.get("likes_count") or 0),
        "views_count": int(row.get("views_count") or 0),
        "comments_count": int(row.get("comments_count") or 0),
        "published_at": (
            published_at.isoformat()
            if hasattr(published_at, "isoformat")
            else published_at
        ),
        "updated_at": (
            updated_at.isoformat() if hasattr(updated_at, "isoformat") else updated_at
        ),
        "created_at": (
            created_at.isoformat() if hasattr(created_at, "isoformat") else created_at
        ),
    }


@router.get("")
def list_posts(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT * FROM public.desiqo_posts
            WHERE startup_id = %s
            ORDER BY created_at DESC
            LIMIT 100
            """,
            (ctx.startup_id,),
        )
        rows = cur.fetchall()
    return {"posts": [serialize_post(r) for r in rows]}


def create_or_update_post_record(
    body: Dict[str, Any],
    ctx: ServerAuthContext,
    *,
    forced_platform: str | None = None,
) -> Dict[str, Any]:
    """Validates ownership and inserts or updates a post row in public.desiqo_posts."""
    raw_id = body.get("id")
    post_id = (
        raw_id.strip()
        if isinstance(raw_id, str) and raw_id.strip()
        else f"post-{int(time.time() * 1000)}"
    )
    startup_id = ctx.startup_id
    title = str(body.get("title") or "Untitled Campaign Post").strip()
    platform = (forced_platform or str(body.get("platform") or "instagram")).strip().lower()
    post_status = str(body.get("status") or "pending").strip().lower()
    if post_status not in VALID_POST_STATUSES:
        post_status = "pending"
    caption = str(body.get("caption") or "").strip()
    scheduled_for = str(body["scheduledFor"]).strip() if body.get("scheduledFor") else None
    timezone_name = str(body.get("timezone") or "Asia/Kolkata").strip() or "Asia/Kolkata"
    scheduled_at = parse_scheduled_datetime(
        scheduled_for,
        body.get("scheduledAt"),
        timezone_name,
    )
    if post_status == "scheduled" and scheduled_at is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid scheduled date and time required when scheduling a post.",
        )
    image_url = str(body["imageUrl"]) if body.get("imageUrl") else None
    storage_key = str(body["storageKey"]).strip() if isinstance(body.get("storageKey"), str) and body["storageKey"].strip() else None
    if storage_key and not storage_key.startswith(f"{ctx.startup_id}/"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: storageKey does not belong to current startup.",
        )
    ai_generation_id = str(body["aiGenerationId"]).strip() if isinstance(body.get("aiGenerationId"), str) and body["aiGenerationId"].strip() else None
    hashtags = body.get("hashtags") if isinstance(body.get("hashtags"), list) else []
    metadata = body.get("metadata") if isinstance(body.get("metadata"), dict) else {}
    campaign = str(body.get("campaign") or body.get("tag") or "Campaign").strip()
    post_version = str(body.get("postVersion") or "V1").strip()

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT startup_id FROM public.desiqo_posts WHERE id = %s LIMIT 1",
            (post_id,),
        )
        existing = cur.fetchone()
        if existing and existing["startup_id"] != startup_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: post ID belongs to another startup.",
            )

        if ai_generation_id:
            cur.execute(
                "SELECT startup_id FROM public.ai_generations WHERE id = %s LIMIT 1",
                (ai_generation_id,),
            )
            gen_row = cur.fetchone()
            if not gen_row:
                ai_generation_id = None
            elif gen_row["startup_id"] != startup_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Forbidden: AI generation belongs to another startup.",
                )

        cur.execute(
            """
            INSERT INTO public.desiqo_posts (
              id, startup_id, title, platform, status, caption, scheduled_for, scheduled_at, timezone,
              image_url, storage_key, ai_generation_id, hashtags, metadata,
              campaign, post_version, updated_at, created_by
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s, %s, NOW(), %s::uuid)
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title,
              platform = EXCLUDED.platform,
              status = EXCLUDED.status,
              caption = EXCLUDED.caption,
              scheduled_for = EXCLUDED.scheduled_for,
              scheduled_at = CASE
                WHEN EXCLUDED.status = 'scheduled' OR EXCLUDED.scheduled_at IS NOT NULL THEN EXCLUDED.scheduled_at
                WHEN LOWER(COALESCE(EXCLUDED.scheduled_for, '')) IN ('', 'unscheduled') THEN NULL
                ELSE public.desiqo_posts.scheduled_at
              END,
              timezone = COALESCE(EXCLUDED.timezone, public.desiqo_posts.timezone),
              image_url = COALESCE(EXCLUDED.image_url, public.desiqo_posts.image_url),
              storage_key = COALESCE(EXCLUDED.storage_key, public.desiqo_posts.storage_key),
              ai_generation_id = COALESCE(EXCLUDED.ai_generation_id, public.desiqo_posts.ai_generation_id),
              hashtags = CASE WHEN jsonb_array_length(EXCLUDED.hashtags) > 0 THEN EXCLUDED.hashtags ELSE public.desiqo_posts.hashtags END,
              metadata = CASE WHEN EXCLUDED.metadata <> '{}'::jsonb THEN EXCLUDED.metadata ELSE public.desiqo_posts.metadata END,
              campaign = EXCLUDED.campaign,
              post_version = EXCLUDED.post_version,
              updated_at = NOW()
            RETURNING *
            """,
            (
                post_id,
                startup_id,
                title,
                platform,
                post_status,
                caption,
                scheduled_for,
                scheduled_at,
                timezone_name,
                image_url,
                storage_key,
                ai_generation_id,
                json.dumps(hashtags),
                json.dumps(metadata),
                campaign,
                post_version,
                ctx.user.id,
            ),
        )
        saved = cur.fetchone()

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=startup_id,
        action="post.saved",
        target_type="desiqo_post",
        target_id=saved["id"] if saved else post_id,
        metadata={"platform": platform, "status": post_status, "title": title},
    )
    return saved


@router.post("")
def upsert_post(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    saved = create_or_update_post_record(body, ctx)
    return {"ok": True, "post": serialize_post(saved)}


@router.patch("")
def update_post(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    post_id = body.get("id").strip() if isinstance(body.get("id"), str) else ""
    if not post_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="id is required"
        )

    post_status = (
        str(body["status"]).strip().lower() if body.get("status") else None
    )
    if post_status and post_status not in VALID_POST_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid post status"
        )

    has_scheduled_for = "scheduledFor" in body
    has_scheduled_at = "scheduledAt" in body
    has_timezone = "timezone" in body and bool(str(body.get("timezone") or "").strip())

    scheduled_for = (
        str(body["scheduledFor"]).strip()
        if has_scheduled_for and body["scheduledFor"] is not None
        else None
    )
    timezone_name = str(body["timezone"]).strip() if has_timezone else None
    title = str(body["title"]).strip() if body.get("title") else None
    caption = str(body["caption"]).strip() if "caption" in body and body["caption"] is not None else None
    post_version = str(body["postVersion"]).strip() if body.get("postVersion") else None
    rejection_reason = (
        str(body["rejectionReason"]).strip()
        if "rejectionReason" in body and body["rejectionReason"] is not None
        else None
    )

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT id, startup_id, status, scheduled_for, scheduled_at, timezone
            FROM public.desiqo_posts
            WHERE id = %s AND startup_id = %s
            LIMIT 1
            """,
            (post_id, ctx.startup_id),
        )
        existing = cur.fetchone()
        if not existing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Post not found for current startup.",
            )

        effective_status = post_status or existing["status"]
        effective_timezone = timezone_name or existing.get("timezone") or "Asia/Kolkata"
        effective_scheduled_for = scheduled_for if has_scheduled_for else existing.get("scheduled_for")

        recompute_schedule = (
            has_scheduled_for
            or has_scheduled_at
            or has_timezone
            or effective_status == "scheduled"
        )
        clear_scheduled_at = False
        scheduled_at = None

        if recompute_schedule:
            is_explicit_unschedule = (
                has_scheduled_for
                and (scheduled_for is None or scheduled_for.lower() in ("", "unscheduled"))
                and not (has_scheduled_at and body.get("scheduledAt"))
            )
            if is_explicit_unschedule:
                clear_scheduled_at = True
            else:
                scheduled_at = parse_scheduled_datetime(
                    effective_scheduled_for,
                    body.get("scheduledAt") if has_scheduled_at else None,
                    effective_timezone,
                )
            if effective_status == "scheduled" and scheduled_at is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Valid scheduled date and time required when scheduling a post.",
                )

        cur.execute(
            """
            UPDATE public.desiqo_posts
            SET
              status = COALESCE(%s, status),
              scheduled_for = CASE WHEN %s THEN %s ELSE scheduled_for END,
              scheduled_at = CASE
                WHEN %s THEN NULL
                WHEN %s IS NOT NULL THEN %s
                ELSE scheduled_at
              END,
              timezone = COALESCE(%s, timezone),
              title = COALESCE(%s, title),
              caption = COALESCE(%s, caption),
              post_version = COALESCE(%s, post_version),
              rejection_reason = COALESCE(%s, rejection_reason),
              published_at = CASE WHEN %s = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END,
              updated_at = NOW()
            WHERE id = %s AND startup_id = %s
            RETURNING *
            """,
            (
                post_status,
                has_scheduled_for,
                scheduled_for,
                clear_scheduled_at,
                scheduled_at,
                scheduled_at,
                timezone_name,
                title,
                caption,
                post_version,
                rejection_reason,
                post_status,
                post_id,
                ctx.startup_id,
            ),
        )
        updated = cur.fetchone()

    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found for current startup.",
        )

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="post.scheduled" if effective_status == "scheduled" else "post.updated",
        target_type="desiqo_post",
        target_id=post_id,
        metadata={
            "status": effective_status,
            "scheduledFor": updated.get("scheduled_for"),
            "timezone": effective_timezone,
        },
    )

    return {"ok": True, "post": serialize_post(updated)}


@router.post("/{post_id}/publish")
async def publish_post(
    post_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    """
    Validates startup status, global/startup publishing controls, and real OAuth credentials
    before dispatching to Instagram, Facebook, LinkedIn, or X via official APIs.
    Never fabricates external post IDs or fake success responses.
    """
    response.headers["Cache-Control"] = "no-store"
    return await execute_post_publish(
        post_id=post_id,
        startup_id=ctx.startup_id,
        trigger_source="manual",
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        raise_on_error=True,
    )


@router.delete("")
def delete_post(
    response: Response,
    id: str = Query(..., min_length=1),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "DELETE FROM public.desiqo_posts WHERE id = %s AND startup_id = %s RETURNING id",
            (id, ctx.startup_id),
        )
        deleted = cur.fetchone()

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found for current startup.",
        )

    return {"ok": True, "deletedId": deleted["id"]}
