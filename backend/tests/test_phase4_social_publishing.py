import base64
from contextlib import contextmanager
import datetime as dt
import json
from unittest.mock import patch

from fastapi.testclient import TestClient
import httpx

from app.core.crypto import decrypt_secret, encrypt_secret
from app.core.security import VerifiedJwtUser
from app.main import app
from app.services.publishing_service import (
    compute_token_health,
    parse_scheduled_datetime,
    sanitize_social_error,
)
from app.services.tenancy_service import ServerAuthContext

client = TestClient(app)


def _ctx(
    startup_id="DSQ-STARTUP-44441111",
    role="startup_owner",
    user_id="44441111-4444-4444-8444-444411111111",
    is_admin=False,
):
    return ServerAuthContext(
        user=VerifiedJwtUser(
            id=user_id,
            email="admin@desiqo.test" if is_admin else "owner@desiqo.test",
            name="Phase4 Owner",
        ),
        role=role,
        is_platform_admin=is_admin,
        startup_id=startup_id,
        member_role=role if role in ("startup_owner", "startup_member") else "startup_owner",
    )


class _FakeAsyncClient:
    def __init__(self, handler, **_kwargs):
        self.handler = handler

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, url, **kwargs):
        return await self.handler("POST", url, **kwargs)

    async def get(self, url, **kwargs):
        return await self.handler("GET", url, **kwargs)

    async def put(self, url, **kwargs):
        return await self.handler("PUT", url, **kwargs)


def test_phase4_timezone_conversion_token_health_and_secret_redaction():
    utc_dt = parse_scheduled_datetime("Sun, Nov 29, 2026, 07:19 AM", None, "Asia/Kolkata")
    assert utc_dt is not None
    assert utc_dt.year == 2026 and utc_dt.month == 11 and utc_dt.day == 29
    assert utc_dt.hour == 1 and utc_dt.minute == 49
    assert parse_scheduled_datetime("Unscheduled", None, "Asia/Kolkata") is None

    now = dt.datetime.now(dt.timezone.utc)
    assert compute_token_health(now - dt.timedelta(minutes=5), "connected") == "Expired"
    assert compute_token_health(now + dt.timedelta(days=2), "connected") == "Expiring Soon"
    assert compute_token_health(now + dt.timedelta(days=30), "connected") == "Active"

    with patch("app.services.publishing_service.settings.META_APP_SECRET", "meta-super-secret-xyz"):
        dirty = "Upstream error ?access_token=EAA_SENSITIVE_TOKEN_123 Authorization: Bearer tok999 secret=meta-super-secret-xyz"
        clean = sanitize_social_error(dirty, ["EAA_SENSITIVE_TOKEN_123"])
        assert "EAA_SENSITIVE_TOKEN_123" not in clean
        assert "meta-super-secret-xyz" not in clean
        assert "tok999" not in clean
        assert "[REDACTED]" in clean


def test_phase4_oauth_pkce_state_callback_and_meta_page_capture():
    ctx = _ctx()
    stored_states = {}
    stored_accounts = {}

    class _OAuthCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = sql
            self.last_params = params or ()
            if "INSERT INTO public.oauth_states" in sql:
                stored_states[params[0]] = {
                    "state": params[0],
                    "startup_id": params[1],
                    "user_id": params[2],
                    "platform": params[3],
                    "action": params[4],
                    "code_verifier": params[5],
                    "redirect_after": params[6],
                    "expires_at": params[7],
                }
            elif "INSERT INTO public.social_accounts" in sql:
                stored_accounts[(params[1], params[2])] = {
                    "id": params[0],
                    "startup_id": params[1],
                    "platform": params[2],
                    "account_name": params[3],
                    "account_handle": params[4],
                    "external_account_id": params[5],
                    "connection_status": "connected",
                    "token_health": "Active",
                    "followers_count": params[6],
                    "access_token_encrypted": params[7],
                    "refresh_token_encrypted": params[8],
                    "token_expires_at": params[9],
                    "scopes": json.loads(params[10]),
                    "metadata": json.loads(params[11]),
                }

        def fetchone(self):
            if "DELETE FROM public.oauth_states" in self.last_sql:
                return stored_states.pop(self.last_params[0], None)
            return None

    @contextmanager
    def fake_cursor(commit=False):
        yield _OAuthCursor()

    async def x_handler(method, url, **kwargs):
        if "oauth2/token" in url:
            assert kwargs.get("headers", {}).get("Authorization", "").startswith("Basic ")
            assert kwargs.get("data", {}).get("code_verifier")
            return httpx.Response(
                200,
                json={
                    "access_token": "x-live-access-tok",
                    "refresh_token": "x-live-refresh-tok",
                    "expires_in": 7200,
                    "scope": "tweet.read tweet.write offline.access",
                },
            )
        return httpx.Response(
            200,
            json={
                "data": {
                    "id": "998877",
                    "name": "DesiQo Brand",
                    "username": "desiqo_live",
                    "public_metrics": {"followers_count": 1420},
                }
            },
        )

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.X_CLIENT_ID", "x-cid-123"), patch(
        "app.core.config.settings.X_CLIENT_SECRET", "x-csec-456"
    ), patch(
        "app.api.v1.endpoints.social.get_db_cursor", fake_cursor
    ), patch(
        "app.api.v1.endpoints.social.write_audit_log"
    ), patch(
        "app.api.v1.endpoints.social.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(x_handler, **kw),
    ):
        auth_res = client.post(
            "/api/v1/social/oauth/twitter/authorize",
            headers={"Authorization": "Bearer dummy"},
            json={"action": "connect", "redirectAfter": "/dashboard?section=social-accounts"},
        )
        assert auth_res.status_code == 200
        auth_url = auth_res.json()["authorizationUrl"]
        assert "code_challenge_method=S256" in auth_url
        state_val = list(stored_states.keys())[0]

        cb_res = client.get(
            f"/api/v1/social/oauth/twitter/callback?code=authcode99&state={state_val}",
            follow_redirects=False,
        )
        assert cb_res.status_code == 307
        assert "oauth=success&platform=twitter" in cb_res.headers["location"]

        saved = stored_accounts[(ctx.startup_id, "twitter")]
        assert saved["account_handle"] == "@desiqo_live"
        assert saved["followers_count"] == 1420
        assert decrypt_secret(saved["access_token_encrypted"]) == "x-live-access-tok"
        assert decrypt_secret(saved["refresh_token_encrypted"]) == "x-live-refresh-tok"

        # Replaying consumed CSRF state fails cleanly
        replay = client.get(
            f"/api/v1/social/oauth/twitter/callback?code=authcode99&state={state_val}",
            follow_redirects=False,
        )
        assert "oauth=error" in replay.headers["location"]
        assert "invalid_state" in replay.headers["location"]


def test_phase4_live_publish_adapters_idempotency_and_failures():
    ctx = _ctx()
    post_state = {
        "id": "post-p4-1",
        "startup_id": ctx.startup_id,
        "title": "Diwali Live Launch",
        "platform": "instagram",
        "status": "approved",
        "caption": "Celebrate lights and craft.",
        "scheduled_for": "Nov 29, 2026, 09:00 AM",
        "image_url": "https://cdn.example.com/diwali.png",
        "storage_key": None,
        "hashtags": ["#Diwali", "#DesiQo"],
        "campaign": "Festive",
        "post_version": "V1",
        "external_post_id": None,
        "external_post_url": None,
        "publish_error": None,
        "publish_attempts": 0,
    }
    acct_state = {
        "id": f"soc-{ctx.startup_id}-instagram",
        "startup_id": ctx.startup_id,
        "platform": "instagram",
        "connection_status": "connected",
        "token_health": "Active",
        "access_token_encrypted": encrypt_secret("ig-live-access-secret"),
        "refresh_token_encrypted": encrypt_secret("ig-live-refresh-secret"),
        "token_expires_at": dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=10),
        "metadata": {"ig_user_id": "17841400001"},
        "published_count": 0,
    }
    jobs = {}
    upstream_calls = []

    class _PubCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = sql
            self.last_params = params or ()
            if "INSERT INTO public.publish_jobs" in sql:
                jobs[params[0]] = {
                    "id": params[0],
                    "post_id": params[1],
                    "startup_id": params[2],
                    "platform": params[3],
                    "trigger_source": params[4],
                    "status": "running",
                    "retry_count": params[6],
                }
            elif "UPDATE public.desiqo_posts" in sql and "status = 'published'" in sql:
                post_state["status"] = "published"
                post_state["external_post_id"] = params[0]
                post_state["external_post_url"] = params[1]
                post_state["publish_error"] = None
                post_state["publish_attempts"] += 1
            elif "UPDATE public.desiqo_posts" in sql and "status = 'failed'" in sql:
                post_state["status"] = "failed"
                post_state["publish_error"] = params[0]
                post_state["publish_attempts"] += 1
            elif "UPDATE public.publish_jobs" in sql and "status = 'succeeded'" in sql:
                jobs[params[4]].update(
                    {
                        "status": "succeeded",
                        "external_post_id": params[0],
                        "external_post_url": params[1],
                        "http_status": 200,
                        "latency_ms": params[2],
                    }
                )
            elif "UPDATE public.publish_jobs" in sql and "status = 'failed'" in sql:
                jobs[params[4]].update(
                    {
                        "status": "failed",
                        "http_status": params[0],
                        "latency_ms": params[1],
                        "next_retry_at": params[2],
                        "error_message": params[3],
                    }
                )

        def fetchone(self):
            s = self.last_sql
            if "FROM public.desiqo_posts" in s:
                return dict(post_state)
            if "FROM public.startups" in s:
                return {"status": "Active"}
            if "FROM public.platform_settings" in s:
                return {"global_publishing_active": True, "platform_channels_active": {"instagram": True}}
            if "FROM public.startup_settings" in s:
                return {"agents_state": {"publishing-scheduling": True}}
            if "FROM public.social_accounts" in s:
                return dict(acct_state)
            if "UPDATE public.desiqo_posts" in s:
                return dict(post_state)
            if "UPDATE public.publish_jobs" in s:
                return dict(jobs[self.last_params[4]])
            return None

    @contextmanager
    def fake_cursor(commit=False):
        yield _PubCursor()

    async def ig_handler(method, url, **kwargs):
        upstream_calls.append((method, url))
        if url.endswith("/media"):
            return httpx.Response(200, json={"id": "ig-container-55"})
        if url.endswith("/media_publish"):
            return httpx.Response(200, json={"id": "ig-media-777"})
        return httpx.Response(200, json={"permalink": "https://www.instagram.com/p/LIVE777/"})

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.META_APP_ID", "meta-app-1"), patch(
        "app.core.config.settings.META_APP_SECRET", "meta-sec-1"
    ), patch(
        "app.services.publishing_service.get_db_cursor", fake_cursor
    ), patch(
        "app.services.publishing_service.write_audit_log"
    ), patch(
        "app.services.publishing_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(ig_handler, **kw),
    ):
        res = client.post(
            "/api/v1/posts/post-p4-1/publish",
            headers={"Authorization": "Bearer dummy"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["ok"] is True
        assert body["published"] is True
        assert body["externalPostId"] == "ig-media-777"
        assert body["externalPostUrl"] == "https://www.instagram.com/p/LIVE777/"
        assert len(upstream_calls) == 3

        # Idempotent second call must NOT hit Instagram Graph API again
        res2 = client.post(
            "/api/v1/posts/post-p4-1/publish",
            headers={"Authorization": "Bearer dummy"},
        )
        assert res2.status_code == 200
        assert res2.json()["alreadyPublished"] is True
        assert len(upstream_calls) == 3

    # Rate limit (429) handling on LinkedIn
    post_state["status"] = "scheduled"
    post_state["platform"] = "linkedin"
    post_state["external_post_id"] = None
    acct_state["platform"] = "linkedin"
    acct_state["metadata"] = {"author_urn": "urn:li:person:abc"}

    async def li_429_handler(method, url, **kwargs):
        return httpx.Response(429, json={"message": "Throttle limit hit with Bearer ig-live-access-secret"})

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.LINKEDIN_CLIENT_ID", "li-cid-1"), patch(
        "app.core.config.settings.LINKEDIN_CLIENT_SECRET", "li-sec-1"
    ), patch(
        "app.services.publishing_service.get_db_cursor", fake_cursor
    ), patch(
        "app.services.publishing_service.write_audit_log"
    ), patch(
        "app.services.publishing_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(li_429_handler, **kw),
    ):
        r429 = client.post(
            "/api/v1/posts/post-p4-1/publish",
            headers={"Authorization": "Bearer dummy"},
        )
        assert r429.status_code == 429
        assert "ig-live-access-secret" not in r429.json()["detail"]
        assert post_state["status"] == "failed"


def test_phase4_rbac_controls_and_dispatch_due_auth():
    member_ctx = _ctx(role="startup_member", user_id="55555555-5555-4555-8555-555555555555")
    with patch("app.api.deps.verify_neon_auth_token", return_value=member_ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=member_ctx
    ):
        assert (
            client.post(
                "/api/v1/social/accounts/instagram/sync",
                headers={"Authorization": "Bearer dummy"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v1/social/dispatch-due",
                headers={"Authorization": "Bearer dummy"},
            ).status_code
            == 403
        )

    assert client.post("/api/v1/social/dispatch-due").status_code == 401
    assert client.get("/api/v1/social/publish-jobs").status_code == 401

    with patch("app.core.config.settings.PUBLISH_CRON_SECRET", "cron-super-secret"), patch(
        "app.api.v1.endpoints.social.dispatch_due_scheduled_posts",
        return_value={"processed": 1, "succeeded": 1, "failed": 0, "skippedSetup": 0, "results": []},
    ):
        cron_res = client.post(
            "/api/v1/social/dispatch-due",
            headers={"X-Cron-Secret": "cron-super-secret"},
        )
        assert cron_res.status_code == 200
        assert cron_res.json()["succeeded"] == 1


def test_phase4_auto_refresh_twitter_facebook_and_admin_pause():
    ctx = _ctx()
    post_state = {
        "id": "post-p4-tw",
        "startup_id": ctx.startup_id,
        "title": "X Launch",
        "platform": "twitter",
        "status": "scheduled",
        "caption": "Hello world from DesiQo!",
        "scheduled_for": "Nov 29, 2026, 09:00 AM",
        "image_url": None,
        "storage_key": None,
        "hashtags": ["#Launch"],
        "campaign": "Launch",
        "post_version": "V1",
        "external_post_id": None,
        "external_post_url": None,
        "publish_error": None,
        "publish_attempts": 0,
    }
    # Expired access token + valid refresh token -> triggers automatic refresh!
    acct_state = {
        "id": f"soc-{ctx.startup_id}-twitter",
        "startup_id": ctx.startup_id,
        "platform": "twitter",
        "connection_status": "connected",
        "token_health": "Active",
        "access_token_encrypted": encrypt_secret("expired-x-tok"),
        "refresh_token_encrypted": encrypt_secret("valid-x-refresh"),
        "token_expires_at": dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=5),
        "metadata": {"x_user_id": "112233"},
        "published_count": 0,
    }
    global_paused = {"flag": False}

    class _TwCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = sql
            self.last_params = params or ()
            if "UPDATE public.social_accounts" in sql and "access_token_encrypted" in sql:
                acct_state["access_token_encrypted"] = params[0]
                acct_state["refresh_token_encrypted"] = params[1]
                acct_state["token_expires_at"] = params[2]
            elif "UPDATE public.desiqo_posts" in sql and "status = 'published'" in sql:
                post_state["status"] = "published"
                post_state["external_post_id"] = params[0]
                post_state["external_post_url"] = params[1]

        def fetchone(self):
            s = self.last_sql
            if "FROM public.desiqo_posts" in s:
                return dict(post_state)
            if "FROM public.startups" in s:
                return {"status": "Active"}
            if "FROM public.platform_settings" in s:
                return {
                    "global_publishing_active": not global_paused["flag"],
                    "platform_channels_active": {"twitter": True},
                }
            if "FROM public.startup_settings" in s:
                return {"agents_state": {"publishing-scheduling": True}}
            if "FROM public.social_accounts" in s or "UPDATE public.social_accounts" in s:
                return dict(acct_state)
            if "UPDATE public.desiqo_posts" in s:
                return dict(post_state)
            if "UPDATE public.publish_jobs" in s:
                return {"id": "job-tw-1", "post_id": post_state["id"], "startup_id": ctx.startup_id, "platform": "twitter", "status": "succeeded"}
            return None

    @contextmanager
    def fake_cursor(commit=False):
        yield _TwCursor()

    async def tw_handler(method, url, **kwargs):
        if "oauth2/token" in url:
            return httpx.Response(
                200,
                json={"access_token": "fresh-x-access", "refresh_token": "fresh-x-refresh", "expires_in": 7200},
            )
        assert kwargs.get("headers", {}).get("Authorization") == "Bearer fresh-x-access"
        return httpx.Response(200, json={"data": {"id": "1888999000"}})

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.X_CLIENT_ID", "x-cid"), patch(
        "app.core.config.settings.X_CLIENT_SECRET", "x-csec"
    ), patch(
        "app.services.publishing_service.get_db_cursor", fake_cursor
    ), patch(
        "app.services.publishing_service.write_audit_log"
    ), patch(
        "app.services.publishing_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(tw_handler, **kw),
    ):
        res = client.post(
            "/api/v1/posts/post-p4-tw/publish",
            headers={"Authorization": "Bearer dummy"},
        )
        assert res.status_code == 200
        assert res.json()["published"] is True
        assert res.json()["externalPostId"] == "1888999000"
        assert decrypt_secret(acct_state["access_token_encrypted"]) == "fresh-x-access"

        # Now verify global publishing circuit breaker blocks new publish with 403
        post_state["status"] = "approved"
        post_state["external_post_id"] = None
        global_paused["flag"] = True
        paused_res = client.post(
            "/api/v1/posts/post-p4-tw/publish",
            headers={"Authorization": "Bearer dummy"},
        )
        assert paused_res.status_code == 403


def test_phase4_facebook_create_and_publish_and_expired_oauth_handling():
    assert client.post("/api/v1/social/facebook/posts", json={"caption": "Hi"}).status_code == 401

    ctx = _ctx()
    stored_posts = {}
    stored_jobs = {}
    acct_state = {
        "id": f"soc-{ctx.startup_id}-facebook",
        "startup_id": ctx.startup_id,
        "platform": "facebook",
        "connection_status": "connected",
        "token_health": "Active",
        "access_token_encrypted": encrypt_secret("fb-user-secret-123"),
        "refresh_token_encrypted": None,
        "token_expires_at": dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=30),
        "metadata": {
            "page_id": "1525656243961888",
            "page_name": "DesiQo",
            "page_access_token_encrypted": encrypt_secret("fb-page-secret-999"),
        },
        "published_count": 0,
    }

    class _FbCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = sql
            self.last_params = params or ()
            if "INSERT INTO public.desiqo_posts" in sql:
                pid = params[0]
                stored_posts[pid] = {
                    "id": pid,
                    "startup_id": params[1],
                    "title": params[2],
                    "platform": params[3],
                    "status": params[4],
                    "caption": params[5],
                    "scheduled_for": params[6],
                    "scheduled_at": params[7],
                    "timezone": params[8],
                    "image_url": params[9],
                    "storage_key": params[10],
                    "ai_generation_id": params[11],
                    "hashtags": json.loads(params[12]),
                    "metadata": json.loads(params[13]),
                    "campaign": params[14],
                    "post_version": params[15],
                    "external_post_id": None,
                    "external_post_url": None,
                    "publish_error": None,
                    "publish_attempts": 0,
                }
            elif "INSERT INTO public.publish_jobs" in sql:
                jid = params[0]
                stored_jobs[jid] = {
                    "id": jid,
                    "post_id": params[1],
                    "startup_id": params[2],
                    "platform": params[3],
                    "trigger_source": params[4],
                    "status": "running",
                    "retry_count": params[6],
                }
            elif "UPDATE public.desiqo_posts" in sql and "status = 'published'" in sql:
                pid = params[3]
                stored_posts[pid]["status"] = "published"
                stored_posts[pid]["external_post_id"] = params[0]
                stored_posts[pid]["external_post_url"] = params[1]
                stored_posts[pid]["publish_error"] = None
                stored_posts[pid]["publish_attempts"] += 1
            elif "UPDATE public.desiqo_posts" in sql and "status = 'failed'" in sql:
                pid = params[2]
                stored_posts[pid]["status"] = "failed"
                stored_posts[pid]["publish_error"] = params[0]
                stored_posts[pid]["publish_attempts"] += 1
            elif "UPDATE public.social_accounts" in sql and "connection_status = 'expired'" in sql:
                acct_state["connection_status"] = "expired"
                acct_state["token_health"] = "Expired"
                acct_state["last_error"] = params[0]
            elif "UPDATE public.publish_jobs" in sql and "status = 'succeeded'" in sql:
                jid = params[4]
                stored_jobs[jid].update(
                    status="succeeded",
                    external_post_id=params[0],
                    external_post_url=params[1],
                    http_status=200,
                    latency_ms=params[2],
                )
            elif "UPDATE public.publish_jobs" in sql and "status = 'failed'" in sql:
                jid = params[4]
                stored_jobs[jid].update(
                    status="failed",
                    http_status=params[0],
                    latency_ms=params[1],
                    error_message=params[3],
                )

        def fetchone(self):
            s = self.last_sql
            if "SELECT startup_id FROM public.desiqo_posts" in s:
                row = stored_posts.get(self.last_params[0])
                return {"startup_id": row["startup_id"]} if row else None
            if "INSERT INTO public.desiqo_posts" in s:
                return dict(stored_posts[self.last_params[0]])
            if "SELECT * FROM public.desiqo_posts" in s:
                row = stored_posts.get(self.last_params[0])
                return dict(row) if row else None
            if "FROM public.startups" in s:
                return {"status": "Active"}
            if "FROM public.platform_settings" in s:
                return {"global_publishing_active": True, "platform_channels_active": {"facebook": True}}
            if "FROM public.startup_settings" in s:
                return {"agents_state": {"publishing-scheduling": True}}
            if "FROM public.social_accounts" in s:
                return dict(acct_state)
            if "UPDATE public.desiqo_posts" in s:
                return dict(stored_posts[self.last_params[-2]])
            if "UPDATE public.publish_jobs" in s:
                return dict(stored_jobs[self.last_params[-1]])
            return None

    @contextmanager
    def fake_cursor(commit=False):
        yield _FbCursor()

    async def fb_success_handler(method, url, **kwargs):
        assert method == "POST"
        assert url == "https://graph.facebook.com/v20.0/1525656243961888/feed"
        assert kwargs["data"]["access_token"] == "fb-page-secret-999"
        assert "#DesiQo" in kwargs["data"]["message"]
        return httpx.Response(200, json={"id": "1525656243961888_987654321"})

    async def fb_expired_handler(method, url, **kwargs):
        return httpx.Response(
            400,
            json={
                "error": {
                    "message": "Error validating access token fb-page-secret-999: Session has expired.",
                    "type": "OAuthException",
                    "code": 190,
                    "error_subcode": 463,
                }
            },
        )

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.META_APP_ID", "meta-app-1"), patch(
        "app.core.config.settings.META_APP_SECRET", "meta-sec-1"
    ), patch("app.api.v1.endpoints.posts.get_db_cursor", fake_cursor), patch(
        "app.api.v1.endpoints.posts.write_audit_log"
    ), patch("app.services.publishing_service.get_db_cursor", fake_cursor), patch(
        "app.services.publishing_service.write_audit_log"
    ), patch(
        "app.services.publishing_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(fb_success_handler, **kw),
    ):
        # Reject cross-tenant storageKey
        bad_key_res = client.post(
            "/api/v1/social/facebook/posts",
            headers={"Authorization": "Bearer dummy"},
            json={"caption": "Hi", "storageKey": "DSQ-STARTUP-OTHER/file.png"},
        )
        assert bad_key_res.status_code == 403

        res = client.post(
            "/api/v1/social/facebook/posts",
            headers={"Authorization": "Bearer dummy"},
            json={
                "title": "DesiQo FB Launch",
                "caption": "Launching live Facebook publishing.",
                "hashtags": ["DesiQo"],
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["published"] is True
        assert body["platform"] == "facebook"
        assert body["externalPostId"] == "1525656243961888_987654321"
        assert body["job"]["status"] == "succeeded"
        assert "fb-page-secret-999" not in json.dumps(body)
        assert "fb-user-secret-123" not in json.dumps(body)

    # Verify Graph API 400 OAuthException code 190 marks account expired & records failed job
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.META_APP_ID", "meta-app-1"), patch(
        "app.core.config.settings.META_APP_SECRET", "meta-sec-1"
    ), patch("app.api.v1.endpoints.posts.get_db_cursor", fake_cursor), patch(
        "app.api.v1.endpoints.posts.write_audit_log"
    ), patch("app.services.publishing_service.get_db_cursor", fake_cursor), patch(
        "app.services.publishing_service.write_audit_log"
    ), patch(
        "app.services.publishing_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(fb_expired_handler, **kw),
    ):
        err_res = client.post(
            "/api/v1/social/facebook/posts",
            headers={"Authorization": "Bearer dummy"},
            json={"title": "Expired Token Test", "caption": "Should fail safely."},
        )
        assert err_res.status_code == 502
        assert "fb-page-secret-999" not in err_res.text
        assert acct_state["connection_status"] == "expired"
        assert acct_state["token_health"] == "Expired"
        failed_jobs = [j for j in stored_jobs.values() if j["status"] == "failed"]
        assert len(failed_jobs) == 1
        assert failed_jobs[0]["http_status"] == 400


def test_phase4_instagram_refresh_fb_exchange_and_oauth_state_validation():
    ctx = _ctx()
    stored_states = {}
    acct_state = {
        "id": f"soc-{ctx.startup_id}-instagram",
        "startup_id": ctx.startup_id,
        "platform": "instagram",
        "account_name": "DesiQo IG",
        "account_handle": "@desiqo_ig",
        "external_account_id": "17841400099",
        "connection_status": "connected",
        "token_health": "Active",
        "followers_count": 320,
        "published_count": 2,
        "access_token_encrypted": encrypt_secret("ig-short-tok-1"),
        "refresh_token_encrypted": None,
        "token_expires_at": dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=30),
        "last_error": None,
        "last_synced_at": dt.datetime.now(dt.timezone.utc),
        "scopes": ["instagram_basic", "instagram_content_publish", "pages_show_list"],
        "metadata": {"ig_user_id": "17841400099", "page_id": "1525656243961888", "page_name": "DesiQo"},
    }
    mode = {"refresh_ok": True}

    class _IgCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = sql
            self.last_params = params or ()
            if "DELETE FROM public.oauth_states WHERE expires_at < NOW()" in sql:
                now = dt.datetime.now(dt.timezone.utc)
                for k in [k for k, v in stored_states.items() if v["expires_at"] < now]:
                    stored_states.pop(k, None)
            elif "INSERT INTO public.oauth_states" in sql:
                stored_states[params[0]] = {
                    "state": params[0],
                    "startup_id": params[1],
                    "user_id": params[2],
                    "platform": params[3],
                    "action": params[4],
                    "code_verifier": params[5],
                    "redirect_after": params[6],
                    "expires_at": params[7],
                }
            elif "UPDATE public.social_accounts" in sql and "access_token_encrypted = %s" in sql:
                acct_state["access_token_encrypted"] = params[0]
                if params[1] is not None:
                    acct_state["refresh_token_encrypted"] = params[1]
                acct_state["token_expires_at"] = params[2]
                acct_state["connection_status"] = "connected"
                acct_state["token_health"] = "Active"
                acct_state["last_error"] = None
            elif "UPDATE public.social_accounts" in sql and "connection_status = 'expired'" in sql:
                acct_state["connection_status"] = "expired"
                acct_state["token_health"] = "Expired"
                acct_state["last_error"] = params[0]
            elif "INSERT INTO public.social_accounts" in sql:
                acct_state["account_name"] = params[3]
                acct_state["account_handle"] = params[4]
                acct_state["external_account_id"] = params[5]
                acct_state["followers_count"] = params[6]
                acct_state["access_token_encrypted"] = params[7]
                acct_state["token_expires_at"] = params[9]
                acct_state["scopes"] = json.loads(params[10])
                acct_state["metadata"].update(json.loads(params[11]))
                acct_state["connection_status"] = "connected"
                acct_state["token_health"] = "Active"

        def fetchone(self):
            s = self.last_sql
            if "FROM public.social_accounts" in s or (
                "UPDATE public.social_accounts" in s and "RETURNING *" in s
            ):
                return dict(acct_state)
            if "DELETE FROM public.oauth_states WHERE state = %s" in s:
                return stored_states.pop(self.last_params[0], None)
            return None

    @contextmanager
    def fake_cursor(commit=False):
        yield _IgCursor()

    async def meta_handler(method, url, **kwargs):
        if url == "https://graph.facebook.com/v20.0/oauth/access_token":
            if method == "GET" and kwargs.get("params", {}).get("grant_type") == "fb_exchange_token":
                if not mode["refresh_ok"]:
                    return httpx.Response(400, json={"error": {"message": "Session expired", "code": 190}})
                return httpx.Response(
                    200,
                    json={"access_token": "ig-long-lived-tok-60d", "token_type": "bearer", "expires_in": 5184000},
                )
            return httpx.Response(
                200,
                json={"access_token": "ig-short-from-code", "token_type": "bearer", "expires_in": 3600},
            )
        if url.startswith("https://graph.facebook.com/v20.0/me?"):
            return httpx.Response(200, json={"id": "fb-user-1", "name": "DesiQo Owner"})
        if url == "https://graph.facebook.com/v20.0/me/accounts":
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "id": "1525656243961888",
                            "name": "DesiQo",
                            "access_token": "fb-page-tok-1",
                            "instagram_business_account": {
                                "id": "17841400099",
                                "username": "desiqo_ig_live",
                                "followers_count": 480,
                            },
                        }
                    ]
                },
            )
        return httpx.Response(404, json={})

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.core.config.settings.META_APP_ID", "meta-app-1"), patch(
        "app.core.config.settings.META_APP_SECRET", "meta-sec-1"
    ), patch("app.api.v1.endpoints.social.get_db_cursor", fake_cursor), patch(
        "app.api.v1.endpoints.social.write_audit_log"
    ), patch("app.services.publishing_service.get_db_cursor", fake_cursor), patch(
        "app.services.publishing_service.write_audit_log"
    ), patch(
        "app.api.v1.endpoints.social.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(meta_handler, **kw),
    ), patch(
        "app.services.publishing_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(meta_handler, **kw),
    ):
        # 1. Server-side fb_exchange_token refresh succeeds in-place without OAuth redirect
        ref_res = client.post(
            "/api/v1/social/oauth/instagram/refresh",
            headers={"Authorization": "Bearer dummy"},
        )
        assert ref_res.status_code == 200
        ref_body = ref_res.json()
        assert ref_body["ok"] is True
        assert ref_body["refreshed"] is True
        assert decrypt_secret(acct_state["access_token_encrypted"]) == "ig-long-lived-tok-60d"
        assert len(stored_states) == 0

        # 2. Missing state in callback is rejected cleanly
        miss_res = client.get("/api/v1/social/oauth/instagram/callback?code=abc", follow_redirects=False)
        assert miss_res.status_code == 307
        assert "reason=missing_state" in miss_res.headers["location"]

        # 3. Upstream error without state preserves sanitized upstream error reason
        err_res = client.get("/api/v1/social/oauth/instagram/callback?error=access_denied", follow_redirects=False)
        assert err_res.status_code == 307
        assert "reason=access_denied" in err_res.headers["location"]

        # 4. Expired Meta token falls back cleanly to Facebook Login OAuth with persisted state
        mode["refresh_ok"] = False
        reauth_res = client.post(
            "/api/v1/social/oauth/instagram/refresh",
            headers={"Authorization": "Bearer dummy"},
        )
        assert reauth_res.status_code == 200
        reauth_body = reauth_res.json()
        assert reauth_body["ok"] is False
        assert reauth_body["reauthRequired"] is True
        assert reauth_body["authorizationUrl"].startswith("https://www.facebook.com/v20.0/dialog/oauth?")
        assert len(stored_states) == 1
        state_val = list(stored_states.keys())[0]
        assert f"state={state_val}" in reauth_body["authorizationUrl"]

        # 5. Callback consumes state, upgrades token via fb_exchange_token, and rejects state replay
        mode["refresh_ok"] = True
        cb_res = client.get(
            f"/api/v1/social/oauth/instagram/callback?code=meta-code-1&state={state_val}",
            follow_redirects=False,
        )
        assert cb_res.status_code == 307
        assert "oauth=success&platform=instagram" in cb_res.headers["location"]
        assert decrypt_secret(acct_state["access_token_encrypted"]) == "ig-long-lived-tok-60d"
        assert acct_state["account_handle"] == "@desiqo_ig_live"
        assert len(stored_states) == 0

        replay_res = client.get(
            f"/api/v1/social/oauth/instagram/callback?code=meta-code-1&state={state_val}",
            follow_redirects=False,
        )
        assert replay_res.status_code == 307
        assert "reason=invalid_state" in replay_res.headers["location"]
