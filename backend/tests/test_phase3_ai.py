import base64
import json
from contextlib import contextmanager
from datetime import datetime, timezone
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient

from app.core.security import VerifiedJwtUser
from app.main import app
from app.services.ai_service import sanitize_ai_error
from app.services.tenancy_service import ServerAuthContext

client = TestClient(app)

TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=="
)


def _ctx(startup_id="DSQ-STARTUP-AAAA1111", role="startup_owner", user_id="11111111-1111-4111-8111-111111111111"):
    return ServerAuthContext(
        user=VerifiedJwtUser(id=user_id, email="founder@craft.example.com", name="Craft Founder"),
        role=role,
        is_platform_admin=False,
        startup_id=startup_id,
        member_role=role if role in ("startup_owner", "startup_member") else "startup_owner",
    )


class _FakeAsyncClient:
    def __init__(self, handler, timeout=45.0):
        self.handler = handler
        self.timeout = timeout

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, url, **kwargs):
        return await self.handler("POST", url, **kwargs)

    async def get(self, url, **kwargs):
        return await self.handler("GET", url, **kwargs)


def test_phase3_missing_credentials_returns_setup_required():
    ctx = _ctx()
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.services.ai_service.settings.GEMINI_API_KEY", ""), patch(
        "app.services.ai_service.settings.OPENAI_API_KEY", ""
    ), patch(
        "app.services.ai_service.settings.NEON_AI_GATEWAY_TOKEN", ""
    ):
        res = client.post(
            "/api/v1/ai/generate",
            headers={"Authorization": "Bearer dummy"},
            json={"topic": "Festive Launch", "platform": "linkedin", "mode": "full"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["ok"] is False
        assert body["setupRequired"] is True
        assert "GEMINI_API_KEY" in body["missingEnvVars"]
        assert "OPENAI_API_KEY" in body["missingEnvVars"]
        assert body["contextSnapshot"]["platform"] == "linkedin"
        assert "generation" not in body


def test_phase3_sanitize_ai_error_never_leaks_keys():
    with patch("app.services.ai_service.settings.GEMINI_API_KEY", "AIzaSecretGeminiKey999"), patch(
        "app.services.ai_service.settings.OPENAI_API_KEY", "sk-secret-openai-888"
    ):
        leaked = "Error calling https://api.example.com?key=AIzaSecretGeminiKey999 Authorization: Bearer sk-secret-openai-888"
        cleaned = sanitize_ai_error(leaked)
        assert "AIzaSecretGeminiKey999" not in cleaned
        assert "sk-secret-openai-888" not in cleaned
        assert "[REDACTED]" in cleaned


def test_phase3_invalid_api_key_returns_sanitized_502_and_logs_failed_run():
    ctx = _ctx()
    secret_key = "AIzaTestInvalidKey12345"

    async def fake_handler(method, url, **kwargs):
        return httpx.Response(
            403,
            json={"error": {"message": f"API key not valid for ?key={secret_key}"}},
        )

    recorded_failures = []
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.services.ai_service.settings.GEMINI_API_KEY", secret_key), patch(
        "app.services.ai_service.settings.OPENAI_API_KEY", ""
    ), patch(
        "app.services.ai_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(fake_handler, **kw),
    ), patch(
        "app.api.v1.endpoints.ai._record_failed_generation",
        side_effect=lambda **kw: recorded_failures.append(kw),
    ):
        res = client.post(
            "/api/v1/ai/generate",
            headers={"Authorization": "Bearer dummy"},
            json={"topic": "Invalid Key Test", "platform": "instagram", "provider": "gemini"},
        )
        assert res.status_code == 502
        detail = res.json()["detail"]
        assert "authentication failed" in detail.lower()
        assert secret_key not in detail
        assert len(recorded_failures) == 1
        assert recorded_failures[0]["provider"] == "gemini"


def test_phase3_rate_limit_and_timeout_handling():
    ctx = _ctx()

    async def rate_limited_handler(method, url, **kwargs):
        return httpx.Response(429, json={"error": {"message": "Rate limit exceeded"}})

    async def timeout_handler(method, url, **kwargs):
        raise httpx.ReadTimeout("Upstream read timed out")

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.services.ai_service.settings.OPENAI_API_KEY", "sk-test-valid"), patch(
        "app.services.ai_service.settings.GEMINI_API_KEY", ""
    ), patch("app.api.v1.endpoints.ai._record_failed_generation"):
        with patch(
            "app.services.ai_service.httpx.AsyncClient",
            side_effect=lambda **kw: _FakeAsyncClient(rate_limited_handler, **kw),
        ):
            r429 = client.post(
                "/api/v1/ai/generate",
                headers={"Authorization": "Bearer dummy"},
                json={"topic": "Rate Limit Test", "provider": "openai"},
            )
            assert r429.status_code == 429

        with patch(
            "app.services.ai_service.httpx.AsyncClient",
            side_effect=lambda **kw: _FakeAsyncClient(timeout_handler, **kw),
        ):
            r504 = client.post(
                "/api/v1/ai/generate",
                headers={"Authorization": "Bearer dummy"},
                json={"topic": "Timeout Test", "provider": "openai"},
            )
            assert r504.status_code == 504


def test_phase3_gemini_generation_uploads_s3_persists_db_and_creates_draft():
    ctx = _ctx()
    img_b64 = base64.b64encode(TINY_PNG).decode("ascii")

    async def gemini_handler(method, url, **kwargs):
        if "gemini-2.5-flash" in url:
            return httpx.Response(
                200,
                json={
                    "usageMetadata": {"promptTokenCount": 120, "candidatesTokenCount": 65},
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "text": json.dumps(
                                            {
                                                "caption": "Handcrafted festive collection for bright celebrations.",
                                                "hashtags": ["#CraftStudio", "#DiwaliLaunch", "#DesiQo"],
                                                "headline": "Festive Artisans",
                                                "subheadline": "Curated handmade pieces",
                                            }
                                        )
                                    }
                                ]
                            }
                        }
                    ],
                },
            )
        return httpx.Response(
            200,
            json={
                "usageMetadata": {"promptTokenCount": 40, "candidatesTokenCount": 250},
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {"inlineData": {"mimeType": "image/png", "data": img_b64}}
                            ]
                        }
                    }
                ],
            },
        )

    executed_queries = []
    uploaded_objects = []
    now = datetime.now(timezone.utc)

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = sql
            self.last_params = params or ()
            executed_queries.append((sql.strip(), params))

        def fetchone(self):
            sql = self.last_sql
            if "FROM public.desiqo_profiles" in sql:
                return {
                    "company_name": "Craft House India",
                    "industry": "Handmade Decor",
                    "city": "Jaipur",
                    "country": "India",
                    "brand_colors": ["#590907", "#D99B26"],
                    "content_tone": "Warm & artisanal",
                    "target_audience": "Home & festive shoppers",
                }
            if "FROM public.event_calendar_items" in sql:
                return None
            if "FROM public.platform_settings" in sql:
                return {"active_ai_model": "Gemini 2.5 Pro", "ai_agents_active": {}, "startup_daily_token_limit": 1000000}
            if "AS used_today" in sql:
                return {"used_today": 100}
            if "INSERT INTO public.ai_generations" in sql:
                return {
                    "id": self.last_params[0],
                    "startup_id": ctx.startup_id,
                    "event_id": None,
                    "agent_id": "content-agent",
                    "provider": "gemini",
                    "model_name": self.last_params[5],
                    "title": self.last_params[6],
                    "platform": "instagram",
                    "generation_mode": "full",
                    "prompt": self.last_params[9],
                    "visual_prompt": self.last_params[10],
                    "generated_caption": self.last_params[11],
                    "generated_hashtags": json.loads(self.last_params[12]),
                    "image_url": self.last_params[13],
                    "storage_key": self.last_params[14],
                    "status": "completed",
                    "input_tokens": self.last_params[15],
                    "output_tokens": self.last_params[16],
                    "total_tokens": self.last_params[17],
                    "estimated_cost_usd": self.last_params[18],
                    "latency_ms": self.last_params[19],
                    "metadata": json.loads(self.last_params[20]),
                    "created_at": now,
                }
            return None

    @contextmanager
    def fake_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.services.ai_service.settings.GEMINI_API_KEY", "AIzaFakeValidForTest"), patch(
        "app.services.ai_service.settings.OPENAI_API_KEY", ""
    ), patch(
        "app.services.ai_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(gemini_handler, **kw),
    ), patch(
        "app.api.v1.endpoints.ai.upload_object",
        side_effect=lambda key, data, mime: uploaded_objects.append((key, len(data), mime)),
    ), patch(
        "app.api.v1.endpoints.ai.presign_get_url",
        side_effect=lambda key, expires_in=3600: f"https://s3.test/{key}",
    ), patch(
        "app.api.v1.endpoints.ai.get_db_cursor", fake_cursor
    ), patch(
        "app.api.v1.endpoints.ai.write_audit_log"
    ):
        res = client.post(
            "/api/v1/ai/generate",
            headers={"Authorization": "Bearer dummy"},
            json={
                "topic": "Diwali Artisanal Collection",
                "platform": "instagram",
                "mode": "full",
                "provider": "gemini",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["ok"] is True
        assert data["setupRequired"] is False
        gen = data["generation"]
        assert gen["provider"] == "gemini"
        assert gen["caption"] == "Handcrafted festive collection for bright celebrations."
        assert "#CraftStudio" in gen["hashtags"]
        assert gen["imageUrl"].startswith("https://s3.test/DSQ-STARTUP-AAAA1111/")
        assert gen["totalTokens"] == 475
        assert gen["estimatedCostUsd"] > 0.03
        assert len(uploaded_objects) == 1
        assert any("INSERT INTO public.desiqo_media_assets" in q[0] for q in executed_queries)


def test_phase3_openai_image_and_copy_generation():
    ctx = _ctx()
    img_b64 = base64.b64encode(TINY_PNG).decode("ascii")

    async def openai_handler(method, url, **kwargs):
        if "/chat/completions" in url:
            return httpx.Response(
                200,
                json={
                    "usage": {"prompt_tokens": 90, "completion_tokens": 45},
                    "choices": [
                        {
                            "message": {
                                "content": json.dumps(
                                    {
                                        "caption": "Built for modern teams on LinkedIn.",
                                        "hashtags": ["#B2B", "#Innovation", "#Startup"],
                                        "headline": "Scale Smarter",
                                        "subheadline": "AI workflow automation",
                                    }
                                )
                            }
                        }
                    ],
                },
            )
        return httpx.Response(200, json={"data": [{"b64_json": img_b64}]})

    now = datetime.now(timezone.utc)

    class _FakeCursor:
        def __init__(self):
            self.last_sql = ""
            self.last_params = ()

        def execute(self, sql, params=None):
            self.last_sql = sql
            self.last_params = params or ()

        def fetchone(self):
            if "FROM public.desiqo_profiles" in self.last_sql:
                return {"company_name": "SaaS Craft", "industry": "SaaS"}
            if "FROM public.platform_settings" in self.last_sql:
                return {"active_ai_model": "gpt-image-1", "ai_agents_active": {}, "startup_daily_token_limit": 1000000}
            if "AS used_today" in self.last_sql:
                return {"used_today": 0}
            if "INSERT INTO public.ai_generations" in self.last_sql:
                return {
                    "id": self.last_params[0],
                    "startup_id": ctx.startup_id,
                    "event_id": None,
                    "agent_id": "content-agent",
                    "provider": "openai",
                    "model_name": self.last_params[5],
                    "title": self.last_params[6],
                    "platform": "linkedin",
                    "generation_mode": "full",
                    "prompt": self.last_params[9],
                    "visual_prompt": self.last_params[10],
                    "generated_caption": self.last_params[11],
                    "generated_hashtags": json.loads(self.last_params[12]),
                    "image_url": self.last_params[13],
                    "storage_key": self.last_params[14],
                    "status": "completed",
                    "input_tokens": self.last_params[15],
                    "output_tokens": self.last_params[16],
                    "total_tokens": self.last_params[17],
                    "estimated_cost_usd": self.last_params[18],
                    "latency_ms": self.last_params[19],
                    "metadata": json.loads(self.last_params[20]),
                    "created_at": now,
                }
            return None

    @contextmanager
    def fake_cursor(commit=False):
        yield _FakeCursor()

    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx
    ), patch("app.services.ai_service.settings.OPENAI_API_KEY", "sk-test-openai-valid"), patch(
        "app.services.ai_service.settings.GEMINI_API_KEY", ""
    ), patch(
        "app.services.ai_service.httpx.AsyncClient",
        side_effect=lambda **kw: _FakeAsyncClient(openai_handler, **kw),
    ), patch("app.api.v1.endpoints.ai.upload_object"), patch(
        "app.api.v1.endpoints.ai.presign_get_url",
        side_effect=lambda key, expires_in=3600: f"https://s3.test/{key}",
    ), patch("app.api.v1.endpoints.ai.get_db_cursor", fake_cursor), patch(
        "app.api.v1.endpoints.ai.write_audit_log"
    ):
        res = client.post(
            "/api/v1/ai/generate",
            headers={"Authorization": "Bearer dummy"},
            json={"topic": "Q4 SaaS Launch", "platform": "linkedin", "provider": "openai"},
        )
        assert res.status_code == 200
        gen = res.json()["generation"]
        assert gen["provider"] == "openai"
        assert gen["platform"] == "linkedin"
        assert gen["totalTokens"] == 135
        assert gen["estimatedCostUsd"] >= 0.04


def test_phase3_cross_tenant_generation_and_member_rbac():
    ctx_b = _ctx(startup_id="DSQ-STARTUP-BBBB2222", role="startup_owner", user_id="22222222-2222-4222-8222-222222222222")
    ctx_member = _ctx(startup_id="DSQ-STARTUP-AAAA1111", role="startup_member", user_id="33333333-3333-4333-8333-333333333333")

    class _ForeignGenCursor:
        def execute(self, sql, params=None):
            pass

        def fetchone(self):
            return {"id": "aigen-foreign-1", "startup_id": "DSQ-STARTUP-AAAA1111", "storage_key": None}

    @contextmanager
    def foreign_cursor(commit=False):
        yield _ForeignGenCursor()

    # Tenant B trying to save Tenant A's AI generation as a draft -> 403
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx_b.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx_b
    ), patch("app.api.v1.endpoints.ai.get_db_cursor", foreign_cursor):
        res_draft = client.post(
            "/api/v1/ai/generations/aigen-foreign-1/draft",
            headers={"Authorization": "Bearer dummy"},
            json={"title": "Hijacked Draft"},
        )
        assert res_draft.status_code == 403

        res_del = client.delete(
            "/api/v1/ai/generations/aigen-foreign-1",
            headers={"Authorization": "Bearer dummy"},
        )
        assert res_del.status_code == 403

    # Tenant B trying to attach Tenant A's storageKey on POST /posts -> 403
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx_b.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx_b
    ):
        res_post_sk = client.post(
            "/api/v1/posts",
            headers={"Authorization": "Bearer dummy"},
            json={
                "title": "Spoofed Image",
                "platform": "instagram",
                "status": "draft",
                "storageKey": "DSQ-STARTUP-AAAA1111/ai-secret.png",
            },
        )
        assert res_post_sk.status_code == 403

    # startup_member trying to DELETE an AI generation -> 403 (owner required)
    with patch("app.api.deps.verify_neon_auth_token", return_value=ctx_member.user), patch(
        "app.api.deps.ensure_user_provisioned", return_value=ctx_member
    ):
        res_mem_del = client.delete(
            "/api/v1/ai/generations/aigen-own-1",
            headers={"Authorization": "Bearer dummy"},
        )
        assert res_mem_del.status_code == 403
