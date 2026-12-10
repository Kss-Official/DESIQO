from dataclasses import dataclass
from typing import Optional
import jwt
from jwt import PyJWKClient, PyJWTError
from app.core.config import settings


@dataclass(frozen=True)
class VerifiedJwtUser:
    id: str
    email: str
    name: str
    session_id: Optional[str] = None


_jwks_client: Optional[PyJWKClient] = None
_jwks_url_cached: str = ""


def _get_jwk_client() -> PyJWKClient:
    global _jwks_client, _jwks_url_cached
    jwks_url = settings.resolved_jwks_url
    if not jwks_url:
        raise RuntimeError("NEON_AUTH_JWKS_URL is not configured.")
    if _jwks_client is None or _jwks_url_cached != jwks_url:
        _jwks_client = PyJWKClient(jwks_url, cache_keys=True, lifespan=300)
        _jwks_url_cached = jwks_url
    return _jwks_client


def is_allowlisted_admin_email(email: Optional[str]) -> bool:
    if not email:
        return False
    return email.strip().lower() in settings.admin_email_allowlist


def verify_neon_auth_token(token: str) -> VerifiedJwtUser:
    """
    Verifies a Neon Auth JWT cryptographically against NEON_AUTH_JWKS_URL.
    """
    if not token or not token.strip():
        raise ValueError("Missing authentication token.")

    try:
        jwk_client = _get_jwk_client()
        signing_key = jwk_client.get_signing_key_from_jwt(token)

        issuer = settings.neon_auth_issuer or None
        decode_options = {
            "verify_signature": True,
            "verify_exp": True,
            "verify_iss": bool(issuer),
            "verify_aud": False,
            "require": ["sub", "exp"],
        }

        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["EdDSA", "RS256", "ES256"],
            issuer=issuer,
            options=decode_options,
        )
    except PyJWTError as exc:
        raise ValueError(f"Invalid or expired token: {exc}") from exc

    user_id = str(claims.get("sub") or "").strip()
    if not user_id:
        raise ValueError("Token missing subject (sub) claim.")

    email = str(claims.get("email") or "").strip().lower()
    raw_name = str(claims.get("name") or "").strip()
    name = raw_name or (email.split("@")[0] if email else "User")
    session_id = str(claims.get("sessionId") or claims.get("sid") or "") or None

    return VerifiedJwtUser(
        id=user_id,
        email=email,
        name=name,
        session_id=session_id,
    )
