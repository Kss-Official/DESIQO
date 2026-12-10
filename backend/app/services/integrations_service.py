from typing import List
from app.core.config import settings


def _check_vars(required: List[str]) -> tuple[bool, List[str]]:
    missing = [var for var in required if not (getattr(settings, var, "") or "").strip()]
    return len(missing) == 0, missing


def get_integrations_status() -> List[dict]:
    gemini_ok, gemini_missing = _check_vars(["GEMINI_API_KEY"])
    openai_ok, openai_missing = _check_vars(["OPENAI_API_KEY"])
    gw_ok, gw_missing = _check_vars(
        ["NEON_AI_GATEWAY_TOKEN", "NEON_AI_GATEWAY_BASE_URL"]
    )
    meta_ok, meta_missing = _check_vars(["META_APP_ID", "META_APP_SECRET"])
    li_ok, li_missing = _check_vars(["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"])
    x_ok, x_missing = _check_vars(["X_CLIENT_ID", "X_CLIENT_SECRET"])
    gh_ok, gh_missing = _check_vars(["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"])

    return [
        {
            "id": "gemini",
            "label": "Google Gemini AI",
            "category": "ai",
            "configured": gemini_ok,
            "requiredEnvVars": ["GEMINI_API_KEY"],
            "missingEnvVars": gemini_missing,
            "setupMessage": (
                "Gemini API configured."
                if gemini_ok
                else "Setup required: Add GEMINI_API_KEY to enable Gemini image & copy generation."
            ),
        },
        {
            "id": "openai",
            "label": "OpenAI Generation",
            "category": "ai",
            "configured": openai_ok,
            "requiredEnvVars": ["OPENAI_API_KEY"],
            "missingEnvVars": openai_missing,
            "setupMessage": (
                "OpenAI API configured."
                if openai_ok
                else "Setup required: Add OPENAI_API_KEY to enable OpenAI image & copy generation."
            ),
        },
        {
            "id": "neon_ai_gateway",
            "label": "Neon AI Gateway",
            "category": "ai",
            "configured": gw_ok,
            "requiredEnvVars": ["NEON_AI_GATEWAY_TOKEN", "NEON_AI_GATEWAY_BASE_URL"],
            "missingEnvVars": gw_missing,
            "setupMessage": (
                "Neon AI Gateway configured."
                if gw_ok
                else "Setup required: Enable AI Gateway credentials in Neon when ready."
            ),
        },
        {
            "id": "instagram",
            "label": "Instagram OAuth",
            "category": "social",
            "configured": meta_ok,
            "requiredEnvVars": ["META_APP_ID", "META_APP_SECRET"],
            "missingEnvVars": meta_missing,
            "setupMessage": (
                "Meta App configured for Instagram OAuth."
                if meta_ok
                else "Setup required: Add META_APP_ID and META_APP_SECRET to connect Instagram."
            ),
        },
        {
            "id": "facebook",
            "label": "Facebook OAuth",
            "category": "social",
            "configured": meta_ok,
            "requiredEnvVars": ["META_APP_ID", "META_APP_SECRET"],
            "missingEnvVars": meta_missing,
            "setupMessage": (
                "Meta App configured for Facebook OAuth."
                if meta_ok
                else "Setup required: Add META_APP_ID and META_APP_SECRET to connect Facebook."
            ),
        },
        {
            "id": "linkedin",
            "label": "LinkedIn OAuth",
            "category": "social",
            "configured": li_ok,
            "requiredEnvVars": ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
            "missingEnvVars": li_missing,
            "setupMessage": (
                "LinkedIn OAuth configured."
                if li_ok
                else "Setup required: Add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET to connect LinkedIn."
            ),
        },
        {
            "id": "twitter",
            "label": "X (Twitter) OAuth",
            "category": "social",
            "configured": x_ok,
            "requiredEnvVars": ["X_CLIENT_ID", "X_CLIENT_SECRET"],
            "missingEnvVars": x_missing,
            "setupMessage": (
                "X OAuth configured."
                if x_ok
                else "Setup required: Add X_CLIENT_ID and X_CLIENT_SECRET to connect X."
            ),
        },
        {
            "id": "github",
            "label": "GitHub Auth",
            "category": "auth",
            "configured": gh_ok,
            "requiredEnvVars": ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
            "missingEnvVars": gh_missing,
            "setupMessage": (
                "GitHub OAuth configured."
                if gh_ok
                else "Setup required: Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Neon Auth / env."
            ),
        },
    ]
