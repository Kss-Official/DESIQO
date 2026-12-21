"""Platform publishing adapters for LinkedIn and Instagram (Meta Graph API)."""
from pathlib import Path
import time

import httpx


class PublishError(Exception):
    """Raised when a platform API rejects or fails a publish request."""


def publish_linkedin(
    *,
    caption: str,
    image_path: Path,
    org_urn: str,
    access_token: str,
    dry_run: bool = False,
) -> dict:
    """Publish an image post to a LinkedIn Organization Page (or dry-run if unconfigured)."""
    if not image_path.is_file():
        raise PublishError(f"Poster file not found: {image_path}")
    if not caption.strip():
        raise PublishError("LinkedIn caption cannot be empty.")

    if dry_run or not access_token or not org_urn:
        return {
            "platform": "LINKEDIN",
            "mode": "dry_run",
            "external_post_id": f"dryrun_li_{int(time.time())}",
            "note": "LinkedIn credentials not configured; validated payload in dry-run mode.",
        }

    headers = {
        "Authorization": f"Bearer {access_token}",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": "202401",
    }
    init_resp = httpx.post(
        "https://api.linkedin.com/rest/images?action=initializeUpload",
        headers={**headers, "Content-Type": "application/json"},
        json={"initializeUploadRequest": {"owner": org_urn}},
        timeout=30,
    )
    if init_resp.status_code >= 400:
        raise PublishError(f"LinkedIn initializeUpload failed: HTTP {init_resp.status_code} {init_resp.text[:300]}")
    val = init_resp.json().get("value") or {}
    upload_url = val.get("uploadUrl")
    image_urn = val.get("image")
    if not upload_url or not image_urn:
        raise PublishError("LinkedIn initializeUpload returned missing uploadUrl or image URN.")

    put_resp = httpx.put(
        upload_url,
        headers={"Authorization": f"Bearer {access_token}", "Content-Type": "image/png"},
        content=image_path.read_bytes(),
        timeout=60,
    )
    if put_resp.status_code >= 400:
        raise PublishError(f"LinkedIn image upload failed: HTTP {put_resp.status_code}")

    post_body = {
        "author": org_urn,
        "commentary": caption,
        "visibility": "PUBLIC",
        "distribution": {
            "feedDistribution": "MAIN_FEED",
            "targetEntities": [],
            "thirdPartyDistributionChannels": [],
        },
        "content": {"media": {"id": image_urn}},
        "lifecycleState": "PUBLISHED",
    }
    post_resp = httpx.post(
        "https://api.linkedin.com/rest/posts",
        headers={**headers, "Content-Type": "application/json"},
        json=post_body,
        timeout=30,
    )
    if post_resp.status_code >= 400:
        raise PublishError(f"LinkedIn post failed: HTTP {post_resp.status_code} {post_resp.text[:300]}")

    ext_id = post_resp.headers.get("x-restli-id") or f"li_{int(time.time())}"
    return {"platform": "LINKEDIN", "mode": "live", "external_post_id": ext_id}


def publish_instagram(
    *,
    caption: str,
    image_path: Path,
    image_public_url: str,
    ig_account_id: str,
    access_token: str,
    dry_run: bool = False,
) -> dict:
    """Publish an image post to an Instagram Business account via Meta Graph API."""
    if not image_path.is_file():
        raise PublishError(f"Poster file not found: {image_path}")
    if not caption.strip():
        raise PublishError("Instagram caption cannot be empty.")

    if dry_run or not access_token or not ig_account_id or not image_public_url:
        return {
            "platform": "INSTAGRAM",
            "mode": "dry_run",
            "external_post_id": f"dryrun_ig_{int(time.time())}",
            "note": "Instagram credentials or public_base_url not configured; validated payload in dry-run mode.",
        }

    create_resp = httpx.post(
        f"https://graph.facebook.com/v19.0/{ig_account_id}/media",
        data={
            "image_url": image_public_url,
            "caption": caption,
            "access_token": access_token,
        },
        timeout=30,
    )
    if create_resp.status_code >= 400:
        raise PublishError(f"Instagram media container failed: HTTP {create_resp.status_code} {create_resp.text[:300]}")
    creation_id = create_resp.json().get("id")
    if not creation_id:
        raise PublishError("Instagram media container response missing 'id'.")

    pub_resp = httpx.post(
        f"https://graph.facebook.com/v19.0/{ig_account_id}/media_publish",
        data={"creation_id": creation_id, "access_token": access_token},
        timeout=30,
    )
    if pub_resp.status_code >= 400:
        raise PublishError(f"Instagram media_publish failed: HTTP {pub_resp.status_code} {pub_resp.text[:300]}")
    ext_id = pub_resp.json().get("id") or f"ig_{int(time.time())}"
    return {"platform": "INSTAGRAM", "mode": "live", "external_post_id": ext_id}

