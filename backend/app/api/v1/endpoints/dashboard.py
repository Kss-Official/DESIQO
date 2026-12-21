from fastapi import APIRouter, Depends, Response
from app.api.deps import require_startup_context
from app.api.v1.endpoints.events import serialize_event
from app.api.v1.endpoints.posts import serialize_post
from app.api.v1.endpoints.profile import map_row_to_profile
from app.api.v1.endpoints.social import (
    _serialize_account,
    serialize_social_permissions,
)
from app.db.session import get_db_cursor
from app.services.storage_service import presign_get_url
from app.services.tenancy_service import ServerAuthContext

router = APIRouter()


@router.get("/summary")
def get_dashboard_summary(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT id, name, industry, status, subscription_plan, billing_cycle,
                   onboarding_completed, onboarding_completed_at, created_at
            FROM public.startups
            WHERE id = %s
            LIMIT 1
            """,
            (ctx.startup_id,),
        )
        startup_row = cur.fetchone()

        cur.execute(
            "SELECT * FROM public.desiqo_profiles WHERE startup_id = %s LIMIT 1",
            (ctx.startup_id,),
        )
        profile_row = cur.fetchone()

        cur.execute(
            """
            SELECT * FROM public.desiqo_posts
            WHERE startup_id = %s
            ORDER BY created_at DESC
            LIMIT 100
            """,
            (ctx.startup_id,),
        )
        posts_rows = cur.fetchall()

        cur.execute(
            """
            SELECT * FROM public.event_calendar_items
            WHERE startup_id = %s
            ORDER BY event_date ASC NULLS LAST, created_at DESC
            LIMIT 150
            """,
            (ctx.startup_id,),
        )
        event_rows = cur.fetchall()

        cur.execute(
            """
            SELECT id, startup_id, platform, account_name, account_handle, external_account_id,
                   connection_status, token_health, followers_count, published_count,
                   token_expires_at, last_error, last_synced_at, refresh_token_encrypted, metadata
            FROM public.social_accounts
            WHERE startup_id = %s
            """,
            (ctx.startup_id,),
        )
        social_rows = cur.fetchall()

        cur.execute(
            """
            SELECT id, startup_id, title, detail, category, icon_kind, unread, created_at
            FROM public.desiqo_notifications
            WHERE startup_id = %s
            ORDER BY created_at DESC
            LIMIT 50
            """,
            (ctx.startup_id,),
        )
        notif_rows = cur.fetchall()

        cur.execute(
            """
            SELECT id, title, asset_type, meta_label, event_tag, status, storage_key, mime_type, folder, created_at
            FROM public.desiqo_media_assets
            WHERE startup_id = %s
              AND asset_type IN ('Campaign Creative', 'Poster Art', 'Generated Creative', 'Social Graphic')
              AND COALESCE(folder, '') NOT IN ('Event Calendars', 'Brand Guidelines', 'Brand Assets')
            ORDER BY created_at DESC
            LIMIT 20
            """,
            (ctx.startup_id,),
        )
        media_rows = cur.fetchall()

        cur.execute(
            """
            SELECT id, action, target_type, target_id, metadata, created_at
            FROM public.audit_logs
            WHERE startup_id = %s
            ORDER BY created_at DESC
            LIMIT 20
            """,
            (ctx.startup_id,),
        )
        activity_rows = cur.fetchall()

        cur.execute(
            "SELECT * FROM public.startup_settings WHERE startup_id = %s LIMIT 1",
            (ctx.startup_id,),
        )
        settings_row = cur.fetchone()

        cur.execute(
            """
            SELECT COUNT(*)::int AS total_runs
            FROM public.ai_generations
            WHERE startup_id = %s
            """,
            (ctx.startup_id,),
        )
        ai_count_row = cur.fetchone()

    posts = [serialize_post(r) for r in posts_rows]
    total_posts = len(posts)
    pending_posts = sum(1 for p in posts if p["status"] == "pending")
    scheduled_posts = sum(1 for p in posts if p["status"] == "scheduled")
    published_posts = sum(1 for p in posts if p["status"] == "published")
    approved_posts = sum(1 for p in posts if p["status"] == "approved")

    total_likes = sum(p["likes_count"] for p in posts)
    total_views = sum(p["views_count"] for p in posts)
    total_comments = sum(p["comments_count"] for p in posts)
    engagement_rate = (
        round(((total_likes + total_comments) / total_views) * 100, 1)
        if total_views > 0
        else 0.0
    )

    by_plat = {r["platform"]: r for r in social_rows}
    social_accounts = [
        _serialize_account(plat, by_plat.get(plat))
        for plat in ("instagram", "facebook", "linkedin", "twitter")
    ]

    latest_images = []
    doc_extensions = (".pdf", ".doc", ".docx", ".csv", ".txt", ".xlsx")
    for m in media_rows:
        mime = str(m.get("mime_type") or "").lower()
        storage_key = str(m.get("storage_key") or "").lower()
        title_lower = str(m.get("title") or "").lower()
        meta_lower = str(m.get("meta_label") or "").lower()
        if mime and not mime.startswith("image/"):
            continue
        if any(storage_key.endswith(ext) or title_lower.endswith(ext) for ext in doc_extensions):
            continue
        if "event calendar" in meta_lower or "brand guidelines" in meta_lower or "company logo" in meta_lower:
            continue
        signed_url = None
        if m.get("storage_key"):
            try:
                signed_url = presign_get_url(m["storage_key"], expires_in=3600)
            except Exception:
                signed_url = None
        created_at = m.get("created_at")
        latest_images.append(
            {
                "id": m["id"],
                "title": m["title"],
                "assetType": m["asset_type"],
                "eventTag": m["event_tag"],
                "status": m["status"],
                "mimeType": m.get("mime_type"),
                "url": signed_url,
                "createdAt": (
                    created_at.isoformat() if hasattr(created_at, "isoformat") else created_at
                ),
            }
        )

    profile = map_row_to_profile(profile_row) if profile_row else None
    if profile and startup_row:
        comp_at = startup_row.get("onboarding_completed_at")
        profile["status"] = startup_row.get("status") or "Active"
        profile["subscriptionPlan"] = startup_row.get("subscription_plan") or "Starter"
        profile["billingCycle"] = startup_row.get("billing_cycle") or "monthly"
        profile["onboardingCompleted"] = bool(startup_row.get("onboarding_completed"))
        profile["completedAt"] = (
            comp_at.isoformat() if hasattr(comp_at, "isoformat") else comp_at
        )

    notifications = []
    for n in notif_rows:
        ca = n.get("created_at")
        notifications.append(
            {
                "id": n["id"],
                "title": n["title"],
                "detail": n["detail"],
                "category": n["category"],
                "icon_kind": n["icon_kind"],
                "unread": bool(n["unread"]),
                "created_at": ca.isoformat() if hasattr(ca, "isoformat") else ca,
            }
        )

    activities = []
    for a in activity_rows:
        ca = a.get("created_at")
        activities.append(
            {
                "id": a["id"],
                "action": a["action"],
                "targetType": a["target_type"],
                "targetId": a.get("target_id"),
                "metadata": a.get("metadata") or {},
                "createdAt": ca.isoformat() if hasattr(ca, "isoformat") else ca,
            }
        )

    workspaces = (
        list(ctx.workspaces)
        if ctx.workspaces
        else [
            {
                "startupId": ctx.startup_id,
                "name": startup_row.get("name") if startup_row else ctx.startup_id,
                "industry": startup_row.get("industry") if startup_row else "",
                "status": startup_row.get("status") if startup_row else "Active",
                "memberRole": ctx.member_role,
                "isCurrent": True,
            }
        ]
    )

    return {
        "startupId": ctx.startup_id,
        "memberRole": ctx.member_role,
        "socialPermissions": serialize_social_permissions(ctx),
        "workspaces": workspaces,
        "startup": {
            "id": startup_row["id"] if startup_row else ctx.startup_id,
            "name": startup_row.get("name") if startup_row else "",
            "industry": startup_row.get("industry") if startup_row else "",
            "status": startup_row.get("status") if startup_row else "Active",
            "subscriptionPlan": startup_row.get("subscription_plan") if startup_row else "Starter",
            "billingCycle": startup_row.get("billing_cycle") if startup_row else "monthly",
            "onboardingCompleted": bool(startup_row.get("onboarding_completed")) if startup_row else False,
        },
        "kpis": {
            "totalPosts": total_posts,
            "pendingPosts": pending_posts,
            "approvedPosts": approved_posts,
            "scheduledPosts": scheduled_posts,
            "publishedPosts": published_posts,
            "totalLikes": total_likes,
            "totalViews": total_views,
            "totalComments": total_comments,
            "engagementRate": engagement_rate,
            "connectedAccounts": sum(1 for a in social_accounts if a["connected"]),
            "aiGenerationsCount": int(ai_count_row["total_runs"]) if ai_count_row else 0,
            "eventsCount": len(event_rows),
        },
        "profile": profile,
        "posts": posts,
        "events": [serialize_event(e) for e in event_rows],
        "socialAccounts": social_accounts,
        "notifications": notifications,
        "latestImages": latest_images,
        "recentActivities": activities,
        "settings": {
            "timezone": (settings_row or {}).get("timezone") or "(UTC+05:30) India Standard Time",
            "notificationPrefs": (settings_row or {}).get("notification_prefs") or {},
            "automationPrefs": (settings_row or {}).get("automation_prefs") or {},
            "securityPrefs": (settings_row or {}).get("security_prefs") or {},
            "agentsState": (settings_row or {}).get("agents_state") or {},
        },
    }
