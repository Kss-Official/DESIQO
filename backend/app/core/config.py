import json
from pathlib import Path
from typing import List, Set, Union
from urllib.parse import urlparse
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ENV_FILE = str(Path(__file__).resolve().parents[2] / ".env")


class Settings(BaseSettings):
    PROJECT_NAME: str = "DesiQo API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    BACKEND_CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "http://localhost:3004",
        "https://desi-qo-kss-project.vercel.app",
    ]

    DATABASE_URL: str = ""
    DATABASE_URL_UNPOOLED: str = ""
    NEON_BRANCH: str = ""
    NEON_BRANCH_ID: str = ""

    NEON_AUTH_BASE_URL: str = ""
    NEON_AUTH_JWKS_URL: str = ""
    DESIQO_ADMIN_EMAILS: str = ""

    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_ENDPOINT_URL_S3: str = ""
    AWS_REGION: str = "ap-southeast-1"
    NEON_BUCKET_UPLOADS: str = "uploads"

    FRONTEND_BASE_URL: str = "http://localhost:3004"
    API_PUBLIC_URL: str = "http://localhost:8000"
    OAUTH_TOKEN_ENCRYPTION_KEY: str = ""
    GEMINI_TEXT_MODEL: str = "gemini-2.5-flash"
    GEMINI_IMAGE_MODEL: str = "gemini-2.0-flash-exp-image-generation"
    OPENAI_TEXT_MODEL: str = "gpt-4o-mini"
    OPENAI_IMAGE_MODEL: str = "gpt-image-1"
    AI_REQUEST_TIMEOUT_SECONDS: float = 45.0
    SOCIAL_REQUEST_TIMEOUT_SECONDS: float = 30.0
    PUBLISH_SCHEDULER_ENABLED: bool = False
    PUBLISH_SCHEDULER_INTERVAL_SECONDS: int = 60
    PUBLISH_CRON_SECRET: str = ""

    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    NEON_AI_GATEWAY_TOKEN: str = ""
    NEON_AI_GATEWAY_BASE_URL: str = ""
    META_APP_ID: str = ""
    META_APP_SECRET: str = ""
    LINKEDIN_CLIENT_ID: str = ""
    LINKEDIN_CLIENT_SECRET: str = ""
    X_CLIENT_ID: str = ""
    X_CLIENT_SECRET: str = ""
    GITHUB_CLIENT_ID: str = ""
    GITHUB_CLIENT_SECRET: str = ""

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            raw = v.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    return [str(i).strip().rstrip("/") for i in parsed if str(i).strip()]
                return []
            return [i.strip().rstrip("/") for i in raw.split(",") if i.strip()]
        if isinstance(v, list):
            return [str(i).strip().rstrip("/") for i in v if str(i).strip()]
        return []

    @property
    def admin_email_allowlist(self) -> Set[str]:
        return {
            entry.strip().lower()
            for entry in (self.DESIQO_ADMIN_EMAILS or "").split(",")
            if entry.strip()
        }

    @property
    def neon_auth_issuer(self) -> str:
        if not self.NEON_AUTH_BASE_URL:
            return ""
        parsed = urlparse(self.NEON_AUTH_BASE_URL)
        return f"{parsed.scheme}://{parsed.netloc}" if parsed.netloc else ""

    @property
    def resolved_jwks_url(self) -> str:
        if self.NEON_AUTH_JWKS_URL:
            return self.NEON_AUTH_JWKS_URL
        if self.NEON_AUTH_BASE_URL:
            return f"{self.NEON_AUTH_BASE_URL.rstrip('/')}/.well-known/jwks.json"
        return ""

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=(_BACKEND_ENV_FILE, ".env"),
        extra="ignore",
    )


settings = Settings()
