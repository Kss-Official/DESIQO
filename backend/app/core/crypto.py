import base64
import hashlib
from typing import Optional
from cryptography.fernet import Fernet, InvalidToken
from app.core.config import settings


def _derive_fernet_key() -> bytes:
    raw_secret = (
        settings.OAUTH_TOKEN_ENCRYPTION_KEY
        or settings.NEON_AUTH_JWKS_URL
        or settings.DATABASE_URL
        or "desiqo-dev-ephemeral-fallback"
    )
    digest = hashlib.sha256(raw_secret.encode("utf-8")).digest()
    return base64.urlsafe_b64encode(digest)


def encrypt_secret(plaintext: Optional[str]) -> Optional[str]:
    if not plaintext:
        return None
    f = Fernet(_derive_fernet_key())
    return f.encrypt(plaintext.encode("utf-8")).decode("ascii")


def decrypt_secret(ciphertext: Optional[str]) -> Optional[str]:
    if not ciphertext:
        return None
    f = Fernet(_derive_fernet_key())
    try:
        return f.decrypt(ciphertext.encode("ascii")).decode("utf-8")
    except InvalidToken:
        return None
