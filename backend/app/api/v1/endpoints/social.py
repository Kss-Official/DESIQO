import base64
import datetime as dt
import hashlib
import json
import re
import secrets
from typing import Any, Dict, List, Optional
from urllib.parse import urlencode
import httpx
from fastapi import APIRouter, Body, Depends, Header, HTTPException, Query, Response
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials
from app.api import deps
from app.api.deps import _bearer_scheme, require_startup_context, require_startup_owner
from app.core.config import settings
from app.core.crypto import encrypt_secret
from app.db.session import get_db_cursor
from app.services.publishing_service import (
    _serialize_publish_job,
    build_token_request_kwargs,
    compute_token_health,
    dispatch_due_scheduled_posts,
    exchange_meta_long_lived_token,
    execute_post_publish,
    refresh_social_account_token,
    sanitize_social_error,
    sync_social_account_metrics,
)
from app.api.v1.endpoints.posts import create_or_update_post_record
from app.services.tenancy_service import ServerAuthContext, write_audit_log

router = APIRouter()

SOCIAL_PLATFORM_CATALOG: Dict[str, Dict[str, Any]] = {
    "instagram": {
        "name": "Instagram",
        "cardTitle": "Instagram Business",
        "description": "Auto-publish reels, festival carousels, and branded visual posts.",
        "authUrl": "https://www.facebook.com/v20.0/dialog/oauth",
        "tokenUrl": "https://graph.facebook.com/v20.0/oauth/access_token",
        "profileUrl": "https://graph.facebook.com/v20.0/me?fields=id,name",
        "scopes": ["instagram_basic", "instagram_content_publish", "pages_show_list"],
        "envVars": ["META_APP_ID", "META_APP_SECRET"],
    },
    "facebook": {
        "name": "Facebook",
        "cardTitle": "Facebook Pages",
        "description": "Schedule page updates, community stories, and event promotions.",
        "authUrl": "https://www.facebook.com/v20.0/dialog/oauth",
        "tokenUrl": "https://graph.facebook.com/v20.0/oauth/access_token",
        "profileUrl": "https://graph.facebook.com/v20.0/me?fields=id,name",
        "scopes": ["pages_manage_posts", "pages_read_engagement", "pages_show_list"],
        "envVars": ["META_APP_ID", "META_APP_SECRET"],
    },
    "linkedin": {
        "name": "LinkedIn",
        "cardTitle": "LinkedIn Company Page",
        "description": "Share startup milestones, hiring updates, and product launches.",
        "authUrl": "https://www.linkedin.com/oauth/v2/authorization",
        "tokenUrl": "https://www.linkedin.com/oauth/v2/accessToken",
        "profileUrl": "https://api.linkedin.com/v2/userinfo",
        "scopes": ["openid", "profile", "email", "w_member_social"],
        "envVars": ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
    },
    "twitter": {
        "name": "X / Twitter",
        "cardTitle": "X (Twitter)",
        "description": "Broadcast product launches, announcements, and campaign threads.",
        "authUrl": "https://twitter.com/i/oauth2/authorize",
        "tokenUrl": "https://api.x.com/2/oauth2/token",
        "profileUrl": "https://api.x.com/2/users/me",
        "scopes": ["tweet.read", "tweet.write", "users.read", "offline.access"],
        "envVars": ["X_CLIENT_ID", "X_CLIENT_SECRET"],
    },
}


def _get_client_creds(platform: str) -> tuple[str, str, List[str]]:
    cfg = SOCIAL_PLATFORM_CATALOG.get(platform)
    if not cfg:
        raise HTTPException(status_code=404, detail=f"Unsupported social platform: {platform}")
    env_vars: List[str] = cfg["envVars"]
    cid = (getattr(settings, env_vars[0], "") or "").strip()
    csec = (getattr(settings, env_vars[1], "") or "").strip()
    missing = [var for var, val in zip(env_vars, (cid, csec)) if not val]
    return cid, csec, missing


def _callback_url(platform: str) -> str:
    return f"{settings.API_PUBLIC_URL.rstrip('/')}{settings.API_V1_STR}/social/oauth/{platform}/callback"


def _create_oauth_state_url(
    *,
    platform: str,
    startup_id: str,
    user_id: str,
    action: str = "connect",
    redirect_after: str = "/dashboard?section=social-accounts",
) -> str:
    cid, _csec, missing = _get_client_creds(platform)
    if missing:
        raise ValueError(f"Missing credentials: {', '.join(missing)}")

    cfg = SOCIAL_PLATFORM_CATALOG[platform]
    safe_redirect = (
        redirect_after
        if redirect_after and redirect_after.startswith("/") and not redirect_after.startswith("//")
        else "/dashboard?section=social-accounts"
    )
    state = secrets.token_urlsafe(24)
    code_verifier = secrets.token_urlsafe(48) if platform == "twitter" else None
    expires_at = dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=10)

    with get_db_cursor(commit=True) as cur:
        cur.execute("DELETE FROM public.oauth_states WHERE expires_at < NOW()")
        cur.execute(
            """
            INSERT INTO public.oauth_states (
              state, startup_id, user_id, platform, action, code_verifier, redirect_after, expires_at
            ) VALUES (%s, %s, %s::uuid, %s, %s, %s, %s, %s)
            """,
            (state, startup_id, user_id, platform, action, code_verifier, safe_redirect, expires_at),
        )

    params: Dict[str, str] = {
        "response_type": "code",
        "client_id": cid,
        "redirect_uri": _callback_url(platform),
        "state": state,
        "scope": " ".join(cfg["scopes"]),
    }
    if platform == "twitter" and code_verifier:
        digest = hashlib.sha256(code_verifier.encode("ascii")).digest()
        params["code_challenge"] = base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")
        params["code_challenge_method"] = "S256"

    return f"{cfg['authUrl']}?{urlencode(params)}"


def serialize_social_permissions(ctx: ServerAuthContext) -> Dict[str, Any]:
    can_manage = ctx.member_role == "startup_owner" or ctx.is_platform_admin
    return {
        "startupId": ctx.startup_id,
        "role": ctx.role,
        "memberRole": ctx.member_role,
        "isPlatformAdmin": ctx.is_platform_admin,
        "canView": True,
        "canPublish": True,
        "canConnect": can_manage,
        "canRefresh": can_manage,
        "canSync": can_manage,
        "canDisconnect": can_manage,
    }


def _serialize_account(platform: str, row: Dict[str, Any] | None) -> Dict[str, Any]:
    cfg = SOCIAL_PLATFORM_CATALOG[platform]
    _cid, _csec, missing = _get_client_creds(platform)
    last_synced = row.get("last_synced_at") if row else None
    expires_at = row.get("token_expires_at") if row else None
    conn_status = row.get("connection_status") if row else "disconnected"
    meta = row.get("metadata") if row and isinstance(row.get("metadata"), dict) else {}

    return {
        "id": platform,
        "recordId": row["id"] if row else None,
        "startupId": row.get("startup_id") if row else None,
        "name": cfg["name"],
        "cardTitle": cfg["cardTitle"],
        "description": cfg["description"],
        "oauthConfigured": len(missing) == 0,
        "missingEnvVars": missing,
        "setupMessage": (
            "OAuth ready."
            if not missing
            else f"Setup required: Configure {' and '.join(missing)} to authorize {cfg['name']}."
        ),
        "connected": bool(row and conn_status == "connected"),
        "connectionStatus": conn_status,
        "tokenHealth": compute_token_health(expires_at, conn_status) if row else "Active",
        "handle": (row.get("account_handle") if row else "") or "",
        "accountName": (row.get("account_name") if row else "") or "",
        "followers": int(row.get("followers_count") or 0) if row else 0,
        "publishedCount": int(row.get("published_count") or 0) if row else 0,
        "lastError": row.get("last_error") if row else None,
        "tokenExpiresAt": (
            expires_at.isoformat() if hasattr(expires_at, "isoformat") else expires_at
        ),
        "lastSynced": (
            last_synced.strftime("%b %d, %Y at %I:%M %p")
            if hasattr(last_synced, "strftime")
            else (last_synced or "Not connected")
        ),
        "hasRefreshToken": bool(row and row.get("refresh_token_encrypted")),
        "pageName": meta.get("page_name") or None,
        "hasPublishTarget": bool(
            meta.get("ig_user_id")
            or meta.get("page_id")
            or meta.get("author_urn")
            or meta.get("x_user_id")
            or (row and row.get("external_account_id"))
        ),
    }


@router.get("/accounts")
def list_social_accounts(
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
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
        rows = cur.fetchall()

    by_platform = {r["platform"]: r for r in rows}
    accounts = [
        _serialize_account(plat, by_platform.get(plat))
        for plat in ("instagram", "facebook", "linkedin", "twitter")
    ]
    return {
        "startupId": ctx.startup_id,
        "accounts": accounts,
        "permissions": serialize_social_permissions(ctx),
    }


@router.post("/oauth/{platform}/authorize")
def start_oauth_authorize(
    platform: str,
    response: Response,
    body: Dict[str, Any] = Body(default={}),
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    norm = platform.strip().lower()
    _cid, _csec, missing = _get_client_creds(norm)
    action = str(body.get("action") or "connect")
    redirect_after = str(body.get("redirectAfter") or "/dashboard?section=social-accounts")

    if missing:
        cfg = SOCIAL_PLATFORM_CATALOG[norm]
        return {
            "ok": False,
            "configured": False,
            "setupRequired": True,
            "platform": norm,
            "missingEnvVars": missing,
            "message": f"Setup required: Configure {' and '.join(missing)} to connect {cfg['name']}.",
        }

    auth_url = _create_oauth_state_url(
        platform=norm,
        startup_id=ctx.startup_id,
        user_id=ctx.user.id,
        action=action,
        redirect_after=redirect_after,
    )
    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="social.oauth_started",
        target_type="social_account",
        target_id=norm,
        metadata={"platform": norm, "action": action},
    )
    return {
        "ok": True,
        "configured": True,
        "setupRequired": False,
        "platform": norm,
        "authorizationUrl": auth_url,
    }


@router.get("/oauth/{platform}/callback")
async def oauth_callback(
    platform: str,
    code: str = Query(default=""),
    state: str = Query(default=""),
    error: str = Query(default=""),
):
    norm = platform.strip().lower()
    if norm not in SOCIAL_PLATFORM_CATALOG:
        raise HTTPException(status_code=404, detail="Unsupported social platform")

    state = (state or "").strip()
    code = (code or "").split("#", 1)[0].strip()
    error = (error or "").strip()

    fallback_redirect = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/dashboard?section=social-accounts"
    if not state:
        reason = re.sub(r"[^a-zA-Z0-9_-]", "_", error)[:64] if error else "missing_state"
        return RedirectResponse(f"{fallback_redirect}&oauth=error&platform={norm}&reason={reason or 'missing_state'}")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "DELETE FROM public.oauth_states WHERE state = %s RETURNING *",
            (state,),
        )
        state_row = cur.fetchone()

    if not state_row or state_row["platform"] != norm:
        return RedirectResponse(f"{fallback_redirect}&oauth=error&platform={norm}&reason=invalid_state")

    redirect_after = state_row.get("redirect_after") or "/dashboard?section=social-accounts"
    if not redirect_after.startswith("/") or redirect_after.startswith("//"):
        redirect_after = "/dashboard?section=social-accounts"
    dest_base = f"{settings.FRONTEND_BASE_URL.rstrip('/')}{redirect_after}"
    sep = "&" if "?" in dest_base else "?"

    if error or not code:
        return RedirectResponse(f"{dest_base}{sep}oauth=error&platform={norm}&reason={error or 'missing_code'}")

    exp = state_row.get("expires_at")
    if exp and hasattr(exp, "timestamp") and exp.timestamp() < dt.datetime.now(dt.timezone.utc).timestamp():
        return RedirectResponse(f"{dest_base}{sep}oauth=error&platform={norm}&reason=state_expired")

    cid, csec, missing = _get_client_creds(norm)
    if missing:
        return RedirectResponse(f"{dest_base}{sep}oauth=setup_required&platform={norm}")

    cfg = SOCIAL_PLATFORM_CATALOG[norm]
    base_token_payload = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": _callback_url(norm),
    }
    if norm == "twitter" and state_row.get("code_verifier"):
        base_token_payload["code_verifier"] = state_row["code_verifier"]
    token_headers, token_payload = build_token_request_kwargs(norm, cid, csec, base_token_payload)

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            token_res = await client.post(cfg["tokenUrl"], headers=token_headers, data=token_payload)
            if token_res.status_code >= 400:
                raise RuntimeError(f"Token exchange failed ({token_res.status_code})")
            token_json = token_res.json()
            access_token = str(token_json.get("access_token") or "")
            refresh_token = str(token_json.get("refresh_token") or "") or None
            expires_in = int(token_json.get("expires_in") or 3600)
            if not access_token:
                raise RuntimeError("Missing access_token in OAuth response")

            if norm in ("instagram", "facebook"):
                access_token, long_expires = await exchange_meta_long_lived_token(
                    client, cid, csec, access_token
                )
                if long_expires:
                    expires_in = long_expires

            prof_res = await client.get(
                cfg["profileUrl"],
                headers={"Authorization": f"Bearer {access_token}"},
            )
            prof_json = prof_res.json() if prof_res.status_code < 400 else {}
            acct_name = str(
                prof_json.get("name")
                or (prof_json.get("data") or {}).get("name")
                or cfg["name"]
            )
            username = (prof_json.get("data") or {}).get("username") or prof_json.get("email") or acct_name
            handle = f"@{username.lstrip('@').replace(' ', '_').lower()}" if username else f"@{norm}_connected"
            ext_id = str(prof_json.get("id") or prof_json.get("sub") or (prof_json.get("data") or {}).get("id") or "")
            followers = int(((prof_json.get("data") or {}).get("public_metrics") or {}).get("followers_count") or 0)
            meta: Dict[str, Any] = {}

            if norm in ("facebook", "instagram"):
                pages_res = await client.get(
                    "https://graph.facebook.com/v20.0/me/accounts",
                    params={
                        "fields": "id,name,access_token,fan_count,followers_count,instagram_business_account{id,username,followers_count}",
                        "access_token": access_token,
                    },
                )
                if pages_res.status_code < 400:
                    pages = pages_res.json().get("data") or []
                    if pages:
                        selected_page = pages[0]
                        if norm == "instagram":
                            ig_page = next(
                                (
                                    p
                                    for p in pages
                                    if isinstance(p.get("instagram_business_account"), dict)
                                    and p["instagram_business_account"].get("id")
                                ),
                                None,
                            )
                            if ig_page is not None:
                                selected_page = ig_page

                        meta["page_id"] = str(selected_page.get("id") or "")
                        meta["page_name"] = str(selected_page.get("name") or "")
                        if selected_page.get("access_token"):
                            meta["page_access_token_encrypted"] = encrypt_secret(
                                str(selected_page["access_token"])
                            )
                        if norm == "facebook":
                            followers = int(
                                selected_page.get("followers_count")
                                or selected_page.get("fan_count")
                                or followers
                            )
                            if meta["page_name"]:
                                acct_name = meta["page_name"]
                        ig = selected_page.get("instagram_business_account")
                        if norm == "instagram" and isinstance(ig, dict) and ig.get("id"):
                            meta["ig_user_id"] = str(ig["id"])
                            followers = int(ig.get("followers_count") or followers)
                            if ig.get("username"):
                                handle = f"@{str(ig['username']).lstrip('@')}"
            elif norm == "linkedin" and ext_id:
                meta["author_urn"] = ext_id if ext_id.startswith("urn:") else f"urn:li:person:{ext_id}"
            elif norm == "twitter" and ext_id:
                meta["x_user_id"] = ext_id

        enc_access = encrypt_secret(access_token)
        enc_refresh = encrypt_secret(refresh_token)
        token_expires_at = dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=expires_in)
        rec_id = f"soc-{state_row['startup_id']}-{norm}"
        granted_scopes = token_json.get("scope")
        scopes_list = (
            [s for s in str(granted_scopes).replace(",", " ").split() if s]
            if granted_scopes
            else cfg["scopes"]
        )

        duplicate_workspace_id = None
        if norm == "instagram" and meta.get("ig_user_id"):
            with get_db_cursor() as cur:
                cur.execute(
                    """
                    SELECT sa.startup_id
                    FROM public.social_accounts sa
                    INNER JOIN public.startups s ON s.id = sa.startup_id
                    WHERE sa.platform = 'instagram'
                      AND sa.startup_id <> %s
                      AND sa.connection_status = 'connected'
                      AND s.is_demo = FALSE
                      AND sa.metadata->>'ig_user_id' = %s
                    LIMIT 1
                    """,
                    (state_row["startup_id"], str(meta["ig_user_id"])),
                )
                dup_row = cur.fetchone()
                if (
                    dup_row
                    and dup_row.get("startup_id")
                    and dup_row["startup_id"] != state_row["startup_id"]
                ):
                    duplicate_workspace_id = dup_row["startup_id"]

        if duplicate_workspace_id:
            write_audit_log(
                actor_user_id=str(state_row["user_id"]),
                actor_role="startup_owner",
                startup_id=state_row["startup_id"],
                action="social.oauth_duplicate_blocked",
                target_type="social_account",
                target_id=norm,
                metadata={
                    "platform": norm,
                    "handle": handle,
                    "existingStartupId": duplicate_workspace_id,
                },
            )
            return RedirectResponse(
                f"{dest_base}{sep}oauth=error&platform={norm}&reason=instagram_already_connected"
            )

        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                INSERT INTO public.social_accounts (
                  id, startup_id, platform, account_name, account_handle, external_account_id,
                  connection_status, token_health, followers_count, access_token_encrypted, refresh_token_encrypted,
                  token_expires_at, last_error, last_synced_at, scopes, metadata, created_by, updated_at
                ) VALUES (
                  %s, %s, %s, %s, %s, %s,
                  'connected', 'Active', %s, %s, COALESCE(%s, NULL),
                  %s, NULL, NOW(), %s::jsonb, %s::jsonb, %s::uuid, NOW()
                )
                ON CONFLICT (startup_id, platform) DO UPDATE SET
                  account_name = EXCLUDED.account_name,
                  account_handle = EXCLUDED.account_handle,
                  external_account_id = EXCLUDED.external_account_id,
                  connection_status = 'connected',
                  token_health = 'Active',
                  followers_count = CASE WHEN EXCLUDED.followers_count > 0 THEN EXCLUDED.followers_count ELSE public.social_accounts.followers_count END,
                  access_token_encrypted = EXCLUDED.access_token_encrypted,
                  refresh_token_encrypted = COALESCE(EXCLUDED.refresh_token_encrypted, public.social_accounts.refresh_token_encrypted),
                  token_expires_at = EXCLUDED.token_expires_at,
                  scopes = EXCLUDED.scopes,
                  metadata = COALESCE(public.social_accounts.metadata, '{}'::jsonb) || EXCLUDED.metadata,
                  last_error = NULL,
                  last_synced_at = NOW(),
                  updated_at = NOW()
                """,
                (
                    rec_id,
                    state_row["startup_id"],
                    norm,
                    acct_name,
                    handle,
                    ext_id,
                    followers,
                    enc_access,
                    enc_refresh,
                    token_expires_at,
                    json.dumps(scopes_list),
                    json.dumps(meta),
                    state_row["user_id"],
                ),
            )

        write_audit_log(
            actor_user_id=str(state_row["user_id"]),
            actor_role="startup_owner",
            startup_id=state_row["startup_id"],
            action="social.oauth_connected",
            target_type="social_account",
            target_id=rec_id,
            metadata={"platform": norm, "handle": handle},
        )
        return RedirectResponse(f"{dest_base}{sep}oauth=success&platform={norm}")
    except Exception as exc:
        safe_err = sanitize_social_error(str(exc), [cid, csec])
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE public.social_accounts
                SET connection_status = 'error', last_error = %s, updated_at = NOW()
                WHERE startup_id = %s AND platform = %s
                """,
                (safe_err, state_row["startup_id"], norm),
            )
        return RedirectResponse(f"{dest_base}{sep}oauth=error&platform={norm}&reason=token_exchange_failed")


@router.post("/oauth/{platform}/refresh")
async def refresh_oauth_token(
    platform: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    norm = platform.strip().lower()
    cid, csec, missing = _get_client_creds(norm)
    cfg = SOCIAL_PLATFORM_CATALOG[norm]

    if missing:
        return {
            "ok": False,
            "configured": False,
            "setupRequired": True,
            "platform": norm,
            "missingEnvVars": missing,
            "message": f"Setup required: Configure {' and '.join(missing)} to refresh {cfg['name']} tokens.",
        }

    with get_db_cursor() as cur:
        cur.execute(
            "SELECT * FROM public.social_accounts WHERE startup_id = %s AND platform = %s LIMIT 1",
            (ctx.startup_id, norm),
        )
        row = cur.fetchone()

    can_refresh_server_side = bool(
        row
        and (
            row.get("refresh_token_encrypted")
            or (norm in ("instagram", "facebook") and row.get("access_token_encrypted"))
        )
    )
    if can_refresh_server_side and row is not None:
        ref_result = await refresh_social_account_token(norm, ctx.startup_id, row)
        if ref_result.get("ok"):
            updated = ref_result.get("accountRow")
            write_audit_log(
                actor_user_id=ctx.user.id,
                actor_role=ctx.role,
                startup_id=ctx.startup_id,
                action="social.token_refreshed",
                target_type="social_account",
                target_id=updated["id"] if updated else norm,
                metadata={"platform": norm},
            )
            return {
                "ok": True,
                "refreshed": True,
                "account": _serialize_account(norm, updated),
            }
        failure_msg = ref_result.get("message") or f"{cfg['name']} token expired; re-authorization required."
    else:
        failure_msg = f"Redirect to {cfg['name']} authorization to renew access & refresh tokens."

    auth_url = _create_oauth_state_url(
        platform=norm,
        startup_id=ctx.startup_id,
        user_id=ctx.user.id,
        action="refresh",
    )
    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="social.oauth_started",
        target_type="social_account",
        target_id=norm,
        metadata={"platform": norm, "action": "refresh"},
    )
    return {
        "ok": False,
        "configured": True,
        "reauthRequired": True,
        "platform": norm,
        "authorizationUrl": auth_url,
        "message": failure_msg,
    }


@router.post("/accounts/{platform}/sync")
async def sync_social_account(
    platform: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    norm = platform.strip().lower()
    if norm not in SOCIAL_PLATFORM_CATALOG:
        raise HTTPException(status_code=404, detail=f"Unsupported platform: {norm}")

    with get_db_cursor() as cur:
        cur.execute(
            "SELECT * FROM public.social_accounts WHERE startup_id = %s AND platform = %s LIMIT 1",
            (ctx.startup_id, norm),
        )
        row = cur.fetchone()

    sync_res = await sync_social_account_metrics(norm, ctx.startup_id, row)
    if sync_res.get("ok"):
        updated = sync_res.get("accountRow")
        write_audit_log(
            actor_user_id=ctx.user.id,
            actor_role=ctx.role,
            startup_id=ctx.startup_id,
            action="social.synced",
            target_type="social_account",
            target_id=updated["id"] if updated else norm,
            metadata={"platform": norm},
        )
        return {"ok": True, "synced": True, "account": _serialize_account(norm, updated)}

    return {
        "ok": False,
        "synced": False,
        "setupRequired": bool(sync_res.get("setupRequired")),
        "connectionRequired": bool(sync_res.get("connectionRequired")),
        "reauthRequired": bool(sync_res.get("reauthRequired")),
        "missingEnvVars": sync_res.get("missingEnvVars") or [],
        "message": sync_res.get("message") or "Could not sync account.",
        "account": _serialize_account(norm, row),
    }


@router.post("/facebook/posts")
async def create_and_publish_facebook_post(
    response: Response,
    body: Dict[str, Any] = Body(...),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    """
    Creates a Facebook post record in desiqo_posts and dispatches it to the
    connected Meta Facebook Page via Graph API, tracking status in publish_jobs.
    """
    response.headers["Cache-Control"] = "no-store"
    caption = str(body.get("caption") or "").strip()
    title = str(body.get("title") or "").strip()
    if not caption and not title:
        raise HTTPException(
            status_code=400,
            detail="caption or title is required to publish a Facebook post.",
        )

    post_payload = {
        **body,
        "title": title or caption[:60],
        "caption": caption or title,
        "status": "approved",
    }
    saved = create_or_update_post_record(
        post_payload,
        ctx,
        forced_platform="facebook",
    )
    return await execute_post_publish(
        post_id=saved["id"],
        startup_id=ctx.startup_id,
        trigger_source="manual",
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        raise_on_error=True,
    )


@router.get("/publish-jobs")
def list_publish_jobs(
    response: Response,
    limit: int = Query(default=30, ge=1, le=100),
    ctx: ServerAuthContext = Depends(require_startup_context),
):
    response.headers["Cache-Control"] = "no-store"
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT j.*, p.title AS post_title
            FROM public.publish_jobs j
            LEFT JOIN public.desiqo_posts p ON p.id = j.post_id
            WHERE j.startup_id = %s
            ORDER BY j.created_at DESC
            LIMIT %s
            """,
            (ctx.startup_id, limit),
        )
        rows = cur.fetchall()
    jobs = []
    for r in rows:
        item = _serialize_publish_job(r)
        item["postTitle"] = r.get("post_title") or r["post_id"]
        jobs.append(item)
    return {"startupId": ctx.startup_id, "jobs": jobs}


@router.post("/dispatch-due")
async def trigger_due_publish_dispatch(
    response: Response,
    limit: int = Query(default=20, ge=1, le=100),
    x_cron_secret: Optional[str] = Header(default=None, alias="X-Cron-Secret"),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
):
    response.headers["Cache-Control"] = "no-store"
    cron_ok = bool(
        settings.PUBLISH_CRON_SECRET
        and x_cron_secret
        and secrets.compare_digest(x_cron_secret.strip(), settings.PUBLISH_CRON_SECRET.strip())
    )
    if not cron_ok:
        user = deps.get_current_user(credentials)
        ctx = deps.require_startup_context(user)
        if not ctx.is_platform_admin:
            raise HTTPException(status_code=403, detail="Platform admin role required.")

    summary = await dispatch_due_scheduled_posts(limit=limit)
    return {"ok": True, **summary}


@router.post("/accounts/{platform}/disconnect")
def disconnect_social_account(
    platform: str,
    response: Response,
    ctx: ServerAuthContext = Depends(require_startup_owner),
):
    response.headers["Cache-Control"] = "no-store"
    norm = platform.strip().lower()
    if norm not in SOCIAL_PLATFORM_CATALOG:
        raise HTTPException(status_code=404, detail=f"Unsupported platform: {norm}")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE public.social_accounts
            SET
              connection_status = 'disconnected',
              access_token_encrypted = NULL,
              refresh_token_encrypted = NULL,
              token_expires_at = NULL,
              last_error = NULL,
              updated_at = NOW()
            WHERE startup_id = %s AND platform = %s
            RETURNING *
            """,
            (ctx.startup_id, norm),
        )
        updated = cur.fetchone()

    write_audit_log(
        actor_user_id=ctx.user.id,
        actor_role=ctx.role,
        startup_id=ctx.startup_id,
        action="social.disconnected",
        target_type="social_account",
        target_id=updated["id"] if updated else norm,
        metadata={"platform": norm},
    )
    return {"ok": True, "account": _serialize_account(norm, updated)}
