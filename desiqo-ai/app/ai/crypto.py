"""Authenticated token encryption at rest for social account credentials."""
import base64
import hashlib
import hmac
import os

from app.config import settings


def _derive_keys(secret: str) -> tuple[bytes, bytes]:
    raw = (secret or "desiqo-local-dev-key-change-me").encode("utf-8")
    enc_key = hashlib.sha256(b"enc:" + raw).digest()
    mac_key = hashlib.sha256(b"mac:" + raw).digest()
    return enc_key, mac_key


def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def encrypt_token(plaintext: str, secret: str | None = None) -> str:
    """Encrypt a social OAuth token with nonce + SHA-256 stream + HMAC-SHA256 tag."""
    if not plaintext:
        return ""
    key = secret if secret is not None else settings.token_encryption_key
    enc_key, mac_key = _derive_keys(key)
    nonce = os.urandom(16)
    data = plaintext.encode("utf-8")
    stream = _keystream(enc_key, nonce, len(data))
    ciphertext = bytes(a ^ b for a, b in zip(data, stream))
    tag = hmac.new(mac_key, nonce + ciphertext, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(nonce + tag + ciphertext).decode("ascii")


def decrypt_token(token_blob: str, secret: str | None = None) -> str:
    """Verify HMAC and decrypt a stored social OAuth token."""
    if not token_blob:
        return ""
    raw = base64.urlsafe_b64decode(token_blob.encode("ascii"))
    if len(raw) < 48:
        raise ValueError("Malformed encrypted token")
    nonce, tag, ciphertext = raw[:16], raw[16:48], raw[48:]
    key = secret if secret is not None else settings.token_encryption_key
    enc_key, mac_key = _derive_keys(key)
    expected = hmac.new(mac_key, nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected):
        raise ValueError("Token integrity check failed")
    stream = _keystream(enc_key, nonce, len(ciphertext))
    plaintext = bytes(a ^ b for a, b in zip(ciphertext, stream))
    return plaintext.decode("utf-8")

