from fastapi.testclient import TestClient
from app.core.config import Settings
from app.main import app

client = TestClient(app)
VERCEL_FRONTEND_ORIGIN = "https://desi-qo-kss-project.vercel.app"


def test_root():
    response = client.get("/")
    assert response.status_code == 200
    assert "DesiQo API" in response.json()["message"]


def test_health():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_cors_settings_defaults_and_parsing(monkeypatch):
    monkeypatch.delenv("BACKEND_CORS_ORIGINS", raising=False)
    defaults = Settings(_env_file=None).BACKEND_CORS_ORIGINS
    assert "http://localhost:3000" in defaults
    assert "http://localhost:3004" in defaults
    assert VERCEL_FRONTEND_ORIGIN in defaults
    assert "*" not in defaults

    csv_origins = Settings(
        _env_file=None,
        BACKEND_CORS_ORIGINS=f"http://localhost:3000/, {VERCEL_FRONTEND_ORIGIN}/",
    ).BACKEND_CORS_ORIGINS
    assert csv_origins == ["http://localhost:3000", VERCEL_FRONTEND_ORIGIN]

    json_origins = Settings(
        _env_file=None,
        BACKEND_CORS_ORIGINS=f'["http://localhost:3004","{VERCEL_FRONTEND_ORIGIN}/"]',
    ).BACKEND_CORS_ORIGINS
    assert json_origins == ["http://localhost:3004", VERCEL_FRONTEND_ORIGIN]


def test_cors_health_allowed_origins():
    for origin in (
        "http://localhost:3000",
        "http://localhost:3004",
        VERCEL_FRONTEND_ORIGIN,
    ):
        preflight = client.options(
            "/api/v1/health",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == origin
        assert preflight.headers.get("access-control-allow-credentials") == "true"

        response = client.get("/api/v1/health", headers={"Origin": origin})
        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == origin
        assert response.headers.get("access-control-allow-credentials") == "true"


def test_cors_auth_endpoint_allowed_origin():
    preflight = client.options(
        "/api/v1/auth/me",
        headers={
            "Origin": VERCEL_FRONTEND_ORIGIN,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == VERCEL_FRONTEND_ORIGIN
    assert preflight.headers.get("access-control-allow-credentials") == "true"
    allowed_headers = preflight.headers.get("access-control-allow-headers", "").lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers

    response = client.get("/api/v1/auth/me", headers={"Origin": VERCEL_FRONTEND_ORIGIN})
    assert response.status_code == 401
    assert response.headers.get("access-control-allow-origin") == VERCEL_FRONTEND_ORIGIN
    assert response.headers.get("access-control-allow-credentials") == "true"


def test_cors_disallowed_origin_rejected():
    disallowed_origin = "https://untrusted.example.com"
    for path in ("/api/v1/health", "/api/v1/auth/me"):
        preflight = client.options(
            path,
            headers={
                "Origin": disallowed_origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        assert preflight.status_code == 400
        assert "access-control-allow-origin" not in preflight.headers

        response = client.get(path, headers={"Origin": disallowed_origin})
        expected_status = 200 if path.endswith("/health") else 401
        assert response.status_code == expected_status
        assert "access-control-allow-origin" not in response.headers
