from types import SimpleNamespace
from unittest.mock import patch
from fastapi.testclient import TestClient

from app.core.crypto import decrypt_secret, encrypt_secret
from app.core.security import VerifiedJwtUser
from app.main import app
from app.services.tenancy_service import ServerAuthContext

client = TestClient(app)


def _customer_ctx(startup_id="DSQ-STARTUP-33333333", role="startup_owner"):
    return ServerAuthContext(
        user=VerifiedJwtUser(
            id="33333333-3333-4333-8333-333333333333",
            email="customer@example.com",
            name="Customer Founder",
        ),
        role=role,
        is_platform_admin=False,
        startup_id=startup_id,
        member_role=role if role in ("startup_owner", "startup_member") else "startup_owner",
    )


def _admin_ctx():
    return ServerAuthContext(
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


def test_oauth_token_encryption_roundtrip():
    secret = "ya29.test-access-token-sensitive"
    cipher = encrypt_secret(secret)
    assert cipher is not None
    assert secret not in cipher
    assert decrypt_secret(cipher) == secret
    assert decrypt_secret("not-a-valid-fernet-token") is None


def test_unauthenticated_phase2_endpoints_return_401():
    for method, path in (
        ("GET", "/api/v1/onboarding"),
        ("GET", "/api/v1/dashboard/summary"),
        ("GET", "/api/v1/events"),
        ("GET", "/api/v1/social/accounts"),
        ("GET", "/api/v1/ai/generations"),
        ("GET", "/api/v1/settings"),
        ("GET", "/api/v1/analytics"),
        ("GET", "/api/v1/admin/overview"),
        ("GET", "/api/v1/admin/startups"),
        ("GET", "/api/v1/admin/content-queue"),
        ("GET", "/api/v1/admin/ai-usage"),
        ("GET", "/api/v1/admin/settings"),
    ):
        res = client.request(method, path)
        assert res.status_code == 401, f"Expected 401 for {path}, got {res.status_code}"


def test_customer_setup_required_for_unconfigured_ai_and_oauth():
    ctx = _customer_ctx()
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.META_APP_ID", ""), patch(
        "app.core.config.settings.META_APP_SECRET", ""
    ), patch("app.core.config.settings.LINKEDIN_CLIENT_ID", ""), patch(
        "app.core.config.settings.LINKEDIN_CLIENT_SECRET", ""
    ), patch("app.core.config.settings.GEMINI_API_KEY", ""), patch(
        "app.core.config.settings.OPENAI_API_KEY", ""
    ):
        social_res = client.get(
            "/api/v1/social/accounts",
            headers={"Authorization": "Bearer dummy"},
        )
        assert social_res.status_code == 200
        accounts = social_res.json()["accounts"]
        assert len(accounts) == 4
        assert all("accessToken" not in a and "access_token_encrypted" not in a for a in accounts)

        auth_res = client.post(
            "/api/v1/social/oauth/instagram/authorize",
            headers={"Authorization": "Bearer dummy"},
            json={"action": "connect"},
        )
        assert auth_res.status_code == 200
        assert auth_res.json()["setupRequired"] is True
        assert "META_APP_ID" in auth_res.json()["missingEnvVars"]

        refresh_res = client.post(
            "/api/v1/social/oauth/linkedin/refresh",
            headers={"Authorization": "Bearer dummy"},
        )
        assert refresh_res.status_code == 200
        assert refresh_res.json()["setupRequired"] is True

        ai_res = client.post(
            "/api/v1/ai/generate",
            headers={"Authorization": "Bearer dummy"},
            json={"topic": "Diwali Launch", "platform": "instagram"},
        )
        assert ai_res.status_code == 200
        assert ai_res.json()["setupRequired"] is True
        assert ai_res.json()["ok"] is False


def test_non_admin_blocked_from_all_phase2_admin_endpoints():
    ctx = _customer_ctx()
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ):
        for path in (
            "/api/v1/admin/overview",
            "/api/v1/admin/startups",
            "/api/v1/admin/startups/DSQ-STARTUP-0001",
            "/api/v1/admin/social-accounts",
            "/api/v1/admin/content-queue",
            "/api/v1/admin/ai-usage",
            "/api/v1/admin/analytics",
            "/api/v1/admin/notifications",
            "/api/v1/admin/settings",
        ):
            res = client.get(path, headers={"Authorization": "Bearer dummy"})
            assert res.status_code == 403, f"Expected 403 on {path}, got {res.status_code}"


def test_admin_can_read_phase2_endpoints_and_cannot_delete_demo_seed():
    ctx = _admin_ctx()
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ):
        for path in (
            "/api/v1/admin/overview",
            "/api/v1/admin/startups",
            "/api/v1/admin/startups/DSQ-STARTUP-0001",
            "/api/v1/admin/social-accounts",
            "/api/v1/admin/content-queue",
            "/api/v1/admin/ai-usage",
            "/api/v1/admin/analytics",
            "/api/v1/admin/notifications",
            "/api/v1/admin/settings",
        ):
            res = client.get(path, headers={"Authorization": "Bearer dummy"})
            assert res.status_code == 200, f"Expected 200 on {path}, got {res.status_code}"

        del_demo = client.delete(
            "/api/v1/admin/startups/DSQ-STARTUP-0001",
            headers={"Authorization": "Bearer dummy"},
        )
        assert del_demo.status_code == 400
