from contextlib import contextmanager
import time
from types import SimpleNamespace
from unittest.mock import patch
from cryptography.hazmat.primitives.asymmetric import ed25519
from fastapi.testclient import TestClient
import jwt

from app.core.security import (
    VerifiedJwtUser,
    is_allowlisted_admin_email,
    verify_neon_auth_token,
)
from app.main import app
from app.services.tenancy_service import ServerAuthContext

client = TestClient(app)


def test_unauthenticated_protected_endpoints_return_401():
    for path in (
        "/api/v1/auth/me",
        "/api/v1/profile",
        "/api/v1/posts",
        "/api/v1/notifications",
        "/api/v1/storage/upload",
        "/api/v1/integrations/status",
        "/api/v1/admin/me",
        "/api/v1/admin/audit-logs",
    ):
        res = client.get(path)
        assert res.status_code == 401, f"Expected 401 for {path}, got {res.status_code}"


def test_malformed_bearer_token_returns_401():
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-jwt"},
    )
    assert res.status_code == 401


def test_eddsa_jwt_verification_with_mocked_jwks():
    private_key = ed25519.Ed25519PrivateKey.generate()
    public_key = private_key.public_key()
    now = int(time.time())
    token = jwt.encode(
        {
            "sub": "11111111-1111-4111-8111-111111111111",
            "email": "founder@desiqo.test",
            "name": "Test Founder",
            "iss": "https://ep-muddy-cell-bi6nccqc.neonauth.c-5.ap-southeast-1.aws.neon.tech",
            "exp": now + 300,
        },
        private_key,
        algorithm="EdDSA",
        headers={"kid": "test-ed25519-kid"},
    )

    fake_client = SimpleNamespace(
        get_signing_key_from_jwt=lambda _tok: SimpleNamespace(key=public_key)
    )
    with patch(
        "app.core.config.settings.NEON_AUTH_BASE_URL",
        "https://ep-muddy-cell-bi6nccqc.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth",
    ), patch("app.core.security._get_jwk_client", return_value=fake_client):
        verified = verify_neon_auth_token(token)

    assert verified.id == "11111111-1111-4111-8111-111111111111"
    assert verified.email == "founder@desiqo.test"
    assert verified.name == "Test Founder"


def test_admin_email_allowlist_comes_from_env():
    assert is_allowlisted_admin_email("priyankakushwah297@gmail.com") is True
    assert is_allowlisted_admin_email("PRIYANKAKUSHWAH297@GMAIL.COM") is True
    assert is_allowlisted_admin_email("customer@example.com") is False
    assert is_allowlisted_admin_email(None) is False


def test_startup_member_cannot_access_admin_or_owner_routes():
    member_ctx = ServerAuthContext(
        user=VerifiedJwtUser(
            id="22222222-2222-4222-8222-222222222222",
            email="member@example.com",
            name="Member User",
        ),
        role="startup_member",
        is_platform_admin=False,
        startup_id="DSQ-STARTUP-22222222",
        member_role="startup_member",
    )

    with patch("app.api.deps.verify_neon_auth_token", return_value=member_ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=member_ctx
    ):
        admin_res = client.get(
            "/api/v1/admin/me",
            headers={"Authorization": "Bearer dummy-token"},
        )
        assert admin_res.status_code == 403

        logs_res = client.get(
            "/api/v1/admin/audit-logs",
            headers={"Authorization": "Bearer dummy-token"},
        )
        assert logs_res.status_code == 403

        put_profile_res = client.put(
            "/api/v1/profile",
            headers={"Authorization": "Bearer dummy-token"},
            json={"companyName": "Unauthorized Rename"},
        )
        assert put_profile_res.status_code == 403


def test_cross_tenant_profile_ignores_query_override_and_blocks_foreign_storage():
    user_ctx = ServerAuthContext(
        user=VerifiedJwtUser(
            id="33333333-3333-4333-8333-333333333333",
            email="owner@example.com",
            name="Owner User",
        ),
        role="startup_owner",
        is_platform_admin=False,
        startup_id="DSQ-STARTUP-33333333",
        member_role="startup_owner",
    )

    with patch("app.api.deps.verify_neon_auth_token", return_value=user_ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=user_ctx
    ):
        # Attempting to spoof startupId in query params cannot leak DSQ-STARTUP-0001
        spoofed_profile = client.get(
            "/api/v1/profile?startupId=DSQ-STARTUP-0001",
            headers={"Authorization": "Bearer dummy-token"},
        )
        assert spoofed_profile.status_code == 200
        assert spoofed_profile.json().get("profile") is None

        # Foreign S3 storage key is explicitly rejected with 403
        cross_file_get = client.get(
            "/api/v1/storage/file?key=DSQ-STARTUP-0001/secret.png",
            headers={"Authorization": "Bearer dummy-token"},
        )
        assert cross_file_get.status_code == 403

        cross_file_del = client.delete(
            "/api/v1/storage/file?key=DSQ-STARTUP-0001/secret.png",
            headers={"Authorization": "Bearer dummy-token"},
        )
        assert cross_file_del.status_code == 403


def test_cross_tenant_post_mutation_is_rejected_with_403():
    user_ctx = ServerAuthContext(
        user=VerifiedJwtUser(
            id="33333333-3333-4333-8333-333333333333",
            email="owner@example.com",
            name="Owner User",
        ),
        role="startup_owner",
        is_platform_admin=False,
        startup_id="DSQ-STARTUP-33333333",
        member_role="startup_owner",
    )

    class _FakeCursor:
        def execute(self, *_args, **_kwargs):
            return None

        def fetchone(self):
            return {"startup_id": "DSQ-STARTUP-0001"}

    @contextmanager
    def _fake_db_cursor(*_args, **_kwargs):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=user_ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=user_ctx
    ), patch("app.api.v1.endpoints.posts.get_db_cursor", _fake_db_cursor):
        res = client.post(
            "/api/v1/posts",
            headers={"Authorization": "Bearer dummy-token"},
            json={"id": "foreign-post-1", "title": "Attempted Cross-Tenant Overwrite"},
        )
        assert res.status_code == 403


def test_platform_admin_can_access_admin_endpoints():
    admin_ctx = ServerAuthContext(
        user=VerifiedJwtUser(
            id="44444444-4444-4444-8444-444444444444",
            email="priyankakushwah297@gmail.com",
            name="Platform Admin",
        ),
        role="platform_admin",
        is_platform_admin=True,
        startup_id="DSQ-STARTUP-44444444",
        member_role="startup_owner",
    )

    with patch("app.api.deps.verify_neon_auth_token", return_value=admin_ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=admin_ctx
    ):
        me_res = client.get(
            "/api/v1/admin/me",
            headers={"Authorization": "Bearer dummy-token"},
        )
        assert me_res.status_code == 200
        body = me_res.json()
        assert body["admin"]["role"] == "platform_admin"
        assert body["admin"]["isPlatformAdmin"] is True

        logs_res = client.get(
            "/api/v1/admin/audit-logs",
            headers={"Authorization": "Bearer dummy-token"},
        )
        assert logs_res.status_code == 200
        assert isinstance(logs_res.json().get("logs"), list)
