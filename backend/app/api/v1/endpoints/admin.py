import json
from typing import Any, Dict, Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Query, Response
from app.api.deps import require_platform_admin
from app.api.v1.endpoints.events import serialize_event
from app.api.v1.endpoints.posts import serialize_post
from app.api.v1.endpoints.profile import map_row_to_profile
from app.core.config import settings
from app.db.session import get_db_cursor
from app.services.integrations_service import get_integrations_status
from app.services.publishing_service import (
    _serialize_publish_job,
    compute_token_health,
    dispatch_due_scheduled_posts,
    execute_post_publish,
    has_platform_oauth_creds,
    parse_scheduled_datetime,
    refresh_social_account_token,
    sync_social_account_metrics,
)
from app.services.tenancy_service import (
    ServerAuthContext,
    assign_user_to_startup_workspace,
    list_startup_workspace_members,
    remove_startup_workspace_member,
    write_audit_log,
)

router = APIRouter()

ALLOWED_STARTUP_STATUSES = {"Active", "Inactive", "Pending", "Suspended"}
ALLOWED_POST_ACTIONS = {"approve", "reject", "schedule", "publish"}


@router.get("/me")
def get_admin_me(
    response: Response,
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              (SELECT COUNT(*)::int FROM public.startups WHERE is_demo = FALSE) AS startups,
              (SELECT COUNT(*)::int FROM public.desiqo_profiles p INNER JOIN public.startups s ON s.id = p.startup_id WHERE s.is_demo = FALSE) AS profiles,
              (SELECT COUNT(*)::int FROM public.desiqo_posts dp INNER JOIN public.startups s ON s.id = dp.startup_id WHERE s.is_demo = FALSE) AS posts,
              (SELECT COUNT(*)::int FROM public.desiqo_notifications dn INNER JOIN public.startups s ON s.id = dn.startup_id WHERE s.is_demo = FALSE) AS notifications,
              (SELECT COUNT(*)::int FROM public.audit_logs a LEFT JOIN public.startups s ON s.id = a.startup_id WHERE s.id IS NULL OR s.is_demo = FALSE) AS audit_logs
            """
        )
        summary = cur.fetchone()

    return {
        "admin": {
            "user": {
                "id": ctx.user.id,
                "email": ctx.user.email,
                "name": ctx.user.name,
            },
            "role": ctx.role,
            "isPlatformAdmin": ctx.is_platform_admin,
            "startupId": ctx.startup_id,
        },
        "branch": settings.NEON_BRANCH or None,
        "summary": dict(summary) if summary else None,
    }


def _resolve_date_bounds(
    range_key: str, from_date: Optional[str], to_date: Optional[str], col: str = "created_at"
) -> tuple[str, list[Any]]:
    if range_key == "custom" and from_date and to_date:
        return f"{col}::date >= %s::date AND {col}::date <= %s::date", [
            from_date,
            to_date,
        ]
    days = {"today": 1, "7d": 7, "30d": 30, "90d": 90}.get(range_key, 30)
    if range_key == "today":
        return f"{col} >= CURRENT_DATE", []
    return f"{col} >= NOW() - (%s || ' days')::interval", [days]


@router.get("/overview")
def get_admin_overview(
    response: Response,
    range: str = Query("30d"),
    from_date: Optional[str] = Query(None, alias="from"),
    to_date: Optional[str] = Query(None, alias="to"),
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    dp_where, dp_params = _resolve_date_bounds(range, from_date, to_date, col="dp.created_at")
    ag_where, ag_params = _resolve_date_bounds(range, from_date, to_date, col="ag.created_at")
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              COUNT(*)::int AS total_startups,
              COUNT(*) FILTER (WHERE status = 'Active')::int AS active_startups,
              COUNT(*) FILTER (WHERE status = 'Pending')::int AS pending_startups,
              COUNT(*) FILTER (WHERE status = 'Inactive')::int AS inactive_startups,
              COUNT(*) FILTER (WHERE status = 'Suspended')::int AS suspended_startups
            FROM public.startups
            WHERE is_demo = FALSE
            """
        )
        startup_stats = cur.fetchone() or {}

        cur.execute(
            f"""
            SELECT
              COUNT(*)::int AS total_posts,
              COUNT(*) FILTER (WHERE dp.status = 'pending')::int AS pending_posts,
              COUNT(*) FILTER (WHERE dp.status = 'approved')::int AS approved_posts,
              COUNT(*) FILTER (WHERE dp.status = 'scheduled')::int AS scheduled_posts,
              COUNT(*) FILTER (WHERE dp.status = 'published')::int AS published_posts,
              COALESCE(SUM(dp.views_count), 0)::bigint AS total_views,
              COALESCE(SUM(dp.likes_count), 0)::bigint AS total_likes,
              COALESCE(SUM(dp.comments_count), 0)::bigint AS total_comments
            FROM public.desiqo_posts dp
            INNER JOIN public.startups s ON s.id = dp.startup_id
            WHERE s.is_demo = FALSE AND {dp_where}
            """,
            dp_params,
        )
        post_stats = cur.fetchone() or {}

        cur.execute(
            """
            SELECT
              COUNT(*) FILTER (WHERE sa.connection_status = 'connected')::int AS connected_accounts,
              COUNT(*) FILTER (WHERE sa.token_health = 'Expired')::int AS expired_accounts
            FROM public.social_accounts sa
            INNER JOIN public.startups s ON s.id = sa.startup_id
            WHERE s.is_demo = FALSE
            """
        )
        social_stats = cur.fetchone() or {}

        cur.execute(
            f"""
            SELECT
              COUNT(*)::int AS total_ai_runs,
              COALESCE(SUM(ag.total_tokens), 0)::bigint AS total_ai_tokens,
              COALESCE(SUM(ag.estimated_cost_usd), 0)::float AS total_ai_cost
            FROM public.ai_generations ag
            INNER JOIN public.startups s ON s.id = ag.startup_id
            WHERE s.is_demo = FALSE AND {ag_where}
            """,
            ag_params,
        )
        ai_stats = cur.fetchone() or {}

        cur.execute(
            """
            SELECT COUNT(*)::int AS unread_notifications
            FROM public.desiqo_notifications dn
            INNER JOIN public.startups s ON s.id = dn.startup_id
            WHERE s.is_demo = FALSE AND dn.unread = TRUE
            """
        )
        notif_stats = cur.fetchone() or {}

    return {
        "range": range,
        "startups": startup_stats,
        "posts": post_stats,
        "social": social_stats,
        "ai": ai_stats,
        "notifications": notif_stats,
    }


@router.get("/startups")
def list_admin_startups(
    response: Response,
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              s.id,
              s.name,
              s.industry,
              s.status,
              s.is_demo,
              s.subscription_plan,
              s.billing_cycle,
              s.onboarding_completed,
              s.onboarding_completed_at,
              s.created_at,
              p.owner_name,
              p.company_name,
              p.company_email,
              p.contact_number,
              p.city,
              p.country,
              u.name AS account_name,
              u.email AS account_email,
              (SELECT COUNT(*)::int FROM public.social_accounts sa WHERE sa.startup_id = s.id AND sa.connection_status = 'connected') AS connected_social_count,
              (SELECT COUNT(*)::int FROM public.desiqo_posts dp WHERE dp.startup_id = s.id) AS total_posts_count,
              (SELECT COUNT(*)::int FROM public.desiqo_posts dp WHERE dp.startup_id = s.id AND dp.status = 'published') AS published_posts_count,
              (SELECT COALESCE(SUM(views_count), 0)::bigint FROM public.desiqo_posts dp WHERE dp.startup_id = s.id) AS views_sum,
              (SELECT COALESCE(SUM(likes_count + comments_count), 0)::bigint FROM public.desiqo_posts dp WHERE dp.startup_id = s.id) AS interactions_sum
            FROM public.startups s
            LEFT JOIN public.desiqo_profiles p ON p.startup_id = s.id
            LEFT JOIN neon_auth."user" u ON u.id = s.owner_user_id
            WHERE s.is_demo = FALSE
            ORDER BY s.created_at DESC
            """
        )
        rows = cur.fetchall()

    items = []
    for r in rows:
        created_at = r.get("created_at")
        views = int(r.get("views_sum") or 0)
        interactions = int(r.get("interactions_sum") or 0)
        eng_str = f"{round((interactions / views) * 100, 1)}%" if views > 0 else "0.0%"
        resolved_email = (
            (r.get("company_email") or "").strip()
            or (r.get("account_email") or "").strip()
        )
        resolved_owner = (
            (r.get("owner_name") or "").strip()
            or (r.get("account_name") or "").strip()
            or "Founder"
        )
        items.append(
            {
                "id": r["id"],
                "startupId": r["id"],
                "company": r.get("company_name") or r["name"],
                "industry": r.get("industry") or "Brand Design",
                "owner": resolved_owner,
                "contact": r.get("contact_number") or "",
                "email": resolved_email,
                "accountName": r.get("account_name") or "",
                "accountEmail": r.get("account_email") or "",
                "city": r.get("city") or "",
                "country": r.get("country") or "",
                "plan": r.get("subscription_plan") or "Starter",
                "billingCycle": r.get("billing_cycle") or "monthly",
                "onboardingCompleted": bool(r.get("onboarding_completed")),
                "status": r.get("status") or "Active",
                "isDemo": bool(r.get("is_demo")),
                "socialAccounts": int(r.get("connected_social_count") or 0),
                "totalPosts": int(r.get("total_posts_count") or 0),
                "publishedPosts": int(r.get("published_posts_count") or 0),
                "engagement": eng_str,
                "registeredOn": (
                    created_at.strftime("%b %d, %Y")
                    if hasattr(created_at, "strftime")
                    else str(created_at)
                ),
                "createdAt": (
                    created_at.isoformat() if hasattr(created_at, "isoformat") else created_at
                ),
            }
        )
    return {"startups": items}


@router.get("/startups/{startup_id}")
def get_admin_startup_detail(
    startup_id: str,
    response: Response,
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            "SELECT * FROM public.startups WHERE id = %s LIMIT 1",
            (startup_id,),
        )
        startup = cur.fetchone()
        if not startup:
            raise HTTPException(status_code=404, detail="Startup not found")

        cur.execute(
            "SELECT * FROM public.desiqo_profiles WHERE startup_id = %s LIMIT 1",
            (startup_id,),
        )
        profile_row = cur.fetchone()

        cur.execute(
            "SELECT * FROM public.desiqo_posts WHERE startup_id = %s ORDER BY created_at DESC LIMIT 100",
            (startup_id,),
        )
        posts_rows = cur.fetchall()

        cur.execute(
            "SELECT * FROM public.event_calendar_items WHERE startup_id = %s ORDER BY event_date ASC NULLS LAST LIMIT 50",
            (startup_id,),
        )
        events_rows = cur.fetchall()

        cur.execute(
            """
            SELECT id, platform, account_name, account_handle, connection_status,
                   token_health, followers_count, published_count, last_error, last_synced_at
            FROM public.social_accounts
            WHERE startup_id = %s
            """,
            (startup_id,),
        )
        social_rows = cur.fetchall()

        cur.execute(
            """
            SELECT COUNT(*)::int AS runs, COALESCE(SUM(total_tokens), 0)::bigint AS tokens,
                   COALESCE(SUM(estimated_cost_usd), 0)::float AS cost_usd
            FROM public.ai_generations
            WHERE startup_id = %s
            """,
            (startup_id,),
        )
        ai_summary = cur.fetchone() or {}

        cur.execute(
            """
            SELECT
              DATE(created_at) AS day,
              COUNT(*)::int AS posts_created,
              COALESCE(SUM(views_count), 0)::bigint AS views,
              COALESCE(SUM(likes_count + comments_count), 0)::bigint AS interactions
            FROM public.desiqo_posts
            WHERE startup_id = %s
              AND created_at >= NOW() - interval '90 days'
            GROUP BY DATE(created_at)
            ORDER BY day ASC
            """,
            (startup_id,),
        )
        perf_rows = cur.fetchall()

    posts = [serialize_post(p) for p in posts_rows]
    total_views = sum(p["views_count"] for p in posts)
    total_likes = sum(p["likes_count"] for p in posts)
    total_comments = sum(p["comments_count"] for p in posts)
    eng = round(((total_likes + total_comments) / total_views) * 100, 1) if total_views > 0 else 0.0

    profile = map_row_to_profile(profile_row) if profile_row else None
    created_at = startup.get("created_at")

    return {
        "startup": {
            "id": startup["id"],
            "name": startup["name"],
            "industry": startup["industry"],
            "status": startup["status"],
            "isDemo": bool(startup.get("is_demo")),
            "subscriptionPlan": startup.get("subscription_plan") or "Starter",
            "billingCycle": startup.get("billing_cycle") or "monthly",
            "onboardingCompleted": bool(startup.get("onboarding_completed")),
            "createdAt": created_at.isoformat() if hasattr(created_at, "isoformat") else created_at,
        },
        "profile": profile,
        "kpis": {
            "totalPosts": len(posts),
            "pendingPosts": sum(1 for p in posts if p["status"] == "pending"),
            "scheduledPosts": sum(1 for p in posts if p["status"] == "scheduled"),
            "publishedPosts": sum(1 for p in posts if p["status"] == "published"),
            "totalViews": total_views,
            "totalLikes": total_likes,
            "totalComments": total_comments,
            "engagementRate": eng,
            "eventsCount": len(events_rows),
            "aiRuns": int(ai_summary.get("runs") or 0),
            "aiTokens": int(ai_summary.get("tokens") or 0),
        },
        "performanceSeries": [
            {
                "date": r["day"].isoformat() if hasattr(r["day"], "isoformat") else str(r["day"]),
                "label": r["day"].strftime("%b %d") if hasattr(r["day"], "strftime") else str(r["day"]),
                "postsCreated": int(r["posts_created"]),
                "views": int(r["views"]),
                "interactions": int(r["interactions"]),
            }
            for r in perf_rows
        ],
        "posts": posts,
        "events": [serialize_event(e) for e in events_rows],
        "socialAccounts": [
            {
                "id": s["id"],
                "platform": s["platform"],
                "accountName": s.get("account_name") or "",
                "accountHandle": s.get("account_handle") or "",
                "connectionStatus": s.get("connection_status") or "disconnected",
                "tokenHealth": s.get("token_health") or "Active",
                "followers": int(s.get("followers_count") or 0),
                "published": int(s.get("published_count") or 0),
                "lastError": s.get("last_error"),
                "lastSyncedAt": (
                    s["last_synced_at"].isoformat()
                    if hasattr(s.get("last_synced_at"), "isoformat")
                    else s.get("last_synced_at")
                ),
            }
            for s in social_rows
        ],
    }


@router.patch("/startups/{startup_id}")
def update_admin_startup(
    startup_id: str,
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    next_status = str(body.get("status") or "").strip() or None
    if next_status and next_status not in ALLOWED_STARTUP_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid startup status")

    company = str(body.get("company") or body.get("companyName") or "").strip() or None
    industry = str(body.get("industry") or "").strip() or None
    owner = str(body.get("owner") or body.get("ownerName") or "").strip() or None
    contact = str(body.get("contact") or body.get("contactNumber") or "").strip() if ("contact" in body or "contactNumber" in body) else None
    email = str(body.get("email") or body.get("companyEmail") or "").strip() or None
    plan = str(body.get("plan") or body.get("subscriptionPlan") or "").strip() or None

    with get_db_cursor(commit=True) as cur:
        cur.execute("SELECT id FROM public.startups WHERE id = %s LIMIT 1", (startup_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Startup not found")

        cur.execute(
            """
            UPDATE public.startups
            SET
              name = COALESCE(%s, name),
              industry = COALESCE(%s, industry),
              status = COALESCE(%s, status),
              subscription_plan = COALESCE(%s, subscription_plan),
              updated_at = NOW()
            WHERE id = %s
            RETURNING *
            """,
            (company, industry, next_status, plan, startup_id),
        )
        updated_startup = cur.fetchone()

        cur.execute(
            """
            UPDATE public.desiqo_profiles
            SET
              company_name = COALESCE(%s, company_name),
              industry = COALESCE(%s, industry),
              owner_name = COALESCE(%s, owner_name),
              contact_number = COALESCE(%s, contact_number),
              company_email = COALESCE(%s, company_email),
              updated_at = NOW()
            WHERE startup_id = %s
            """,
            (company, industry, owner, contact, email, startup_id),
        )

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=startup_id,
        action="admin.startup_updated",
        target_type="startup",
        target_id=startup_id,
        metadata={"status": next_status, "company": company, "plan": plan},
    )

    return {
        "ok": True,
        "startup": {
            "id": updated_startup["id"],
            "company": updated_startup["name"],
            "industry": updated_startup["industry"],
            "status": updated_startup["status"],
            "plan": updated_startup.get("subscription_plan") or "Starter",
        },
    }


@router.delete("/startups/{startup_id}")
def delete_admin_startup(
    startup_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    if startup_id == "DSQ-STARTUP-0001":
        raise HTTPException(status_code=400, detail="Cannot delete demo seed workspace DSQ-STARTUP-0001.")

    with get_db_cursor(commit=True) as cur:
        cur.execute("DELETE FROM public.startups WHERE id = %s RETURNING id, name", (startup_id,))
        deleted = cur.fetchone()

    if not deleted:
        raise HTTPException(status_code=404, detail="Startup not found")

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=None,
        action="admin.startup_deleted",
        target_type="startup",
        target_id=startup_id,
        metadata={"name": deleted["name"]},
    )
    return {"ok": True, "deletedId": deleted["id"]}


@router.get("/startups/{startup_id}/members")
def list_admin_startup_members(
    startup_id: str,
    response: Response,
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    return {
        "startupId": startup_id,
        "members": list_startup_workspace_members(startup_id),
    }


@router.post("/startups/{startup_id}/members")
def assign_admin_startup_member(
    startup_id: str,
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    email = str(body.get("email") or "").strip()
    requested_role = str(body.get("memberRole") or "startup_member").strip()
    member_role = (
        "startup_owner" if requested_role == "startup_owner" else "startup_member"
    )
    return assign_user_to_startup_workspace(
        startup_id=startup_id,
        email=email,
        member_role=member_role,
        actor=ctx,
    )


@router.delete("/startups/{startup_id}/members/{user_id}")
def remove_admin_startup_member(
    startup_id: str,
    user_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    return remove_startup_workspace_member(
        startup_id=startup_id,
        target_user_id=user_id,
        actor=ctx,
    )


@router.get("/social-accounts")
def list_admin_social_accounts(
    response: Response,
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              sa.id,
              sa.startup_id,
              s.name AS startup_name,
              sa.platform,
              sa.account_name,
              sa.account_handle,
              sa.connection_status,
              sa.token_health,
              sa.followers_count,
              sa.published_count,
              sa.token_expires_at,
              sa.last_error,
              sa.last_synced_at
            FROM public.social_accounts sa
            INNER JOIN public.startups s ON s.id = sa.startup_id
            WHERE s.is_demo = FALSE
            ORDER BY sa.updated_at DESC
            """
        )
        rows = cur.fetchall()

    accounts = []
    for r in rows:
        ls = r.get("last_synced_at")
        conn_st = r.get("connection_status") or "disconnected"
        accounts.append(
            {
                "id": r["id"],
                "startupId": r["startup_id"],
                "startup": r["startup_name"],
                "platformId": r["platform"],
                "platformLabel": r["platform"].capitalize(),
                "accountHandle": r.get("account_handle") or r.get("account_name") or "",
                "connectionStatus": conn_st,
                "status": compute_token_health(r.get("token_expires_at"), conn_st),
                "followers": int(r.get("followers_count") or 0),
                "published": int(r.get("published_count") or 0),
                "syncFailed": conn_st == "error",
                "lastError": r.get("last_error"),
                "lastSync": ls.isoformat() if hasattr(ls, "isoformat") else (ls or "Never"),
            }
        )

    social_providers = [p for p in get_integrations_status() if p["category"] == "social"]
    return {"accounts": accounts, "providers": social_providers}


@router.post("/social-accounts/{account_id}/refresh")
async def admin_refresh_social_account(
    account_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            "SELECT * FROM public.social_accounts WHERE id = %s LIMIT 1",
            (account_id,),
        )
        row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Social account not found")

    platform = str(row["platform"]).lower()
    startup_id = row["startup_id"]
    creds_ok, _cid, _csec, missing = has_platform_oauth_creds(platform)

    if creds_ok and row.get("refresh_token_encrypted"):
        res = await refresh_social_account_token(platform, startup_id, row)
        updated = res.get("accountRow") or row
        write_audit_log(
            actor_user_id=ctx.user.id,
            actor_role=ctx.role,
            startup_id=startup_id,
            action="admin.social_refreshed",
            target_type="social_account",
            target_id=account_id,
            metadata={"platform": platform, "ok": bool(res.get("ok"))},
        )
        return {
            "ok": bool(res.get("ok")),
            "reauthRequired": bool(res.get("reauthRequired")),
            "message": res.get("message") or f"{platform} token refreshed.",
            "account": {
                "id": updated["id"],
                "startup_id": startup_id,
                "platform": platform,
                "connection_status": updated.get("connection_status"),
                "token_health": compute_token_health(updated.get("token_expires_at"), updated.get("connection_status")),
            },
        }

    if creds_ok and row.get("access_token_encrypted"):
        sync_res = await sync_social_account_metrics(platform, startup_id, row)
        updated = sync_res.get("accountRow") or row
        write_audit_log(
            actor_user_id=ctx.user.id,
            actor_role=ctx.role,
            startup_id=startup_id,
            action="admin.social_synced",
            target_type="social_account",
            target_id=account_id,
            metadata={"platform": platform, "ok": bool(sync_res.get("ok"))},
        )
        return {
            "ok": bool(sync_res.get("ok")),
            "reauthRequired": bool(sync_res.get("reauthRequired")),
            "message": sync_res.get("message") or f"{platform} account synced.",
            "account": {
                "id": updated["id"],
                "startup_id": startup_id,
                "platform": platform,
                "connection_status": updated.get("connection_status"),
                "token_health": compute_token_health(updated.get("token_expires_at"), updated.get("connection_status")),
            },
        }

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE public.social_accounts
            SET last_synced_at = NOW(), updated_at = NOW()
            WHERE id = %s
            RETURNING id, startup_id, platform, connection_status, token_health, token_expires_at
            """,
            (account_id,),
        )
        updated = cur.fetchone()
    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=startup_id,
        action="admin.social_refreshed",
        target_type="social_account",
        target_id=account_id,
        metadata={"platform": platform, "setupRequired": not creds_ok},
    )
    return {
        "ok": True,
        "setupRequired": not creds_ok,
        "missingEnvVars": missing,
        "message": (
            f"Setup required: Configure {' and '.join(missing)} for live OAuth refresh."
            if not creds_ok
            else f"{platform} account has no refresh token; startup re-authorization required."
        ),
        "account": {
            "id": updated["id"],
            "startup_id": updated["startup_id"],
            "platform": updated["platform"],
            "connection_status": updated["connection_status"],
            "token_health": compute_token_health(updated.get("token_expires_at"), updated.get("connection_status")),
        },
    }


@router.post("/social-accounts/{account_id}/disconnect")
def admin_disconnect_social_account(
    account_id: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE public.social_accounts
            SET
              connection_status = 'disconnected',
              access_token_encrypted = NULL,
              refresh_token_encrypted = NULL,
              token_expires_at = NULL,
              updated_at = NOW()
            WHERE id = %s
            RETURNING id, startup_id, platform
            """,
            (account_id,),
        )
        updated = cur.fetchone()
    if not updated:
        raise HTTPException(status_code=404, detail="Social account not found")
    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=updated["startup_id"],
        action="admin.social_disconnected",
        target_type="social_account",
        target_id=account_id,
        metadata={"platform": updated["platform"]},
    )
    return {"ok": True, "disconnectedId": account_id}


@router.get("/content-queue")
def get_admin_content_queue(
    response: Response,
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              dp.*,
              s.name AS startup_name
            FROM public.desiqo_posts dp
            INNER JOIN public.startups s ON s.id = dp.startup_id
            WHERE s.is_demo = FALSE
            ORDER BY dp.created_at DESC
            LIMIT 150
            """
        )
        rows = cur.fetchall()

    items = []
    for r in rows:
        item = serialize_post(r)
        item["startupName"] = r["startup_name"]
        items.append(item)
    return {"posts": items}


@router.patch("/posts/{post_id}/moderate")
async def moderate_post(
    post_id: str,
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    action = str(body.get("action") or "").strip().lower()
    if action not in ALLOWED_POST_ACTIONS:
        raise HTTPException(status_code=400, detail="Invalid moderation action")

    if action == "publish":
        with get_db_cursor() as cur:
            cur.execute("SELECT startup_id FROM public.desiqo_posts WHERE id = %s LIMIT 1", (post_id,))
            target = cur.fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Post not found")
        pub_result = await execute_post_publish(
            post_id=post_id,
            startup_id=target["startup_id"],
            trigger_source="admin",
            actor_user_id=ctx.user.id,
            actor_role=ctx.role,
            raise_on_error=False,
        )
        return pub_result

    status_map = {
        "approve": "approved",
        "reject": "rejected",
        "schedule": "scheduled",
    }
    next_status = status_map[action]
    reason = str(body.get("reason") or "").strip() or None
    scheduled_for = str(body.get("scheduledFor") or "").strip() or None
    scheduled_at = (
        parse_scheduled_datetime(scheduled_for, body.get("scheduledAt"), str(body.get("timezone") or "Asia/Kolkata"))
        if (scheduled_for or body.get("scheduledAt"))
        else None
    )

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE public.desiqo_posts
            SET
              status = %s,
              rejection_reason = CASE WHEN %s = 'rejected' THEN COALESCE(%s, rejection_reason) ELSE NULL END,
              scheduled_for = COALESCE(%s, scheduled_for),
              scheduled_at = COALESCE(%s, scheduled_at),
              updated_at = NOW()
            WHERE id = %s
            RETURNING *
            """,
            (next_status, next_status, reason, scheduled_for, scheduled_at, post_id),
        )
        updated = cur.fetchone()
        if not updated:
            raise HTTPException(status_code=404, detail="Post not found")

        cur.execute(
            """
            INSERT INTO public.desiqo_notifications (
              id, startup_id, title, detail, category, icon_kind, unread
            ) VALUES (%s, %s, %s, %s, 'approvals', 'approval', TRUE)
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title,
              detail = EXCLUDED.detail,
              unread = TRUE
            """,
            (
                f"notif-mod-{post_id}",
                updated["startup_id"],
                f"Post {next_status}: {updated['title']}",
                f"Platform admin updated '{updated['title']}' status to {next_status}."
                + (f" Reason: {reason}" if reason else ""),
            ),
        )

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=updated["startup_id"],
        action=f"admin.post_{action}",
        target_type="desiqo_post",
        target_id=post_id,
        metadata={"status": next_status, "reason": reason},
    )
    return {"ok": True, "post": serialize_post(updated)}


@router.get("/ai-usage")
def get_admin_ai_usage(
    response: Response,
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              ag.agent_id,
              ag.provider,
              ag.model_name,
              COUNT(*)::int AS requests,
              COALESCE(SUM(ag.input_tokens), 0)::bigint AS input_tokens,
              COALESCE(SUM(ag.output_tokens), 0)::bigint AS output_tokens,
              COALESCE(SUM(ag.total_tokens), 0)::bigint AS total_tokens,
              COALESCE(SUM(ag.estimated_cost_usd), 0)::float AS est_cost,
              COALESCE(AVG(ag.latency_ms), 0)::int AS avg_latency_ms
            FROM public.ai_generations ag
            INNER JOIN public.startups s ON s.id = ag.startup_id
            WHERE s.is_demo = FALSE
            GROUP BY ag.agent_id, ag.provider, ag.model_name
            ORDER BY requests DESC
            """
        )
        by_agent = [dict(r) for r in cur.fetchall()]

        cur.execute(
            """
            SELECT
              ag.id,
              ag.startup_id,
              s.name AS startup_name,
              ag.agent_id,
              ag.provider,
              ag.model_name,
              ag.input_tokens,
              ag.output_tokens,
              ag.total_tokens,
              ag.estimated_cost_usd,
              ag.latency_ms,
              ag.status,
              ag.created_at
            FROM public.ai_generations ag
            INNER JOIN public.startups s ON s.id = ag.startup_id
            WHERE s.is_demo = FALSE
            ORDER BY ag.created_at DESC
            LIMIT 100
            """
        )
        recent = [dict(r) for r in cur.fetchall()]

        cur.execute(
            "SELECT active_ai_model, global_daily_token_limit, startup_daily_token_limit, ai_agents_active FROM public.platform_settings WHERE id = 'global' LIMIT 1"
        )
        ps = cur.fetchone() or {}

    serialized_recent = []
    for r in recent:
        ca = r.get("created_at")
        serialized_recent.append(
            {
                "id": r["id"],
                "startupId": r["startup_id"],
                "startupName": r["startup_name"],
                "agentId": r["agent_id"],
                "provider": r["provider"],
                "modelName": r["model_name"],
                "inputTokens": int(r.get("input_tokens") or 0),
                "outputTokens": int(r.get("output_tokens") or 0),
                "totalTokens": int(r.get("total_tokens") or 0),
                "estimatedCostUsd": float(r.get("estimated_cost_usd") or 0),
                "latencyMs": int(r.get("latency_ms") or 0),
                "status": r["status"],
                "createdAt": ca.isoformat() if hasattr(ca, "isoformat") else ca,
            }
        )

    agents_active = ps.get("ai_agents_active") or {}
    total_requests = sum(int(a.get("requests") or 0) for a in by_agent)
    total_tokens = sum(int(a.get("total_tokens") or 0) for a in by_agent)
    total_cost = round(sum(float(a.get("est_cost") or 0) for a in by_agent), 6)
    failed_runs = sum(1 for r in serialized_recent if r["status"] == "failed")
    active_count = sum(1 for v in agents_active.values() if v is not False) if agents_active else 7

    return {
        "byAgent": by_agent,
        "recentRuns": serialized_recent,
        "summary": {
            "totalAgents": max(7, len(agents_active)),
            "activeAgents": active_count,
            "failedRuns": failed_runs,
            "totalRequests": total_requests,
            "totalTokens": total_tokens,
            "estimatedCostUsd": total_cost,
        },
        "config": {
            "activeAiModel": ps.get("active_ai_model") or "Gemini 2.5 Pro",
            "globalDailyTokenLimit": int(ps.get("global_daily_token_limit") or 10000000),
            "startupDailyTokenLimit": int(ps.get("startup_daily_token_limit") or 1000000),
            "aiAgentsActive": agents_active,
        },
        "providers": [p for p in get_integrations_status() if p["category"] == "ai"],
    }


@router.get("/analytics")
def get_admin_analytics(
    response: Response,
    range: str = Query("30d"),
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    days = {"today": 1, "7d": 7, "30d": 30, "90d": 90}.get(range, 30)
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              COUNT(*)::int AS total_posts,
              COUNT(*) FILTER (WHERE dp.status = 'published')::int AS published_posts,
              COALESCE(SUM(dp.views_count), 0)::bigint AS total_views,
              COALESCE(SUM(dp.likes_count), 0)::bigint AS total_likes,
              COALESCE(SUM(dp.comments_count), 0)::bigint AS total_comments
            FROM public.desiqo_posts dp
            INNER JOIN public.startups s ON s.id = dp.startup_id
            WHERE s.is_demo = FALSE
              AND dp.created_at >= NOW() - (%s || ' days')::interval
            """,
            (days,),
        )
        totals = cur.fetchone() or {}

        cur.execute(
            """
            SELECT
              DATE(dp.created_at) AS day,
              COUNT(*)::int AS posts_created,
              COALESCE(SUM(dp.views_count), 0)::bigint AS views,
              COALESCE(SUM(dp.likes_count + dp.comments_count), 0)::bigint AS interactions
            FROM public.desiqo_posts dp
            INNER JOIN public.startups s ON s.id = dp.startup_id
            WHERE s.is_demo = FALSE
              AND dp.created_at >= NOW() - (%s || ' days')::interval
            GROUP BY DATE(dp.created_at)
            ORDER BY day ASC
            """,
            (days,),
        )
        series_rows = cur.fetchall()

        cur.execute(
            """
            SELECT
              dp.platform,
              COUNT(*) FILTER (WHERE dp.status = 'published')::int AS published,
              COALESCE(SUM(dp.views_count), 0)::bigint AS views,
              COALESCE(SUM(dp.likes_count), 0)::bigint AS likes,
              COALESCE(SUM(dp.comments_count), 0)::bigint AS comments
            FROM public.desiqo_posts dp
            INNER JOIN public.startups s ON s.id = dp.startup_id
            WHERE s.is_demo = FALSE
              AND dp.created_at >= NOW() - (%s || ' days')::interval
            GROUP BY dp.platform
            """,
            (days,),
        )
        platform_summary = [dict(r) for r in cur.fetchall()]

        cur.execute(
            """
            SELECT
              s.id AS startup_id,
              s.name AS startup_name,
              COUNT(dp.id)::int AS posts,
              COUNT(dp.id) FILTER (WHERE dp.status = 'published')::int AS published,
              COALESCE(SUM(dp.views_count), 0)::bigint AS views,
              COALESCE(SUM(dp.likes_count + dp.comments_count), 0)::bigint AS interactions
            FROM public.startups s
            LEFT JOIN public.desiqo_posts dp ON dp.startup_id = s.id
              AND dp.created_at >= NOW() - (%s || ' days')::interval
            WHERE s.is_demo = FALSE
            GROUP BY s.id, s.name
            ORDER BY published DESC, views DESC
            """,
            (days,),
        )
        startup_reports = [dict(r) for r in cur.fetchall()]

        cur.execute(
            """
            SELECT
              dp.startup_id,
              s.name AS startup_name,
              COALESCE(NULLIF(dp.campaign, ''), 'Campaign') AS campaign,
              COUNT(dp.id)::int AS posts,
              COUNT(dp.id) FILTER (WHERE dp.status = 'published')::int AS published,
              COALESCE(SUM(dp.views_count), 0)::bigint AS views,
              COALESCE(SUM(dp.likes_count + dp.comments_count), 0)::bigint AS interactions
            FROM public.desiqo_posts dp
            INNER JOIN public.startups s ON s.id = dp.startup_id
            WHERE s.is_demo = FALSE
              AND dp.created_at >= NOW() - (%s || ' days')::interval
            GROUP BY dp.startup_id, s.name, COALESCE(NULLIF(dp.campaign, ''), 'Campaign')
            ORDER BY posts DESC, views DESC
            LIMIT 50
            """,
            (days,),
        )
        campaign_reports = [dict(r) for r in cur.fetchall()]

    total_posts = int(totals.get("total_posts") or 0)
    published_posts = int(totals.get("published_posts") or 0)
    total_views = int(totals.get("total_views") or 0)
    total_likes = int(totals.get("total_likes") or 0)
    total_comments = int(totals.get("total_comments") or 0)
    engagement_rate = (
        round(((total_likes + total_comments) / total_views) * 100, 1)
        if total_views > 0
        else 0.0
    )
    publish_success_rate = (
        round((published_posts / total_posts) * 100, 1) if total_posts > 0 else 0.0
    )

    return {
        "range": range,
        "kpis": {
            "totalPosts": total_posts,
            "publishedPosts": published_posts,
            "publishSuccessRate": publish_success_rate,
            "totalViews": total_views,
            "totalLikes": total_likes,
            "totalComments": total_comments,
            "engagementRate": engagement_rate,
        },
        "dailySeries": [
            {
                "date": r["day"].isoformat() if hasattr(r["day"], "isoformat") else str(r["day"]),
                "dateLabel": r["day"].strftime("%d %b") if hasattr(r["day"], "strftime") else str(r["day"]),
                "postsCreated": int(r["posts_created"]),
                "views": int(r["views"]),
                "interactions": int(r["interactions"]),
            }
            for r in series_rows
        ],
        "platformSummary": platform_summary,
        "startupReports": startup_reports,
        "campaignReports": campaign_reports,
    }


@router.get("/notifications")
def list_admin_notifications(
    response: Response,
    limit: int = Query(100, ge=1, le=200),
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT dn.*, s.name AS startup_name
            FROM public.desiqo_notifications dn
            INNER JOIN public.startups s ON s.id = dn.startup_id
            WHERE s.is_demo = FALSE
            ORDER BY dn.created_at DESC
            LIMIT %s
            """,
            (limit,),
        )
        rows = cur.fetchall()

    items = []
    for r in rows:
        ca = r.get("created_at")
        items.append(
            {
                "id": r["id"],
                "startupId": r["startup_id"],
                "startup": r["startup_name"],
                "title": r["title"],
                "detail": r["detail"],
                "category": r["category"],
                "iconKind": r["icon_kind"],
                "unread": bool(r["unread"]),
                "createdAt": ca.isoformat() if hasattr(ca, "isoformat") else ca,
            }
        )
    return {"notifications": items}


@router.patch("/notifications")
def update_admin_notifications(
    response: Response,
    body: Dict[str, Any] = Body(...),
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    mark_all = bool(body.get("markAllRead"))
    notif_id = str(body.get("id") or "").strip()
    unread = bool(body.get("unread", False))

    with get_db_cursor(commit=True) as cur:
        if mark_all:
            cur.execute("UPDATE public.desiqo_notifications SET unread = FALSE WHERE unread = TRUE")
        elif notif_id:
            cur.execute(
                "UPDATE public.desiqo_notifications SET unread = %s WHERE id = %s",
                (unread, notif_id),
            )
    return {"ok": True}


@router.get("/settings")
def get_admin_settings(
    response: Response,
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute("SELECT * FROM public.platform_settings WHERE id = 'global' LIMIT 1")
        row = cur.fetchone() or {}

    return {
        "settings": {
            "platformName": row.get("platform_name") or "DESIQO",
            "timezone": row.get("timezone") or "(UTC+05:30) India Standard Time",
            "defaultLanguage": row.get("default_language") or "English",
            "sessionTimeout": row.get("session_timeout") or "30 Minutes",
            "enforce2fa": bool(row.get("enforce_2fa", True)),
            "activeAiModel": row.get("active_ai_model") or "Gemini 2.5 Pro",
            "globalDailyTokenLimit": int(row.get("global_daily_token_limit") or 10000000),
            "startupDailyTokenLimit": int(row.get("startup_daily_token_limit") or 1000000),
            "globalPublishingActive": bool(row.get("global_publishing_active", True)),
            "platformChannelsActive": row.get("platform_channels_active") or {
                "instagram": True, "facebook": True, "linkedin": True, "twitter": True
            },
            "aiAgentsActive": row.get("ai_agents_active") or {},
            "notificationPrefs": row.get("notification_prefs") or {
                "startupRegistrations": True,
                "publishingAlerts": True,
                "aiAgentUpdates": True,
                "systemSync": True,
            },
            "adminProfile": row.get("admin_profile") or {
                "fullName": ctx.user.name,
                "emailAddress": ctx.user.email,
                "phoneNumber": "",
            },
        },
        "integrations": get_integrations_status(),
    }


@router.put("/settings")
def update_admin_settings(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute("SELECT * FROM public.platform_settings WHERE id = 'global' LIMIT 1")
        cur_row = cur.fetchone() or {}

        cur.execute(
            """
            INSERT INTO public.platform_settings (
              id, platform_name, timezone, default_language, session_timeout, enforce_2fa,
              active_ai_model, global_daily_token_limit, startup_daily_token_limit,
              global_publishing_active, platform_channels_active, ai_agents_active,
              notification_prefs, admin_profile, updated_at
            ) VALUES (
              'global', %s, %s, %s, %s, %s,
              %s, %s, %s,
              %s, %s::jsonb, %s::jsonb,
              %s::jsonb, %s::jsonb, NOW()
            )
            ON CONFLICT (id) DO UPDATE SET
              platform_name = EXCLUDED.platform_name,
              timezone = EXCLUDED.timezone,
              default_language = EXCLUDED.default_language,
              session_timeout = EXCLUDED.session_timeout,
              enforce_2fa = EXCLUDED.enforce_2fa,
              active_ai_model = EXCLUDED.active_ai_model,
              global_daily_token_limit = EXCLUDED.global_daily_token_limit,
              startup_daily_token_limit = EXCLUDED.startup_daily_token_limit,
              global_publishing_active = EXCLUDED.global_publishing_active,
              platform_channels_active = EXCLUDED.platform_channels_active,
              ai_agents_active = EXCLUDED.ai_agents_active,
              notification_prefs = EXCLUDED.notification_prefs,
              admin_profile = EXCLUDED.admin_profile,
              updated_at = NOW()
            """,
            (
                str(body.get("platformName") or cur_row.get("platform_name") or "DESIQO"),
                str(body.get("timezone") or cur_row.get("timezone") or "(UTC+05:30) India Standard Time"),
                str(body.get("defaultLanguage") or cur_row.get("default_language") or "English"),
                str(body.get("sessionTimeout") or cur_row.get("session_timeout") or "30 Minutes"),
                bool(body.get("enforce2fa") if "enforce2fa" in body else cur_row.get("enforce_2fa", True)),
                str(body.get("activeAiModel") or cur_row.get("active_ai_model") or "Gemini 2.5 Pro"),
                int(body.get("globalDailyTokenLimit") or cur_row.get("global_daily_token_limit") or 10000000),
                int(body.get("startupDailyTokenLimit") or cur_row.get("startup_daily_token_limit") or 1000000),
                bool(
                    body.get("globalPublishingActive")
                    if "globalPublishingActive" in body
                    else cur_row.get("global_publishing_active", True)
                ),
                json.dumps(
                    body.get("platformChannelsActive")
                    if isinstance(body.get("platformChannelsActive"), dict)
                    else (cur_row.get("platform_channels_active") or {"instagram": True, "facebook": True, "linkedin": True, "twitter": True})
                ),
                json.dumps(
                    body.get("aiAgentsActive")
                    if isinstance(body.get("aiAgentsActive"), dict)
                    else (cur_row.get("ai_agents_active") or {})
                ),
                json.dumps(
                    body.get("notificationPrefs")
                    if isinstance(body.get("notificationPrefs"), dict)
                    else (cur_row.get("notification_prefs") or {})
                ),
                json.dumps(
                    body.get("adminProfile")
                    if isinstance(body.get("adminProfile"), dict)
                    else (cur_row.get("admin_profile") or {})
                ),
            ),
        )

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=None,
        action="admin.settings_updated",
        target_type="platform_settings",
        target_id="global",
        metadata={"updatedKeys": list(body.keys())},
    )
    return {"ok": True}


@router.get("/audit-logs")
def get_admin_audit_logs(
    response: Response,
    limit: int = Query(50, ge=1, le=200),
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              a.id,
              a.actor_user_id,
              a.actor_role,
              a.startup_id,
              a.action,
              a.target_type,
              a.target_id,
              a.metadata,
              a.created_at,
              s.name AS startup_name,
              u.name AS actor_name,
              u.email AS actor_email
            FROM public.audit_logs a
            LEFT JOIN public.startups s ON s.id = a.startup_id
            LEFT JOIN neon_auth."user" u ON u.id = a.actor_user_id
            WHERE s.id IS NULL OR s.is_demo = FALSE
            ORDER BY a.created_at DESC
            LIMIT %s
            """,
            (limit,),
        )
        rows = cur.fetchall()

    logs = []
    for row in rows:
        created_at = row.get("created_at")
        logs.append(
            {
                "id": row["id"],
                "actorUserId": str(row["actor_user_id"]) if row.get("actor_user_id") else None,
                "actorRole": row.get("actor_role"),
                "actorName": row.get("actor_name"),
                "actorEmail": row.get("actor_email"),
                "startupId": row.get("startup_id"),
                "startupName": row.get("startup_name"),
                "action": row["action"],
                "targetType": row["target_type"],
                "targetId": row.get("target_id"),
                "metadata": row.get("metadata") or {},
                "createdAt": (
                    created_at.isoformat() if hasattr(created_at, "isoformat") else created_at
                ),
            }
        )
    return {"logs": logs}


@router.get("/publish-jobs")
def list_admin_publish_jobs(
    response: Response,
    limit: int = Query(default=60, ge=1, le=200),
    _ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT j.*, p.title AS post_title, s.name AS startup_name
            FROM public.publish_jobs j
            LEFT JOIN public.desiqo_posts p ON p.id = j.post_id
            INNER JOIN public.startups s ON s.id = j.startup_id
            WHERE s.is_demo = FALSE
            ORDER BY j.created_at DESC
            LIMIT %s
            """,
            (limit,),
        )
        rows = cur.fetchall()
    jobs = []
    for r in rows:
        item = _serialize_publish_job(r)
        item["postTitle"] = r.get("post_title") or r["post_id"]
        item["startupName"] = r.get("startup_name") or r["startup_id"]
        jobs.append(item)
    return {"jobs": jobs}


@router.post("/publishing/dispatch-due")
async def admin_dispatch_due_posts(
    response: Response,
    limit: int = Query(default=20, ge=1, le=100),
    ctx: ServerAuthContext = Depends(require_platform_admin),
):
    response.headers["Cache-Control"] = "no-store"
    summary = await dispatch_due_scheduled_posts(limit=limit)
    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=None,
        action="admin.publishing_dispatched_due",
        target_type="publish_scheduler",
        target_id="due-batch",
        metadata={
            "processed": summary["processed"],
            "succeeded": summary["succeeded"],
            "failed": summary["failed"],
        },
    )
    return {"ok": True, **summary}
