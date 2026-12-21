from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""          # from the GEMINI_API_KEY environment variable
    gemini_model: str = "gemini-3.1-flash-lite"
    inline_attempts: int = 3
    max_queue_attempts: int = 5
    db_path: str = "desiqo.db"

    # Agentic & TAD-001 workspace / automation settings
    workspace_id: str = "default"
    max_revisions: int = 2
    vision_critic_enabled: bool = True
    auto_watch_calendar: bool = False
    auto_watch_days: int = 14

    # Token encryption & publishing credentials (optional; dry-run when unset)
    token_encryption_key: str = ""
    linkedin_access_token: str = ""
    linkedin_org_urn: str = ""
    meta_access_token: str = ""
    instagram_business_account_id: str = ""
    public_base_url: str = ""


settings = Settings()
