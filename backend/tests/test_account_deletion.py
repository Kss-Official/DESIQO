from contextlib import contextmanager
import json
from unittest.mock import patch
from fastapi.testclient import TestClient

from app.core.security import VerifiedJwtUser
from app.main import app
from app.services.tenancy_service import ServerAuthContext

client = TestClient(app)


def _owner_ctx(startup_id: str = "DSQ-STARTUP-99999999") -> ServerAuthContext:
    return ServerAuthContext(
        user=VerifiedJwtUser(
            id="99999999-9999-4999-8999-999999999999",
            email="delete-test@example.com",
            name="Delete Test Owner",
        ),
        role="startup_owner",
        is_platform_admin=False,
        startup_id=startup_id,
        member_role="startup_owner",
    )


def _member_ctx(startup_id: str = "DSQ-STARTUP-88888888") -> ServerAuthContext:
    return ServerAuthContext(
        user=VerifiedJwtUser(
            id="88888888-8888-4888-8888-888888888888",
            email="member-test@example.com",
            name="Member User",
        ),
        role="startup_member",
        is_platform_admin=False,
        startup_id=startup_id,
        member_role="startup_member",
    )


def _admin_ctx() -> ServerAuthContext:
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


def test_account_deletion_requires_auth():
    res = client.post(
        "/api/v1/settings/account-deletion",
        json={"confirmAcknowledge": True, "confirmText": "DELETE"},
    )
    assert res.status_code == 401


def test_account_deletion_requires_explicit_confirmation():
    ctx = _owner_ctx()
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ):
        missing_ack = client.post(
            "/api/v1/settings/account-deletion",
            headers={"Authorization": "Bearer dummy"},
            json={"confirmAcknowledge": False, "confirmText": "DELETE"},
        )
        assert missing_ack.status_code == 400

        bad_text = client.post(
            "/api/v1/settings/account-deletion",
            headers={"Authorization": "Bearer dummy"},
            json={"confirmAcknowledge": True, "confirmText": "NOPE"},
        )
        assert bad_text.status_code == 400


def test_account_deletion_blocks_demo_and_platform_admin():
    demo_ctx = _owner_ctx(startup_id="DSQ-STARTUP-0001")
    with patch("app.api.deps.verify_neon_auth_token", return_value=demo_ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=demo_ctx
    ):
        res = client.post(
            "/api/v1/settings/account-deletion",
            headers={"Authorization": "Bearer dummy"},
            json={"confirmAcknowledge": True, "confirmText": "DELETE"},
        )
        assert res.status_code == 400

    admin_ctx = _admin_ctx()
    with patch("app.api.deps.verify_neon_auth_token", return_value=admin_ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=admin_ctx
    ):
        res = client.post(
            "/api/v1/settings/account-deletion",
            headers={"Authorization": "Bearer dummy"},
            json={"confirmAcknowledge": True, "confirmText": "DELETE"},
        )
        assert res.status_code == 403


def test_owner_account_deletion_wipes_tokens_storage_and_workspace():
    ctx = _owner_ctx()
    executed_sql: list[str] = []
    deleted_s3_keys: list[str] = []
    audit_calls: list[dict] = []

    class _MockCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            self.last_sql = " ".join(str(sql).split())
            executed_sql.append(self.last_sql)

        def fetchone(self):
            if "FROM public.startups WHERE id" in self.last_sql:
                return {"id": ctx.startup_id, "is_demo": False}
            if "FROM public.startup_members" in self.last_sql:
                return {"cnt": 0}
            if "SELECT COUNT(*)::int AS cnt FROM public.social_accounts" in self.last_sql:
                return {"cnt": 2}
            if "SELECT COUNT(*)::int AS cnt FROM public.desiqo_posts" in self.last_sql:
                return {"cnt": 3}
            if "SELECT COUNT(*)::int AS cnt FROM public.desiqo_media_assets" in self.last_sql:
                return {"cnt": 2}
            if "SELECT COUNT(*)::int AS cnt FROM public.event_calendar_items" in self.last_sql:
                return {"cnt": 1}
            if "SELECT COUNT(*)::int AS cnt FROM public.ai_generations" in self.last_sql:
                return {"cnt": 4}
            if "SELECT COUNT(*)::int AS cnt FROM public.desiqo_notifications" in self.last_sql:
                return {"cnt": 2}
            if "DELETE FROM public.startups" in self.last_sql:
                return {"id": ctx.startup_id}
            return None

        def fetchall(self):
            if "FROM public.desiqo_media_assets" in self.last_sql:
                return [
                    {"storage_key": f"{ctx.startup_id}/poster.png"},
                    {"storage_key": "DSQ-STARTUP-OTHER/should-not-delete.png"},
                ]
            if "FROM public.desiqo_profiles" in self.last_sql:
                return [
                    {
                        "company_logo_key": f"{ctx.startup_id}/logo.png",
                        "guidelines_file_key": None,
                        "event_calendar_file_key": f"{ctx.startup_id}/calendar.csv",
                    }
                ]
            return []

    @contextmanager
    def fake_cursor(commit=False):
        yield _MockCursor()

    def fake_delete_object(key: str):
        if key.endswith("calendar.csv"):
            raise RuntimeError("S3 404 simulated")
        deleted_s3_keys.append(key)

    def fake_audit(**kwargs):
        audit_calls.append(kwargs)

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.services.tenancy_service.get_db_cursor", fake_cursor), patch(
        "app.services.tenancy_service.delete_object", side_effect=fake_delete_object
    ), patch("app.services.tenancy_service.write_audit_log", side_effect=fake_audit):
        res = client.post(
            "/api/v1/settings/account-deletion",
            headers={"Authorization": "Bearer dummy"},
            json={
                "confirmAcknowledge": True,
                "confirmText": "DELETE",
                "reason": "No longer needed",
            },
        )

    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert body["deleted"] is True
    assert body["workspaceDeleted"] is True
    assert body["summary"]["socialAccountsDisconnected"] == 2
    assert body["summary"]["postsDeleted"] == 3
    # Partial S3 error is tolerated and cross-tenant keys are never deleted
    assert deleted_s3_keys == [
        f"{ctx.startup_id}/logo.png",
        f"{ctx.startup_id}/poster.png",
    ]
    assert body["summary"]["storageObjectsRemoved"] == 2
    assert any("UPDATE public.social_accounts SET connection_status = 'disconnected', access_token_encrypted = NULL" in s for s in executed_sql)
    assert any("DELETE FROM public.startups WHERE id = %s AND is_demo = FALSE" in s for s in executed_sql)
    assert any("DELETE FROM public.user_roles WHERE user_id = %s::uuid" in s for s in executed_sql)
    # Audit entry contains no PII or credentials
    assert len(audit_calls) == 1
    assert audit_calls[0]["actor_user_id"] is None
    assert audit_calls[0]["startup_id"] is None
    assert "delete-test@example.com" not in json.dumps(audit_calls[0])
    assert "delete-test@example.com" not in json.dumps(body)


def test_member_account_deletion_preserves_shared_workspace():
    ctx = _member_ctx()
    executed_sql: list[str] = []

    class _MemberCursor:
        def __init__(self):
            self.last_sql = ""

        def execute(self, sql, params=None):
            self.last_sql = " ".join(str(sql).split())
            executed_sql.append(self.last_sql)

        def fetchone(self):
            if "FROM public.startups WHERE id" in self.last_sql:
                return {"id": ctx.startup_id, "is_demo": False}
            if "FROM public.startup_members" in self.last_sql:
                return {"cnt": 1}
            return None

        def fetchall(self):
            return []

    @contextmanager
    def fake_cursor(commit=False):
        yield _MemberCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.services.tenancy_service.get_db_cursor", fake_cursor), patch(
        "app.services.tenancy_service.write_audit_log"
    ):
        res = client.post(
            "/api/v1/settings/account-deletion",
            headers={"Authorization": "Bearer dummy"},
            json={"confirmAcknowledge": True, "confirmText": "DELETE"},
        )

    assert res.status_code == 200
    assert res.json()["workspaceDeleted"] is False
    assert not any("DELETE FROM public.startups" in s for s in executed_sql)
    assert any("DELETE FROM public.startup_members WHERE startup_id = %s AND user_id = %s::uuid" in s for s in executed_sql)
    assert any("DELETE FROM public.user_roles WHERE user_id = %s::uuid" in s for s in executed_sql)
