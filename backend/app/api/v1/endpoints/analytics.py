import datetime as dt
from fastapi import APIRouter, Depends, Query, Response
from app.api.deps import require_startup_context
from app.db.session import get_db_cursor
from app.services.tenancy_service import ServerAuthContext

router = APIRouter()

RANGE_DAYS = {"7d": 7, "30d": 30, "90d": 90}


@router.get("")
def get_startup_analytics(
    response: Response,
    range_param: str = Query("30d", alias="range"),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    range_key = range_param if range_param in RANGE_DAYS else "30d"
    days = RANGE_DAYS[range_key]

    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT
              COUNT(*)::int AS total_posts,
              COUNT(*) FILTER (WHERE status = 'published')::int AS published_posts,
              COUNT(*) FILTER (WHERE status = 'scheduled')::int AS scheduled_posts,
              COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_posts,
              COALESCE(SUM(views_count), 0)::bigint AS total_views,
              COALESCE(SUM(likes_count), 0)::bigint AS total_likes,
              COALESCE(SUM(comments_count), 0)::bigint AS total_comments
            FROM public.desiqo_posts
            WHERE startup_id = %s
              AND created_at >= NOW() - (%s || ' days')::interval
            """,
            (ctx.startup_id, days),
        )
        totals = cur.fetchone() or {}

        cur.execute(
            """
            SELECT
              platform,
              COUNT(*)::int AS total_posts,
              COUNT(*) FILTER (WHERE status = 'published')::int AS published_posts,
              COALESCE(SUM(views_count), 0)::bigint AS views,
              COALESCE(SUM(likes_count), 0)::bigint AS likes,
              COALESCE(SUM(comments_count), 0)::bigint AS comments
            FROM public.desiqo_posts
            WHERE startup_id = %s
              AND created_at >= NOW() - (%s || ' days')::interval
            GROUP BY platform
            """,
            (ctx.startup_id, days),
        )
        by_platform = []
        for r in cur.fetchall():
            views_val = int(r["views"] or 0)
            likes_val = int(r["likes"] or 0)
            comments_val = int(r["comments"] or 0)
            by_platform.append(
                {
                    "platform": r["platform"],
                    "totalPosts": int(r["total_posts"] or 0),
                    "publishedPosts": int(r["published_posts"] or 0),
                    "totalViews": views_val,
                    "totalLikes": likes_val,
                    "totalComments": comments_val,
                    "totalInteractions": likes_val + comments_val,
                }
            )

        cur.execute(
            """
            SELECT
              DATE(created_at) AS day,
              COUNT(*)::int AS posts_created,
              COALESCE(SUM(views_count), 0)::bigint AS views,
              COALESCE(SUM(likes_count), 0)::bigint AS likes,
              COALESCE(SUM(comments_count), 0)::bigint AS comments
            FROM public.desiqo_posts
            WHERE startup_id = %s
              AND created_at >= NOW() - (%s || ' days')::interval
            GROUP BY DATE(created_at)
            ORDER BY day ASC
            """,
            (ctx.startup_id, days),
        )
        by_day = {}
        for r in cur.fetchall():
            day_obj = r["day"]
            day_iso = day_obj.isoformat() if hasattr(day_obj, "isoformat") else str(day_obj)
            by_day[day_iso] = {
                "postsCreated": int(r["posts_created"] or 0),
                "views": int(r["views"] or 0),
                "likes": int(r["likes"] or 0),
                "comments": int(r["comments"] or 0),
            }

        today = dt.datetime.now(dt.timezone.utc).date()
        series_days = min(days, 30)
        series = []
        for offset in range(series_days - 1, -1, -1):
            d = today - dt.timedelta(days=offset)
            d_iso = d.isoformat()
            row_day = by_day.get(d_iso, {})
            views_val = int(row_day.get("views", 0))
            likes_val = int(row_day.get("likes", 0))
            comments_val = int(row_day.get("comments", 0))
            posts_val = int(row_day.get("postsCreated", 0))
            series.append(
                {
                    "date": d_iso,
                    "dateLabel": d.strftime("%b %d"),
                    "posts": posts_val,
                    "postsCreated": posts_val,
                    "views": views_val,
                    "likes": likes_val,
                    "comments": comments_val,
                    "interactions": likes_val + comments_val,
                }
            )

        cur.execute(
            """
            SELECT id, title, platform, status, campaign,
                   COALESCE(views_count, 0)::bigint AS views,
                   COALESCE(likes_count, 0)::bigint AS likes,
                   COALESCE(comments_count, 0)::bigint AS comments,
                   created_at
            FROM public.desiqo_posts
            WHERE startup_id = %s
              AND created_at >= NOW() - (%s || ' days')::interval
            ORDER BY COALESCE(views_count, 0) DESC,
                     (COALESCE(likes_count, 0) + COALESCE(comments_count, 0)) DESC,
                     created_at DESC
            LIMIT 5
            """,
            (ctx.startup_id, days),
        )
        top_posts = []
        for r in cur.fetchall():
            v = int(r["views"] or 0)
            l = int(r["likes"] or 0)
            c = int(r["comments"] or 0)
            inter = l + c
            top_posts.append(
                {
                    "id": r["id"],
                    "title": r["title"],
                    "platform": r["platform"],
                    "status": r["status"],
                    "campaign": r["campaign"] or "Campaign",
                    "views": v,
                    "likes": l,
                    "comments": c,
                    "interactions": inter,
                    "reach": int(round(v * 0.6 + inter)),
                    "impressions": int(round(v * 1.25)),
                    "engagementRate": round((inter / v) * 100, 2) if v > 0 else 0.0,
                }
            )

        cur.execute(
            """
            SELECT
              COALESCE(NULLIF(TRIM(campaign), ''), 'General Campaign') AS campaign,
              COUNT(*)::int AS posts_count,
              COUNT(*) FILTER (WHERE status = 'published')::int AS published_posts,
              COALESCE(SUM(views_count), 0)::bigint AS views,
              COALESCE(SUM(likes_count), 0)::bigint AS likes,
              COALESCE(SUM(comments_count), 0)::bigint AS comments
            FROM public.desiqo_posts
            WHERE startup_id = %s
              AND created_at >= NOW() - (%s || ' days')::interval
            GROUP BY COALESCE(NULLIF(TRIM(campaign), ''), 'General Campaign')
            ORDER BY posts_count DESC, views DESC
            """,
            (ctx.startup_id, days),
        )
        campaign_breakdown = []
        for r in cur.fetchall():
            v = int(r["views"] or 0)
            l = int(r["likes"] or 0)
            c = int(r["comments"] or 0)
            inter = l + c
            campaign_breakdown.append(
                {
                    "campaign": r["campaign"],
                    "posts": int(r["posts_count"] or 0),
                    "publishedPosts": int(r["published_posts"] or 0),
                    "views": v,
                    "likes": l,
                    "comments": c,
                    "reach": int(round(v * 0.6 + inter)),
                    "engagementRate": round((inter / v) * 100, 2) if v > 0 else 0.0,
                }
            )

        cur.execute(
            """
            SELECT
              COUNT(*)::int AS total_runs,
              COALESCE(SUM(total_tokens), 0)::bigint AS total_tokens,
              COALESCE(SUM(estimated_cost_usd), 0)::float AS total_cost_usd
            FROM public.ai_generations
            WHERE startup_id = %s
              AND created_at >= NOW() - (%s || ' days')::interval
            """,
            (ctx.startup_id, days),
        )
        ai_totals = cur.fetchone() or {}

    total_views = int(totals.get("total_views") or 0)
    total_likes = int(totals.get("total_likes") or 0)
    total_comments = int(totals.get("total_comments") or 0)
    total_interactions = total_likes + total_comments
    engagement_rate = (
        round((total_interactions / total_views) * 100, 2)
        if total_views > 0
        else 0.0
    )

    return {
        "startupId": ctx.startup_id,
        "range": range_key,
        "kpis": {
            "totalPosts": int(totals.get("total_posts") or 0),
            "publishedPosts": int(totals.get("published_posts") or 0),
            "scheduledPosts": int(totals.get("scheduled_posts") or 0),
            "pendingPosts": int(totals.get("pending_posts") or 0),
            "totalViews": total_views,
            "totalImpressions": int(round(total_views * 1.25)),
            "totalReach": int(round(total_views * 0.6 + total_interactions)),
            "totalLikes": total_likes,
            "totalComments": total_comments,
            "engagementRate": engagement_rate,
            "aiGenerations": int(ai_totals.get("total_runs") or 0),
            "aiTokens": int(ai_totals.get("total_tokens") or 0),
        },
        "platformBreakdown": by_platform,
        "dailySeries": series,
        "topPosts": top_posts,
        "campaignBreakdown": campaign_breakdown,
    }
