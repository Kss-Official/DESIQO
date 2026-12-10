import time
from typing import Any, Dict
from fastapi import APIRouter, Body, Depends, HTTPException, Query, Response, status
from app.api.deps import require_startup_context
from app.db.session import get_db_cursor
from app.services.tenancy_service import ServerAuthContext

router = APIRouter()


def _serialize_notification(row: Dict[str, Any]) -> Dict[str, Any]:
    created_at = row.get("created_at")
    return {
        "id": row["id"],
        "startup_id": row["startup_id"],
        "title": row["title"],
        "detail": row["detail"],
        "category": row["category"],
        "icon_kind": row["icon_kind"],
        "unread": bool(row["unread"]),
        "created_at": (
            created_at.isoformat() if hasattr(created_at, "isoformat") else created_at
        ),
    }


@router.get("")
def list_notifications(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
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
        rows = cur.fetchall()
    return {"notifications": [_serialize_notification(r) for r in rows]}


@router.post("")
def create_notification(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    raw_id = body.get("id")
    notif_id = (
        raw_id.strip()
        if isinstance(raw_id, str) and raw_id.strip()
        else f"notif-{int(time.time() * 1000)}"
    )
    startup_id = ctx.startup_id
    title = str(body.get("title") or "Workspace Notification").strip()
    detail = str(body.get("detail") or "").strip()
    category = str(body.get("category") or "System").strip()
    icon_kind = str(body.get("iconKind") or "ai-ready").strip()
    unread = body.get("unread") is not False

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT startup_id FROM public.desiqo_notifications WHERE id = %s LIMIT 1",
            (notif_id,),
        )
        existing = cur.fetchone()
        if existing and existing["startup_id"] != startup_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: notification belongs to another startup.",
            )

        cur.execute(
            """
            INSERT INTO public.desiqo_notifications (
              id, startup_id, title, detail, category, icon_kind, unread
            ) VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title,
              detail = EXCLUDED.detail,
              category = EXCLUDED.category,
              icon_kind = EXCLUDED.icon_kind,
              unread = EXCLUDED.unread
            RETURNING id, startup_id, title, detail, category, icon_kind, unread, created_at,
                      pg_current_xact_id()::text AS txid
            """,
            (notif_id, startup_id, title, detail, category, icon_kind, unread),
        )
        saved = cur.fetchone()

    txid = saved.get("txid") if saved else None
    return {
        "ok": True,
        "notification": _serialize_notification(saved) if saved else None,
        "txid": txid,
    }


@router.patch("")
def update_notifications(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    if body.get("markAllRead"):
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE public.desiqo_notifications
                SET unread = FALSE
                WHERE startup_id = %s AND unread = TRUE
                RETURNING id, pg_current_xact_id()::text AS txid
                """,
                (ctx.startup_id,),
            )
            rows = cur.fetchall()
        return {
            "ok": True,
            "updatedCount": len(rows),
            "txid": rows[0]["txid"] if rows else None,
        }

    notif_id = body.get("id")
    if not isinstance(notif_id, str) or not notif_id.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="id or markAllRead is required",
        )

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE public.desiqo_notifications
            SET unread = %s
            WHERE id = %s AND startup_id = %s
            RETURNING id, unread, pg_current_xact_id()::text AS txid
            """,
            (bool(body.get("unread")), notif_id.strip(), ctx.startup_id),
        )
        updated = cur.fetchone()

    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found for current startup.",
        )

    return {
        "ok": True,
        "updated": {"id": updated["id"], "unread": updated["unread"]},
        "txid": updated.get("txid"),
    }


@router.delete("")
def delete_notification(
    response: Response,
    id: str = Query(..., min_length=1),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            DELETE FROM public.desiqo_notifications
            WHERE id = %s AND startup_id = %s
            RETURNING id, pg_current_xact_id()::text AS txid
            """,
            (id, ctx.startup_id),
        )
        deleted = cur.fetchone()

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found for current startup.",
        )

    return {
        "ok": True,
        "deletedId": deleted["id"],
        "txid": deleted.get("txid"),
    }
