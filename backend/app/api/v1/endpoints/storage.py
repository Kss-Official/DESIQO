import time
from typing import Any, Dict, Optional
from fastapi import (
    APIRouter,
    Body,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from fastapi.responses import RedirectResponse
from app.api.deps import require_startup_context
from app.db.session import get_db_cursor
from app.services.storage_service import (
    delete_object,
    presign_get_url,
    sanitize_storage_key,
    upload_object,
)
from app.services.tenancy_service import ServerAuthContext, write_audit_log

router = APIRouter()


@router.get("/upload")
def list_media_assets(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT * FROM public.desiqo_media_assets
            WHERE startup_id = %s
            ORDER BY created_at DESC
            LIMIT 50
            """,
            (ctx.startup_id,),
        )
        rows = cur.fetchall()

    assets = []
    seen_singleton_keys: set[tuple[str, str, str]] = set()
    for row in rows:
        asset_type = str(row.get("asset_type") or "")
        meta_label = str(row.get("meta_label") or "")
        folder = str(row.get("folder") or "")
        title_norm = str(row.get("title") or "").strip().lower()
        is_singleton_doc = (
            folder == "Event Calendars"
            or meta_label in ("Event Calendar", "Brand Guidelines", "Brand Logo")
            or asset_type == "Brand Asset"
        )
        if is_singleton_doc:
            dedup_key = (asset_type.lower(), folder.lower(), title_norm)
            if dedup_key in seen_singleton_keys:
                continue
            seen_singleton_keys.add(dedup_key)

        signed_url = None
        if row.get("storage_key"):
            try:
                signed_url = presign_get_url(row["storage_key"], expires_in=3600)
            except Exception:
                signed_url = None
        created_at = row.get("created_at")
        assets.append(
            {
                "id": row["id"],
                "startupId": row["startup_id"],
                "title": row["title"],
                "assetType": row["asset_type"],
                "metaLabel": row["meta_label"],
                "eventTag": row["event_tag"],
                "status": row["status"],
                "storageKey": row.get("storage_key"),
                "mimeType": row.get("mime_type"),
                "sizeBytes": (
                    int(row["size_bytes"]) if row.get("size_bytes") is not None else None
                ),
                "folder": row.get("folder"),
                "url": signed_url,
                "createdAt": (
                    created_at.isoformat()
                    if hasattr(created_at, "isoformat")
                    else created_at
                ),
            }
        )

    return {"assets": assets}


@router.post("/upload")
async def upload_media_asset(
    response: Response,
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    assetType: str = Form("Campaign Creative"),
    eventTag: str = Form("Diwali"),
    folder: Optional[str] = Form(None),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    startup_id = ctx.startup_id
    asset_title = (title or file.filename or "Uploaded Asset").strip()
    payload = await file.read()
    content_type = file.content_type or "application/octet-stream"
    is_logo_or_image = content_type.lower().startswith("image/") or "logo" in asset_title.lower()
    meta_label = (
        ("Brand Logo" if is_logo_or_image else "Brand Guidelines")
        if assetType == "Brand Asset"
        else "Reusable Template"
        if assetType == "Template"
        else f"Event: {eventTag}"
    )
    key = sanitize_storage_key(file.filename or "asset.bin", startup_id)

    try:
        upload_object(key, payload, content_type)
        signed_url = presign_get_url(key, expires_in=3600)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Upload failed: {exc}",
        ) from exc

    asset_id = f"asset-{int(time.time() * 1000)}"
    with get_db_cursor(commit=True) as cur:
        if assetType == "Brand Asset":
            cur.execute(
                """
                DELETE FROM public.desiqo_media_assets
                WHERE startup_id = %s
                  AND asset_type = 'Brand Asset'
                  AND LOWER(title) = LOWER(%s)
                """,
                (startup_id, asset_title),
            )
        cur.execute(
            """
            INSERT INTO public.desiqo_media_assets (
              id, startup_id, title, asset_type, meta_label, event_tag, status,
              storage_key, mime_type, size_bytes, folder, created_by
            ) VALUES (%s, %s, %s, %s, %s, %s, 'Approved', %s, %s, %s, %s, %s::uuid)
            """,
            (
                asset_id,
                startup_id,
                asset_title,
                assetType,
                meta_label,
                eventTag,
                key,
                content_type,
                len(payload),
                folder,
                ctx.user.id,
            ),
        )

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=startup_id,
        action="media.uploaded",
        target_type="desiqo_media_asset",
        target_id=asset_id,
        metadata={"title": asset_title, "assetType": assetType, "storageKey": key},
    )

    return {
        "ok": True,
        "key": key,
        "url": signed_url,
        "asset": {
            "id": asset_id,
            "startupId": startup_id,
            "title": asset_title,
            "assetType": assetType,
            "metaLabel": meta_label,
            "eventTag": eventTag,
            "status": "Approved",
            "storageKey": key,
            "mimeType": content_type,
            "sizeBytes": len(payload),
            "folder": folder,
            "url": signed_url,
        },
    }


@router.get("/file")
def get_media_file(
    response: Response,
    key: str = Query(..., min_length=1),
    redirect: Optional[str] = Query(None),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            "SELECT id, startup_id, created_by FROM public.desiqo_media_assets WHERE storage_key = %s LIMIT 1",
            (key,),
        )
        row = cur.fetchone()

    prefix_allowed = key.startswith(f"{ctx.startup_id}/")
    if not ctx.is_platform_admin:
        if (row and row["startup_id"] != ctx.startup_id) or (
            not row and not prefix_allowed
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: media asset belongs to another startup.",
            )

    signed_url = presign_get_url(key, expires_in=3600)
    if redirect == "1":
        return RedirectResponse(url=signed_url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)

    return {"ok": True, "key": key, "url": signed_url}


@router.patch("/file")
def update_media_asset(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    asset_id = str(body.get("id") or "").strip()
    next_status = str(body.get("status") or "").strip()
    folder = body.get("folder")
    if not asset_id:
        raise HTTPException(status_code=400, detail="id is required")
    if next_status and next_status not in ("Approved", "Pending", "Archived"):
        raise HTTPException(status_code=400, detail="Invalid asset status")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT startup_id FROM public.desiqo_media_assets WHERE id = %s LIMIT 1",
            (asset_id,),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Media asset not found")
        if row["startup_id"] != ctx.startup_id and not ctx.is_platform_admin:
            raise HTTPException(status_code=403, detail="Forbidden: asset belongs to another startup")

        cur.execute(
            """
            UPDATE public.desiqo_media_assets
            SET
              status = COALESCE(NULLIF(%s, ''), status),
              folder = COALESCE(%s, folder)
            WHERE id = %s
            RETURNING id, startup_id, status, folder
            """,
            (next_status, folder, asset_id),
        )
        updated = cur.fetchone()

    return {"ok": True, "asset": dict(updated)}


@router.delete("/file")
def delete_media_file(
    response: Response,
    key: Optional[str] = Query(None),
    id: Optional[str] = Query(None),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    if not key and not id:
        raise HTTPException(status_code=400, detail="key or id query parameter is required")

    with get_db_cursor() as cur:
        if key:
            cur.execute(
                "SELECT id, startup_id, storage_key, created_by, title, folder, meta_label FROM public.desiqo_media_assets WHERE storage_key = %s LIMIT 1",
                (key,),
            )
        else:
            cur.execute(
                "SELECT id, startup_id, storage_key, created_by, title, folder, meta_label FROM public.desiqo_media_assets WHERE id = %s LIMIT 1",
                (id,),
            )
        row = cur.fetchone()

    effective_key = key or (row.get("storage_key") if row else None)
    if not row and not effective_key:
        raise HTTPException(status_code=404, detail="Media asset not found")

    prefix_allowed = bool(effective_key and effective_key.startswith(f"{ctx.startup_id}/"))
    if not ctx.is_platform_admin:
        if (row and row["startup_id"] != ctx.startup_id) or (
            not row and not prefix_allowed
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: media asset belongs to another startup.",
            )
        creator_id = str(row["created_by"]) if row and row.get("created_by") else None
        if ctx.member_role != "startup_owner" and creator_id != ctx.user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: only startup owner or creator can delete this asset.",
            )

    if effective_key:
        try:
            delete_object(effective_key)
        except Exception:
            pass
    target_startup = row["startup_id"] if row else ctx.startup_id
    with get_db_cursor(commit=True) as cur:
        if row:
            if row.get("folder") == "Event Calendars" or row.get("meta_label") == "Event Calendar":
                cur.execute(
                    """
                    DELETE FROM public.desiqo_media_assets
                    WHERE startup_id = %s
                      AND (folder = 'Event Calendars' OR meta_label = 'Event Calendar')
                      AND LOWER(title) = LOWER(%s)
                    """,
                    (target_startup, row["title"]),
                )
            else:
                cur.execute(
                    "DELETE FROM public.desiqo_media_assets WHERE id = %s AND startup_id = %s",
                    (row["id"], target_startup),
                )
        elif effective_key:
            cur.execute(
                "DELETE FROM public.desiqo_media_assets WHERE storage_key = %s AND startup_id = %s",
                (effective_key, target_startup),
            )

    return {"ok": True, "deletedKey": effective_key, "deletedId": row["id"] if row else None}
