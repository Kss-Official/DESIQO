import base64
import datetime as dt
import json
import re
import secrets
import time
from typing import Any, Dict, Iterable, List, Optional
from zoneinfo import ZoneInfo

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.core.crypto import decrypt_secret, encrypt_secret
from app.db.session import get_db_cursor
from app.services.storage_service import download_object, presign_get_url
from app.services.tenancy_service import write_audit_log

SUPPORTED_SOCIAL_PLATFORMS = ("instagram", "facebook", "linkedin", "twitter")

PLATFORM_OAUTH_ENV: Dict[str, List[str]] = {
    "instagram": ["META_APP_ID", "META_APP_SECRET"],
    "facebook": ["META_APP_ID", "META_APP_SECRET"],
    "linkedin": ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
    "twitter": ["X_CLIENT_ID", "X_CLIENT_SECRET"],
}

PLATFORM_TOKEN_URLS: Dict[str, str] = {
    "instagram": "https://graph.facebook.com/v20.0/oauth/access_token",
    "facebook": "https://graph.facebook.com/v20.0/oauth/access_token",
    "linkedin": "https://www.linkedin.com/oauth/v2/accessToken",
    "twitter": "https://api.x.com/2/oauth2/token",
}

PLATFORM_DISPLAY_NAMES: Dict[str, str] = {
    "instagram": "Instagram",
    "facebook": "Facebook",
    "linkedin": "LinkedIn",
    "twitter": "X / Twitter",
}


class SocialPublishError(Exception):
    def __init__(
        self,
        status_code: int,
        message: str,
        error_code: str = "publish_error",
        *,
        retryable: bool = False,
        http_status: Optional[int] = None,
    ):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.error_code = error_code
        self.retryable = retryable
        self.http_status = http_status


def sanitize_social_error(raw: str, extra_secrets: Iterable[str] = ()) -> str:
    msg = str(raw or "")
    secrets_to_scrub = [
        settings.META_APP_SECRET,
        settings.LINKEDIN_CLIENT_SECRET,
        settings.X_CLIENT_SECRET,
        settings.GITHUB_CLIENT_SECRET,
        settings.OAUTH_TOKEN_ENCRYPTION_KEY,
        *extra_secrets,
    ]
    for secret_val in secrets_to_scrub:
        if secret_val and len(secret_val) > 4:
            msg = msg.replace(secret_val, "[REDACTED]")
    msg = re.sub(r"([?&](?:access_token|client_secret|key|code)=)[^&\s\"']+", r"\1[REDACTED]", msg)
    msg = re.sub(r"(Bearer\s+)[^\s\"']+", r"\1[REDACTED]", msg, flags=re.IGNORECASE)
    msg = re.sub(r"(Basic\s+)[^\s\"']+", r"\1[REDACTED]", msg, flags=re.IGNORECASE)
    return msg[:400].strip()


def has_platform_oauth_creds(platform: str) -> tuple[bool, str, str, List[str]]:
    norm = (platform or "").strip().lower()
    env_vars = PLATFORM_OAUTH_ENV.get(norm)
    if not env_vars:
        return False, "", "", []
    cid = (getattr(settings, env_vars[0], "") or "").strip()
    csec = (getattr(settings, env_vars[1], "") or "").strip()
    missing = [var for var, val in zip(env_vars, (cid, csec)) if not val]
    return len(missing) == 0, cid, csec, missing


def build_token_request_kwargs(
    platform: str, cid: str, csec: str, payload: Dict[str, str]
) -> tuple[Dict[str, str], Dict[str, str]]:
    headers = {"Accept": "application/json"}
    data = dict(payload)
    if platform == "twitter" and cid and csec:
        creds = base64.b64encode(f"{cid}:{csec}".encode("utf-8")).decode("ascii")
        headers["Authorization"] = f"Basic {creds}"
    else:
        data["client_id"] = cid
        data["client_secret"] = csec
    return headers, data


async def exchange_meta_long_lived_token(
    client: httpx.AsyncClient,
    cid: str,
    csec: str,
    token: str,
) -> tuple[str, Optional[int]]:
    """
    Exchanges a short-lived or active Meta/Facebook User token for a 60-day
    long-lived token via Facebook Login's fb_exchange_token grant.
    """
    if not cid or not csec or not token:
        return token, None
    res = await client.get(
        PLATFORM_TOKEN_URLS["instagram"],
        params={
            "grant_type": "fb_exchange_token",
            "client_id": cid,
            "client_secret": csec,
            "fb_exchange_token": token,
        },
    )
    if res.status_code >= 400:
        return token, None
    body = res.json() if res.content else {}
    exchanged = str(body.get("access_token") or "").strip()
    expires_in_raw = body.get("expires_in")
    try:
        expires_in = int(expires_in_raw) if expires_in_raw is not None else None
    except (TypeError, ValueError):
        expires_in = None
    return (exchanged or token), expires_in


def compute_token_health(token_expires_at: Any, connection_status: Optional[str]) -> str:
    if connection_status == "expired":
        return "Expired"
    if not token_expires_at:
        return "Active"
    now = dt.datetime.now(dt.timezone.utc)
    if isinstance(token_expires_at, str):
        try:
            token_expires_at = dt.datetime.fromisoformat(token_expires_at.replace("Z", "+00:00"))
        except Exception:
            return "Active"
    if hasattr(token_expires_at, "tzinfo") and token_expires_at.tzinfo is None:
        token_expires_at = token_expires_at.replace(tzinfo=dt.timezone.utc)
    if hasattr(token_expires_at, "timestamp"):
        delta = token_expires_at.timestamp() - now.timestamp()
        if delta <= 0:
            return "Expired"
        if delta <= 7 * 86400:
            return "Expiring Soon"
    return "Active"


def parse_scheduled_datetime(
    scheduled_for: Optional[str],
    scheduled_at_raw: Optional[str] = None,
    timezone_name: str = "Asia/Kolkata",
) -> Optional[dt.datetime]:
    if scheduled_at_raw:
        try:
            parsed = dt.datetime.fromisoformat(str(scheduled_at_raw).strip().replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=_safe_zoneinfo(timezone_name))
            return parsed.astimezone(dt.timezone.utc)
        except Exception:
            pass

    text = (scheduled_for or "").strip()
    if not text:
        return None
    lowered = text.lower()
    if lowered in ("unscheduled", "scheduled", "immediate dispatch", "published just now"):
        return None
    if lowered.startswith("immediate"):
        return dt.datetime.now(dt.timezone.utc)

    # Normalize formats like "Sun, Nov 29, 2026, 07:19 AM", "2026-12-25 10:00 AM", or "Nov 29, 2026 · 07:19 AM"
    cleaned = re.sub(
        r"^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*",
        "",
        text,
        flags=re.IGNORECASE,
    )
    cleaned = cleaned.replace("·", ",").strip()
    patterns = (
        "%b %d, %Y, %I:%M %p",
        "%b %d, %Y %I:%M %p",
        "%B %d, %Y, %I:%M %p",
        "%B %d, %Y %I:%M %p",
        "%b %d, %Y, %H:%M",
        "%b %d, %Y %H:%M",
        "%Y-%m-%d, %I:%M %p",
        "%Y-%m-%d %I:%M %p",
        "%Y-%m-%d, %H:%M",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%dT%H:%M",
        "%Y-%m-%d",
        "%b %d, %Y",
        "%B %d, %Y",
    )
    tz = _safe_zoneinfo(timezone_name)
    for fmt in patterns:
        try:
            naive = dt.datetime.strptime(re.sub(r"\s+", " ", cleaned), fmt)
            return naive.replace(tzinfo=tz).astimezone(dt.timezone.utc)
        except ValueError:
            continue
    return None


def _safe_zoneinfo(timezone_name: str) -> dt.tzinfo:
    raw = (timezone_name or "Asia/Kolkata").strip()
    # Handle strings like "(UTC+05:30) India Standard Time" or "Asia/Dubai (GST)"
    if "India" in raw or "+05:30" in raw or "Kolkata" in raw:
        raw = "Asia/Kolkata"
    elif "Dubai" in raw:
        raw = "Asia/Dubai"
    elif "London" in raw:
        raw = "Europe/London"
    elif "New_York" in raw:
        raw = "America/New_York"
    elif "UTC" == raw.upper():
        return dt.timezone.utc
    try:
        return ZoneInfo(raw)
    except Exception:
        return dt.timezone.utc


def format_post_copy(
    caption: str,
    hashtags: Optional[List[str]] = None,
    max_len: Optional[int] = None,
) -> str:
    clean_caption = (caption or "").strip()
    tags = [str(t).strip() for t in (hashtags or []) if str(t).strip()]
    normalized_tags: List[str] = []
    for t in tags:
        tag = t if t.startswith("#") else f"#{t.lstrip('#')}"
        if tag.lower() not in clean_caption.lower() and tag not in normalized_tags:
            normalized_tags.append(tag)
    combined = clean_caption
    if normalized_tags:
        suffix = " ".join(normalized_tags)
        combined = f"{clean_caption}\n\n{suffix}".strip() if clean_caption else suffix
    if max_len and len(combined) > max_len:
        combined = combined[: max_len - 1].rstrip() + "…"
    return combined or "Campaign update"


def _resolve_post_image_url(post: Dict[str, Any]) -> Optional[str]:
    storage_key = post.get("storage_key")
    if storage_key:
        try:
            return presign_get_url(storage_key, expires_in=3600)
        except Exception:
            pass
    url = str(post.get("image_url") or "").strip()
    if url.startswith("http://") or url.startswith("https://"):
        return url
    return None


def _read_post_image_bytes(post: Dict[str, Any]) -> tuple[Optional[bytes], str]:
    storage_key = post.get("storage_key")
    if storage_key:
        try:
            return download_object(storage_key)
        except Exception:
            pass
    return None, "image/png"


def _extract_upstream_error(res: httpx.Response, active_secrets: Iterable[str]) -> str:
    detail = ""
    try:
        payload = res.json()
        err = payload.get("error")
        if isinstance(err, dict):
            detail = str(err.get("message") or err.get("error_user_msg") or "")
        elif isinstance(err, str):
            detail = err
        elif payload.get("message"):
            detail = str(payload["message"])
        elif payload.get("detail"):
            detail = str(payload["detail"])
    except Exception:
        detail = res.text[:250]
    return sanitize_social_error(detail, active_secrets)


def _is_upstream_auth_error(platform: str, res: httpx.Response) -> bool:
    if res.status_code in (401, 403):
        return True
    if platform in ("facebook", "instagram"):
        try:
            err = (res.json() or {}).get("error")
        except Exception:
            err = None
        if isinstance(err, dict):
            code = err.get("code")
            subcode = err.get("error_subcode")
            err_type = str(err.get("type") or "")
            if code in (102, 190):
                return True
            if err_type == "OAuthException" and subcode in (458, 459, 460, 463, 464, 467, 490):
                return True
    return False


def _raise_upstream_publish_error(
    platform: str, res: httpx.Response, active_secrets: Iterable[str]
) -> None:
    label = PLATFORM_DISPLAY_NAMES.get(platform, platform.title())
    safe_detail = _extract_upstream_error(res, active_secrets)
    if _is_upstream_auth_error(platform, res):
        raise SocialPublishError(
            502,
            f"{label} OAuth authorization rejected (token expired or permissions revoked). {safe_detail}".strip(),
            error_code="oauth_unauthorized",
            http_status=res.status_code,
        )
    if res.status_code == 429:
        raise SocialPublishError(
            429,
            f"{label} API rate limit exceeded. Scheduled for retry. {safe_detail}".strip(),
            error_code="rate_limited",
            retryable=True,
            http_status=429,
        )
    if res.status_code >= 500:
        raise SocialPublishError(
            502,
            f"{label} API temporary server error (HTTP {res.status_code}). {safe_detail}".strip(),
            error_code="upstream_5xx",
            retryable=True,
            http_status=res.status_code,
        )
    raise SocialPublishError(
        502,
        f"{label} publishing rejected (HTTP {res.status_code}). {safe_detail}".strip(),
        error_code="upstream_rejected",
        http_status=res.status_code,
    )


async def refresh_social_account_token(
    platform: str,
    startup_id: str,
    account_row: Dict[str, Any],
) -> Dict[str, Any]:
    norm = platform.strip().lower()
    creds_ok, cid, csec, missing = has_platform_oauth_creds(norm)
    label = PLATFORM_DISPLAY_NAMES.get(norm, norm.title())
    if not creds_ok:
        return {
            "ok": False,
            "configured": False,
            "setupRequired": True,
            "missingEnvVars": missing,
            "message": f"Setup required: Configure {' and '.join(missing)} to refresh {label} tokens.",
        }

    refresh_tok = decrypt_secret(account_row.get("refresh_token_encrypted"))
    current_access_tok = (
        decrypt_secret(account_row.get("access_token_encrypted"))
        if not refresh_tok and norm in ("instagram", "facebook")
        else ""
    )
    if not refresh_tok and not current_access_tok:
        return {
            "ok": False,
            "configured": True,
            "reauthRequired": True,
            "message": f"Re-authorization required: {label} account has no active refresh token.",
        }

    timeout = float(settings.SOCIAL_REQUEST_TIMEOUT_SECONDS or 30.0)
    secret_to_scrub = refresh_tok or current_access_tok
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if refresh_tok:
                headers, payload = build_token_request_kwargs(
                    norm,
                    cid,
                    csec,
                    {"grant_type": "refresh_token", "refresh_token": refresh_tok},
                )
                res = await client.post(PLATFORM_TOKEN_URLS[norm], headers=headers, data=payload)
                default_expires_in = 3600
            else:
                res = await client.get(
                    PLATFORM_TOKEN_URLS[norm],
                    params={
                        "grant_type": "fb_exchange_token",
                        "client_id": cid,
                        "client_secret": csec,
                        "fb_exchange_token": current_access_tok,
                    },
                )
                default_expires_in = 5184000
            if res.status_code >= 400:
                safe_msg = _extract_upstream_error(res, [secret_to_scrub])
                raise RuntimeError(safe_msg or f"Refresh rejected ({res.status_code})")
            token_json = res.json()
            new_access = str(token_json.get("access_token") or "").strip()
            new_refresh = (
                str(token_json.get("refresh_token") or "").strip() or refresh_tok
                if refresh_tok
                else None
            )
            expires_in = int(token_json.get("expires_in") or default_expires_in)
            if not new_access:
                raise RuntimeError("Missing access_token in refresh response")

        token_expires_at = dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=expires_in)
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE public.social_accounts
                SET
                  connection_status = 'connected',
                  token_health = 'Active',
                  access_token_encrypted = %s,
                  refresh_token_encrypted = COALESCE(%s, refresh_token_encrypted),
                  token_expires_at = %s,
                  last_error = NULL,
                  last_synced_at = NOW(),
                  updated_at = NOW()
                WHERE startup_id = %s AND platform = %s
                RETURNING *
                """,
                (
                    encrypt_secret(new_access),
                    encrypt_secret(new_refresh) if new_refresh else None,
                    token_expires_at,
                    startup_id,
                    norm,
                ),
            )
            updated = cur.fetchone()
        return {"ok": True, "refreshed": True, "accessToken": new_access, "accountRow": updated}
    except Exception as exc:
        err_msg = sanitize_social_error(str(exc), [secret_to_scrub])
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE public.social_accounts
                SET connection_status = 'expired',
                    token_health = 'Expired',
                    last_error = %s,
                    updated_at = NOW()
                WHERE startup_id = %s AND platform = %s
                """,
                (err_msg or f"{label} refresh token expired.", startup_id, norm),
            )
            cur.execute(
                """
                INSERT INTO public.desiqo_notifications (
                  id, startup_id, title, detail, category, icon_kind, unread
                ) VALUES (%s, %s, %s, %s, 'oauth', 'oauth-token', TRUE)
                """,
                (
                    f"notif-oauth-exp-{norm}-{int(time.time())}",
                    startup_id,
                    f"{label} Token Expired",
                    f"Automatic token refresh failed for {label}. Please reconnect in Social Media Accounts.",
                ),
            )
        return {
            "ok": False,
            "configured": True,
            "reauthRequired": True,
            "message": f"{label} refresh token expired; re-authorization required.",
        }


async def sync_social_account_metrics(
    platform: str,
    startup_id: str,
    account_row: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    norm = platform.strip().lower()
    label = PLATFORM_DISPLAY_NAMES.get(norm, norm.title())
    creds_ok, _cid, _csec, missing = has_platform_oauth_creds(norm)
    if not creds_ok:
        return {
            "ok": False,
            "setupRequired": True,
            "missingEnvVars": missing,
            "message": f"Setup required: Configure {' and '.join(missing)} to sync live {label} account metrics.",
        }

    if not account_row or account_row.get("connection_status") != "connected":
        return {
            "ok": False,
            "connectionRequired": True,
            "message": f"Connect your {label} account via OAuth before syncing.",
        }

    access_tok = decrypt_secret(account_row.get("access_token_encrypted"))
    if not access_tok:
        return {
            "ok": False,
            "reauthRequired": True,
            "message": f"{label} OAuth token unavailable; please reconnect your account.",
        }

    # Proactive refresh if expired or expiring within 5 minutes
    exp = account_row.get("token_expires_at")
    if exp and hasattr(exp, "timestamp") and exp.timestamp() <= dt.datetime.now(dt.timezone.utc).timestamp() + 300:
        if account_row.get("refresh_token_encrypted"):
            ref = await refresh_social_account_token(norm, startup_id, account_row)
            if ref.get("ok") and ref.get("accessToken"):
                access_tok = ref["accessToken"]

    meta = dict(account_row.get("metadata") or {}) if isinstance(account_row.get("metadata"), dict) else {}
    followers = int(account_row.get("followers_count") or 0)
    acct_name = str(account_row.get("account_name") or label)
    handle = str(account_row.get("account_handle") or "")
    ext_id = str(account_row.get("external_account_id") or "")

    timeout = float(settings.SOCIAL_REQUEST_TIMEOUT_SECONDS or 30.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if norm in ("instagram", "facebook"):
                me_res = await client.get(
                    "https://graph.facebook.com/v20.0/me",
                    params={"fields": "id,name", "access_token": access_tok},
                )
                if me_res.status_code >= 400:
                    _raise_upstream_publish_error(norm, me_res, [access_tok])
                me_json = me_res.json()
                ext_id = str(me_json.get("id") or ext_id)
                acct_name = str(me_json.get("name") or acct_name)

                pages_res = await client.get(
                    "https://graph.facebook.com/v20.0/me/accounts",
                    params={
                        "fields": "id,name,fan_count,followers_count,instagram_business_account{id,username,followers_count}",
                        "access_token": access_tok,
                    },
                )
                if pages_res.status_code < 400:
                    pages = pages_res.json().get("data") or []
                    if pages:
                        p0 = pages[0]
                        meta["page_id"] = str(p0.get("id") or "")
                        meta["page_name"] = str(p0.get("name") or "")
                        if norm == "facebook":
                            followers = int(p0.get("followers_count") or p0.get("fan_count") or followers)
                            acct_name = meta["page_name"] or acct_name
                        ig = p0.get("instagram_business_account")
                        if norm == "instagram" and isinstance(ig, dict):
                            meta["ig_user_id"] = str(ig.get("id") or "")
                            followers = int(ig.get("followers_count") or followers)
                            if ig.get("username"):
                                handle = f"@{str(ig['username']).lstrip('@')}"
            elif norm == "linkedin":
                li_res = await client.get(
                    "https://api.linkedin.com/v2/userinfo",
                    headers={"Authorization": f"Bearer {access_tok}"},
                )
                if li_res.status_code >= 400:
                    _raise_upstream_publish_error(norm, li_res, [access_tok])
                lj = li_res.json()
                ext_id = str(lj.get("sub") or ext_id)
                if ext_id and not ext_id.startswith("urn:"):
                    meta["author_urn"] = f"urn:li:person:{ext_id}"
                acct_name = str(lj.get("name") or acct_name)
            elif norm == "twitter":
                tw_res = await client.get(
                    "https://api.x.com/2/users/me",
                    params={"user.fields": "public_metrics,username,name"},
                    headers={"Authorization": f"Bearer {access_tok}"},
                )
                if tw_res.status_code >= 400:
                    _raise_upstream_publish_error(norm, tw_res, [access_tok])
                td = (tw_res.json().get("data") or {})
                ext_id = str(td.get("id") or ext_id)
                meta["x_user_id"] = ext_id
                acct_name = str(td.get("name") or acct_name)
                if td.get("username"):
                    handle = f"@{str(td['username']).lstrip('@')}"
                followers = int((td.get("public_metrics") or {}).get("followers_count") or followers)

        health = compute_token_health(account_row.get("token_expires_at"), "connected")
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE public.social_accounts
                SET account_name = %s,
                    account_handle = COALESCE(NULLIF(%s, ''), account_handle),
                    external_account_id = COALESCE(NULLIF(%s, ''), external_account_id),
                    followers_count = %s,
                    token_health = %s,
                    metadata = %s::jsonb,
                    last_error = NULL,
                    last_synced_at = NOW(),
                    updated_at = NOW()
                WHERE startup_id = %s AND platform = %s
                RETURNING *
                """,
                (
                    acct_name,
                    handle,
                    ext_id,
                    followers,
                    health,
                    json.dumps(meta),
                    startup_id,
                    norm,
                ),
            )
            updated = cur.fetchone()
        return {"ok": True, "synced": True, "accountRow": updated}
    except SocialPublishError as exc:
        return {"ok": False, "reauthRequired": exc.error_code == "oauth_unauthorized", "message": exc.message}
    except httpx.TimeoutException:
        return {"ok": False, "message": f"{label} sync timed out."}


async def _publish_facebook(
    client: httpx.AsyncClient,
    post: Dict[str, Any],
    account_row: Dict[str, Any],
    access_token: str,
) -> tuple[str, str, Dict[str, Any]]:
    meta = account_row.get("metadata") if isinstance(account_row.get("metadata"), dict) else {}
    page_token = decrypt_secret(meta.get("page_access_token_encrypted")) or access_token
    target_id = str(meta.get("page_id") or "").strip()
    if not target_id:
        raise SocialPublishError(
            400,
            "Facebook Page ID missing. Reconnect your Facebook Page in Social Media Accounts.",
            error_code="missing_facebook_page_id",
        )
    if not page_token:
        raise SocialPublishError(
            401,
            "Facebook Page access token missing. Reconnect your Facebook Page in Social Media Accounts.",
            error_code="oauth_unauthorized",
        )
    message = format_post_copy(post.get("caption") or post.get("title") or "", post.get("hashtags"))
    image_url = _resolve_post_image_url(post)
    active_secrets = [access_token, page_token]

    if image_url:
        res = await client.post(
            f"https://graph.facebook.com/v20.0/{target_id}/photos",
            data={"url": image_url, "message": message, "published": "true", "access_token": page_token},
        )
    else:
        res = await client.post(
            f"https://graph.facebook.com/v20.0/{target_id}/feed",
            data={"message": message, "published": "true", "access_token": page_token},
        )
    if res.status_code >= 400:
        _raise_upstream_publish_error("facebook", res, active_secrets)
    body = res.json()
    ext_id = str(body.get("post_id") or body.get("id") or "")
    if not ext_id:
        raise SocialPublishError(502, "Facebook API did not return a published post ID.", error_code="missing_external_id")
    ext_url = f"https://www.facebook.com/{ext_id.replace('_', '/posts/')}"
    return ext_id, ext_url, {"targetId": target_id, "pageName": meta.get("page_name"), "usedPhoto": bool(image_url)}


async def _publish_instagram(
    client: httpx.AsyncClient,
    post: Dict[str, Any],
    account_row: Dict[str, Any],
    access_token: str,
) -> tuple[str, str, Dict[str, Any]]:
    meta = account_row.get("metadata") if isinstance(account_row.get("metadata"), dict) else {}
    ig_user_id = str(meta.get("ig_user_id") or account_row.get("external_account_id") or "")
    if not ig_user_id:
        raise SocialPublishError(
            400,
            "Instagram Business Account ID missing. Reconnect an Instagram Business account linked to a Meta Page.",
            error_code="missing_ig_business_id",
        )
    image_url = _resolve_post_image_url(post)
    if not image_url:
        raise SocialPublishError(
            400,
            "Instagram publishing requires a valid image asset before dispatching.",
            error_code="instagram_image_required",
        )
    caption = format_post_copy(post.get("caption") or post.get("title") or "", post.get("hashtags"), max_len=2200)
    active_secrets = [access_token]

    c_res = await client.post(
        f"https://graph.facebook.com/v20.0/{ig_user_id}/media",
        data={"image_url": image_url, "caption": caption, "access_token": access_token},
    )
    if c_res.status_code >= 400:
        _raise_upstream_publish_error("instagram", c_res, active_secrets)
    creation_id = str((c_res.json() or {}).get("id") or "")
    if not creation_id:
        raise SocialPublishError(502, "Instagram failed to create media container.", error_code="ig_container_failed")

    p_res = await client.post(
        f"https://graph.facebook.com/v20.0/{ig_user_id}/media_publish",
        data={"creation_id": creation_id, "access_token": access_token},
    )
    if p_res.status_code >= 400:
        _raise_upstream_publish_error("instagram", p_res, active_secrets)
    media_id = str((p_res.json() or {}).get("id") or "")
    if not media_id:
        raise SocialPublishError(502, "Instagram failed to finalize media publish.", error_code="ig_publish_failed")

    ext_url = f"https://www.instagram.com/p/{media_id}/"
    try:
        perm_res = await client.get(
            f"https://graph.facebook.com/v20.0/{media_id}",
            params={"fields": "permalink", "access_token": access_token},
        )
        if perm_res.status_code < 400 and perm_res.json().get("permalink"):
            ext_url = str(perm_res.json()["permalink"])
    except Exception:
        pass
    return media_id, ext_url, {"igUserId": ig_user_id, "creationId": creation_id}


async def _publish_linkedin(
    client: httpx.AsyncClient,
    post: Dict[str, Any],
    account_row: Dict[str, Any],
    access_token: str,
) -> tuple[str, str, Dict[str, Any]]:
    meta = account_row.get("metadata") if isinstance(account_row.get("metadata"), dict) else {}
    author_urn = str(meta.get("author_urn") or "")
    if not author_urn:
        ext_acct = str(account_row.get("external_account_id") or "").strip()
        if ext_acct:
            author_urn = ext_acct if ext_acct.startswith("urn:") else f"urn:li:person:{ext_acct}"
    if not author_urn:
        raise SocialPublishError(
            400,
            "LinkedIn author URN missing. Reconnect your LinkedIn account in Social Media Accounts.",
            error_code="missing_linkedin_urn",
        )

    headers = {
        "Authorization": f"Bearer {access_token}",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": "202405",
        "Content-Type": "application/json",
    }
    media_urn: Optional[str] = None
    img_bytes, img_mime = _read_post_image_bytes(post)
    if img_bytes:
        init_res = await client.post(
            "https://api.linkedin.com/rest/images?action=initializeUpload",
            headers=headers,
            json={"initializeUploadRequest": {"owner": author_urn}},
        )
        if init_res.status_code >= 400:
            _raise_upstream_publish_error("linkedin", init_res, [access_token])
        val = (init_res.json() or {}).get("value") or {}
        upload_url = val.get("uploadUrl")
        cand_urn = val.get("image")
        if upload_url and cand_urn:
            up_res = await client.put(
                str(upload_url),
                content=img_bytes,
                headers={"Authorization": f"Bearer {access_token}", "Content-Type": img_mime},
            )
            if up_res.status_code < 400:
                media_urn = str(cand_urn)

    commentary = format_post_copy(post.get("caption") or post.get("title") or "", post.get("hashtags"), max_len=2900)
    payload: Dict[str, Any] = {
        "author": author_urn,
        "commentary": commentary,
        "visibility": "PUBLIC",
        "distribution": {
            "feedDistribution": "MAIN_FEED",
            "targetEntities": [],
            "thirdPartyDistributionChannels": [],
        },
        "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False,
    }
    if media_urn:
        payload["content"] = {"media": {"title": post.get("title") or "Campaign Visual", "id": media_urn}}

    res = await client.post("https://api.linkedin.com/rest/posts", headers=headers, json=payload)
    if res.status_code >= 400:
        _raise_upstream_publish_error("linkedin", res, [access_token])
    ext_id = str(res.headers.get("x-restli-id") or (res.json().get("id") if res.content else "") or "")
    if not ext_id:
        ext_id = f"li-post-{int(time.time())}"
    ext_url = f"https://www.linkedin.com/feed/update/{ext_id}/"
    return ext_id, ext_url, {"authorUrn": author_urn, "mediaUrn": media_urn}


async def _publish_twitter(
    client: httpx.AsyncClient,
    post: Dict[str, Any],
    account_row: Dict[str, Any],
    access_token: str,
) -> tuple[str, str, Dict[str, Any]]:
    text = format_post_copy(post.get("caption") or post.get("title") or "", post.get("hashtags"), max_len=280)
    res = await client.post(
        "https://api.x.com/2/tweets",
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        },
        json={"text": text},
    )
    if res.status_code >= 400:
        _raise_upstream_publish_error("twitter", res, [access_token])
    data = (res.json() or {}).get("data") or {}
    tweet_id = str(data.get("id") or "")
    if not tweet_id:
        raise SocialPublishError(502, "X API did not return a published tweet ID.", error_code="missing_tweet_id")
    return tweet_id, f"https://x.com/i/web/status/{tweet_id}", {"textLength": len(text)}


async def _dispatch_platform_post(
    platform: str,
    post: Dict[str, Any],
    account_row: Dict[str, Any],
    access_token: str,
) -> tuple[str, str, Dict[str, Any]]:
    timeout = float(settings.SOCIAL_REQUEST_TIMEOUT_SECONDS or 30.0)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            if platform == "facebook":
                return await _publish_facebook(client, post, account_row, access_token)
            if platform == "instagram":
                return await _publish_instagram(client, post, account_row, access_token)
            if platform == "linkedin":
                return await _publish_linkedin(client, post, account_row, access_token)
            if platform == "twitter":
                return await _publish_twitter(client, post, account_row, access_token)
            raise SocialPublishError(400, f"Unsupported publish platform: {platform}", error_code="unsupported_platform")
    except SocialPublishError:
        raise
    except httpx.TimeoutException as exc:
        raise SocialPublishError(
            504,
            f"{PLATFORM_DISPLAY_NAMES.get(platform, platform)} publish request timed out after {int(timeout)}s.",
            error_code="timeout",
            retryable=True,
            http_status=504,
        ) from exc
    except Exception as exc:
        raise SocialPublishError(
            502,
            f"Unexpected publish error: {sanitize_social_error(str(exc), [access_token])}",
            error_code="unexpected_publish_error",
            retryable=True,
        ) from exc


async def execute_post_publish(
    *,
    post_id: str,
    startup_id: str,
    trigger_source: str = "manual",
    actor_user_id: Optional[str] = None,
    actor_role: str = "startup_owner",
    raise_on_error: bool = True,
) -> Dict[str, Any]:
    from app.api.v1.endpoints.posts import serialize_post

    with get_db_cursor() as cur:
        cur.execute(
            "SELECT * FROM public.desiqo_posts WHERE id = %s AND startup_id = %s LIMIT 1",
            (post_id, startup_id),
        )
        post = cur.fetchone()
        if not post:
            raise HTTPException(status_code=404, detail="Post not found for current startup.")

        cur.execute(
            "SELECT status FROM public.startups WHERE id = %s LIMIT 1",
            (startup_id,),
        )
        startup_row = cur.fetchone()
        if startup_row and startup_row.get("status") != "Active":
            raise HTTPException(
                status_code=403,
                detail=f"Publishing disabled while startup status is {startup_row['status']}.",
            )

        cur.execute(
            "SELECT global_publishing_active, platform_channels_active FROM public.platform_settings WHERE id = 'global' LIMIT 1"
        )
        ps = cur.fetchone()
        platform = str(post["platform"] or "instagram").lower()
        channels_active = (ps or {}).get("platform_channels_active") or {}
        if ps and (not ps.get("global_publishing_active") or channels_active.get(platform) is False):
            raise HTTPException(
                status_code=403,
                detail=f"Publishing is currently paused by platform admin for {platform}.",
            )

        cur.execute(
            "SELECT agents_state FROM public.startup_settings WHERE startup_id = %s LIMIT 1",
            (startup_id,),
        )
        ss = cur.fetchone() or {}
        agents_state = ss.get("agents_state") if isinstance(ss.get("agents_state"), dict) else {}
        if agents_state.get("publishing-scheduling") is False:
            raise HTTPException(
                status_code=403,
                detail="Publishing & Scheduling Agent is paused in Startup Settings.",
            )

        cur.execute(
            "SELECT * FROM public.social_accounts WHERE startup_id = %s AND platform = %s LIMIT 1",
            (startup_id, platform),
        )
        acct = cur.fetchone()

    # Idempotency guard: already published posts are never double-posted
    if post.get("status") == "published" and post.get("external_post_id"):
        return {
            "ok": True,
            "published": True,
            "alreadyPublished": True,
            "platform": platform,
            "externalPostId": post.get("external_post_id"),
            "externalPostUrl": post.get("external_post_url"),
            "message": f"Post was already published to {PLATFORM_DISPLAY_NAMES.get(platform, platform)}.",
            "post": serialize_post(post),
        }

    creds_ok, _cid, _csec, _missing = has_platform_oauth_creds(platform)
    if not creds_ok:
        return {
            "ok": False,
            "setupRequired": True,
            "platform": platform,
            "message": f"Setup required: Configure OAuth app credentials for {platform} before live publishing.",
            "post": serialize_post(post),
        }

    if not acct or acct.get("connection_status") != "connected":
        return {
            "ok": False,
            "connectionRequired": True,
            "platform": platform,
            "message": f"Connect your {platform} account in Social Media Accounts before publishing.",
            "post": serialize_post(post),
        }

    access_tok = decrypt_secret(acct.get("access_token_encrypted"))
    if not access_tok:
        return {
            "ok": False,
            "reauthRequired": True,
            "platform": platform,
            "message": f"{platform} access token missing or invalid. Click Refresh Token or reconnect.",
            "post": serialize_post(post),
        }

    # Proactive refresh if expired or expiring within 5 minutes
    health = compute_token_health(acct.get("token_expires_at"), acct.get("connection_status"))
    exp = acct.get("token_expires_at")
    exp_soon = (
        exp is not None
        and hasattr(exp, "timestamp")
        and exp.timestamp() <= dt.datetime.now(dt.timezone.utc).timestamp() + 300
    )
    if health == "Expired" or exp_soon:
        if acct.get("refresh_token_encrypted"):
            ref = await refresh_social_account_token(platform, startup_id, acct)
            if ref.get("ok") and ref.get("accessToken"):
                access_tok = ref["accessToken"]
                acct = ref.get("accountRow") or acct
            elif health == "Expired":
                return {
                    "ok": False,
                    "reauthRequired": True,
                    "platform": platform,
                    "message": f"{platform} access token expired. Click Refresh Token to re-authorize.",
                    "post": serialize_post(post),
                }
        elif health == "Expired":
            return {
                "ok": False,
                "reauthRequired": True,
                "platform": platform,
                "message": f"{platform} access token expired. Click Refresh Token to re-authorize.",
                "post": serialize_post(post),
            }

    job_id = f"pubjob-{int(time.time() * 1000)}-{secrets.token_hex(3)}"
    idem_key = post.get("idempotency_key") or f"idem-{post_id}-{platform}"
    retry_num = int(post.get("publish_attempts") or 0)
    started = time.perf_counter()

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            INSERT INTO public.publish_jobs (
              id, post_id, startup_id, platform, trigger_source, status,
              idempotency_key, retry_count, created_by
            ) VALUES (%s, %s, %s, %s, %s, 'running', %s, %s, %s::uuid)
            """,
            (
                job_id,
                post_id,
                startup_id,
                platform,
                trigger_source if trigger_source in ("manual", "scheduled", "admin", "retry") else "manual",
                idem_key,
                retry_num,
                actor_user_id,
            ),
        )

    try:
        try:
            ext_id, ext_url, resp_meta = await _dispatch_platform_post(platform, post, acct, access_tok)
        except SocialPublishError as first_err:
            if first_err.error_code == "oauth_unauthorized" and acct.get("refresh_token_encrypted"):
                ref = await refresh_social_account_token(platform, startup_id, acct)
                if ref.get("ok") and ref.get("accessToken"):
                    access_tok = ref["accessToken"]
                    acct = ref.get("accountRow") or acct
                    ext_id, ext_url, resp_meta = await _dispatch_platform_post(platform, post, acct, access_tok)
                else:
                    raise
            else:
                raise

        latency_ms = int((time.perf_counter() - started) * 1000)
        label = PLATFORM_DISPLAY_NAMES.get(platform, platform.title())

        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE public.desiqo_posts
                SET
                  status = 'published',
                  published_at = COALESCE(published_at, NOW()),
                  scheduled_for = COALESCE(NULLIF(scheduled_for, 'Unscheduled'), 'Published just now'),
                  external_post_id = %s,
                  external_post_url = %s,
                  idempotency_key = COALESCE(idempotency_key, %s),
                  publish_error = NULL,
                  publish_attempts = publish_attempts + 1,
                  last_publish_attempt_at = NOW(),
                  updated_at = NOW()
                WHERE id = %s AND startup_id = %s
                RETURNING *
                """,
                (ext_id, ext_url, idem_key, post_id, startup_id),
            )
            updated_post = cur.fetchone()

            cur.execute(
                """
                UPDATE public.social_accounts
                SET published_count = published_count + 1,
                    last_synced_at = NOW(),
                    last_error = NULL,
                    updated_at = NOW()
                WHERE startup_id = %s AND platform = %s
                """,
                (startup_id, platform),
            )

            cur.execute(
                """
                UPDATE public.publish_jobs
                SET
                  status = 'succeeded',
                  external_post_id = %s,
                  external_post_url = %s,
                  http_status = 200,
                  latency_ms = %s,
                  response_metadata = %s::jsonb,
                  completed_at = NOW()
                WHERE id = %s
                RETURNING *
                """,
                (ext_id, ext_url, latency_ms, json.dumps(resp_meta), job_id),
            )
            job_row = cur.fetchone()

            cur.execute(
                """
                INSERT INTO public.desiqo_notifications (
                  id, startup_id, title, detail, category, icon_kind, unread
                ) VALUES (%s, %s, %s, %s, 'approvals', 'publishing-completed', TRUE)
                """,
                (
                    f"notif-pub-{post_id}-{int(time.time())}",
                    startup_id,
                    f"Published to {label}: {post['title']}",
                    f"Your campaign post '{post['title']}' is now live on {label}.",
                ),
            )

        write_audit_log(
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            startup_id=startup_id,
            action="post.published",
            target_type="desiqo_post",
            target_id=post_id,
            metadata={
                "platform": platform,
                "externalPostId": ext_id,
                "triggerSource": trigger_source,
                "latencyMs": latency_ms,
            },
        )
        return {
            "ok": True,
            "published": True,
            "platform": platform,
            "externalPostId": ext_id,
            "externalPostUrl": ext_url,
            "message": f"Published '{post['title']}' to {label}.",
            "post": serialize_post(updated_post),
            "job": _serialize_publish_job(job_row),
        }
    except SocialPublishError as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        safe_msg = sanitize_social_error(exc.message, [access_tok])
        next_retry = (
            dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=5 * (retry_num + 1))
            if exc.retryable and retry_num < 3
            else None
        )
        with get_db_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE public.desiqo_posts
                SET
                  status = 'failed',
                  publish_error = %s,
                  idempotency_key = COALESCE(idempotency_key, %s),
                  publish_attempts = publish_attempts + 1,
                  last_publish_attempt_at = NOW(),
                  updated_at = NOW()
                WHERE id = %s AND startup_id = %s
                RETURNING *
                """,
                (safe_msg, idem_key, post_id, startup_id),
            )
            failed_post = cur.fetchone()

            if exc.error_code == "oauth_unauthorized":
                cur.execute(
                    """
                    UPDATE public.social_accounts
                    SET connection_status = 'expired',
                        token_health = 'Expired',
                        last_error = %s,
                        updated_at = NOW()
                    WHERE startup_id = %s AND platform = %s
                    """,
                    (safe_msg, startup_id, platform),
                )

            cur.execute(
                """
                UPDATE public.publish_jobs
                SET
                  status = 'failed',
                  http_status = %s,
                  latency_ms = %s,
                  next_retry_at = %s,
                  error_message = %s,
                  completed_at = NOW()
                WHERE id = %s
                RETURNING *
                """,
                (exc.http_status or exc.status_code, latency_ms, next_retry, safe_msg, job_id),
            )
            failed_job = cur.fetchone()

            cur.execute(
                """
                INSERT INTO public.desiqo_notifications (
                  id, startup_id, title, detail, category, icon_kind, unread
                ) VALUES (%s, %s, %s, %s, 'approvals', 'publishing-failed', TRUE)
                """,
                (
                    f"notif-pubfail-{post_id}-{int(time.time())}",
                    startup_id,
                    f"Publishing Failed: {post['title']}",
                    safe_msg,
                ),
            )

        write_audit_log(
            actor_user_id=actor_user_id,
            actor_role=actor_role,
            startup_id=startup_id,
            action="post.publish_failed",
            target_type="desiqo_post",
            target_id=post_id,
            metadata={"platform": platform, "errorCode": exc.error_code, "triggerSource": trigger_source},
        )
        if raise_on_error:
            raise HTTPException(
                status_code=exc.status_code,
                detail=safe_msg,
            ) from exc
        return {
            "ok": False,
            "published": False,
            "status": "failed",
            "errorCode": exc.error_code,
            "message": safe_msg,
            "post": serialize_post(failed_post),
            "job": _serialize_publish_job(failed_job),
        }


def _serialize_publish_job(row: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not row:
        return {}
    ca = row.get("created_at")
    comp = row.get("completed_at")
    nra = row.get("next_retry_at")
    return {
        "id": row["id"],
        "postId": row["post_id"],
        "startupId": row["startup_id"],
        "platform": row["platform"],
        "triggerSource": row.get("trigger_source") or "manual",
        "status": row["status"],
        "externalPostId": row.get("external_post_id"),
        "externalPostUrl": row.get("external_post_url"),
        "httpStatus": row.get("http_status"),
        "latencyMs": int(row.get("latency_ms") or 0),
        "retryCount": int(row.get("retry_count") or 0),
        "nextRetryAt": nra.isoformat() if hasattr(nra, "isoformat") else nra,
        "errorMessage": row.get("error_message"),
        "createdAt": ca.isoformat() if hasattr(ca, "isoformat") else ca,
        "completedAt": comp.isoformat() if hasattr(comp, "isoformat") else comp,
    }


async def dispatch_due_scheduled_posts(limit: int = 20) -> Dict[str, Any]:
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            WITH due AS (
              SELECT dp.id, dp.startup_id
              FROM public.desiqo_posts dp
              INNER JOIN public.startups s ON s.id = dp.startup_id
              WHERE dp.status = 'scheduled'
                AND dp.scheduled_at IS NOT NULL
                AND dp.scheduled_at <= NOW()
                AND s.status = 'Active'
                AND (dp.last_publish_attempt_at IS NULL OR dp.last_publish_attempt_at < NOW() - INTERVAL '2 minutes')
              ORDER BY dp.scheduled_at ASC
              LIMIT %s
              FOR UPDATE OF dp SKIP LOCKED
            )
            UPDATE public.desiqo_posts p
            SET last_publish_attempt_at = NOW()
            FROM due
            WHERE p.id = due.id
            RETURNING due.id, due.startup_id
            """,
            (max(1, min(int(limit), 100)),),
        )
        due_rows = cur.fetchall()

    results: List[Dict[str, Any]] = []
    succeeded = 0
    failed = 0
    skipped_setup = 0

    for item in due_rows:
        try:
            res = await execute_post_publish(
                post_id=item["id"],
                startup_id=item["startup_id"],
                trigger_source="scheduled",
                actor_user_id=None,
                actor_role="scheduler",
                raise_on_error=False,
            )
            if res.get("published"):
                succeeded += 1
            elif res.get("setupRequired") or res.get("connectionRequired") or res.get("reauthRequired"):
                skipped_setup += 1
            else:
                failed += 1
            results.append(
                {
                    "postId": item["id"],
                    "startupId": item["startup_id"],
                    "ok": bool(res.get("ok")),
                    "published": bool(res.get("published")),
                    "message": res.get("message"),
                }
            )
        except HTTPException as exc:
            failed += 1
            results.append(
                {
                    "postId": item["id"],
                    "startupId": item["startup_id"],
                    "ok": False,
                    "published": False,
                    "message": str(exc.detail),
                }
            )

    return {
        "processed": len(due_rows),
        "succeeded": succeeded,
        "failed": failed,
        "skippedSetup": skipped_setup,
        "results": results,
    }
