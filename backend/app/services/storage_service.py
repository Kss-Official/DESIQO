import datetime as dt
import hashlib
import hmac
import re
import time
from typing import Optional
from urllib.parse import quote, urlparse
import certifi
import httpx
from app.core.config import settings


def sanitize_storage_key(filename: str, startup_id: str) -> str:
    safe_base = re.sub(r"[^a-zA-Z0-9._-]", "-", filename or "asset.bin")
    safe_base = re.sub(r"-+", "-", safe_base)[:80] or "asset.bin"
    clean_startup = re.sub(r"[^a-zA-Z0-9_-]", "", startup_id)
    return f"{clean_startup}/{int(time.time() * 1000)}-{safe_base}"


def _hmac_sha256(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def _signing_key(secret: str, date_stamp: str, region: str, service: str = "s3") -> bytes:
    k_date = _hmac_sha256(f"AWS4{secret}".encode("utf-8"), date_stamp)
    k_region = _hmac_sha256(k_date, region)
    k_service = _hmac_sha256(k_region, service)
    return _hmac_sha256(k_service, "aws4_request")


def _encode_s3_key(key: str) -> str:
    return "/".join(quote(part, safe="~-._") for part in key.lstrip("/").split("/"))


def _s3_target_url(key: str) -> tuple[str, str, str]:
    endpoint = urlparse(settings.AWS_ENDPOINT_URL_S3)
    if not endpoint.netloc:
        raise RuntimeError("AWS_ENDPOINT_URL_S3 is not configured.")
    bucket = quote(settings.NEON_BUCKET_UPLOADS or "uploads", safe="~-._")
    host = endpoint.netloc
    base_path = endpoint.path.rstrip("/")
    canonical_uri = f"{base_path}/{bucket}/{_encode_s3_key(key)}"
    full_url = f"{endpoint.scheme or 'https'}://{host}{canonical_uri}"
    return host, canonical_uri, full_url


def _require_storage_creds() -> tuple[str, str, str]:
    if not settings.AWS_ACCESS_KEY_ID or not settings.AWS_SECRET_ACCESS_KEY:
        raise RuntimeError("Neon Object Storage credentials are not configured.")
    return (
        settings.AWS_ACCESS_KEY_ID,
        settings.AWS_SECRET_ACCESS_KEY,
        settings.AWS_REGION or "ap-southeast-1",
    )


def presign_get_url(key: str, expires_in: int = 3600) -> str:
    access_key, secret_key, region = _require_storage_creds()
    host, canonical_uri, base_url = _s3_target_url(key)

    now = dt.datetime.now(dt.timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")
    credential_scope = f"{date_stamp}/{region}/s3/aws4_request"

    query_params = [
        ("X-Amz-Algorithm", "AWS4-HMAC-SHA256"),
        ("X-Amz-Credential", quote(f"{access_key}/{credential_scope}", safe="")),
        ("X-Amz-Date", amz_date),
        ("X-Amz-Expires", str(expires_in)),
        ("X-Amz-SignedHeaders", "host"),
    ]
    canonical_querystring = "&".join(f"{k}={v}" for k, v in query_params)
    canonical_headers = f"host:{host}\n"
    canonical_request = "\n".join(
        [
            "GET",
            canonical_uri,
            canonical_querystring,
            canonical_headers,
            "host",
            "UNSIGNED-PAYLOAD",
        ]
    )
    string_to_sign = "\n".join(
        [
            "AWS4-HMAC-SHA256",
            amz_date,
            credential_scope,
            hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
        ]
    )
    sig_key = _signing_key(secret_key, date_stamp, region)
    signature = hmac.new(sig_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{base_url}?{canonical_querystring}&X-Amz-Signature={signature}"


def _signed_s3_request(
    method: str,
    key: str,
    payload: bytes = b"",
    content_type: Optional[str] = None,
) -> httpx.Response:
    access_key, secret_key, region = _require_storage_creds()
    host, canonical_uri, full_url = _s3_target_url(key)

    now = dt.datetime.now(dt.timezone.utc)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")
    payload_hash = hashlib.sha256(payload).hexdigest()

    headers_map = {
        "host": host,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }
    if content_type:
        headers_map["content-type"] = content_type

    sorted_keys = sorted(headers_map.keys())
    canonical_headers = "".join(f"{k}:{headers_map[k]}\n" for k in sorted_keys)
    signed_headers = ";".join(sorted_keys)
    canonical_request = "\n".join(
        [
            method,
            canonical_uri,
            "",
            canonical_headers,
            signed_headers,
            payload_hash,
        ]
    )
    credential_scope = f"{date_stamp}/{region}/s3/aws4_request"
    string_to_sign = "\n".join(
        [
            "AWS4-HMAC-SHA256",
            amz_date,
            credential_scope,
            hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
        ]
    )
    sig_key = _signing_key(secret_key, date_stamp, region)
    signature = hmac.new(sig_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    request_headers = {
        "x-amz-date": amz_date,
        "x-amz-content-sha256": payload_hash,
        "Authorization": (
            f"AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, "
            f"SignedHeaders={signed_headers}, Signature={signature}"
        ),
    }
    if content_type:
        request_headers["Content-Type"] = content_type

    with httpx.Client(timeout=30.0, verify=certifi.where()) as client:
        res = client.request(
            method,
            full_url,
            headers=request_headers,
            content=payload if method == "PUT" else None,
        )
    if res.status_code >= 400:
        raise RuntimeError(f"S3 {method} failed ({res.status_code}): {res.text[:250]}")
    return res


def upload_object(key: str, data: bytes, content_type: str) -> None:
    _signed_s3_request("PUT", key, payload=data, content_type=content_type)


def download_object(key: str) -> tuple[bytes, str]:
    res = _signed_s3_request("GET", key)
    ctype = str(res.headers.get("content-type") or "image/png").split(";")[0].strip()
    return res.content, ctype


def delete_object(key: str) -> None:
    _signed_s3_request("DELETE", key)
