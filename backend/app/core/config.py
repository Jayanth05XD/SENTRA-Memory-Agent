from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "SENTRA API"
    app_env: str = "development"
    debug: bool = True
    api_v1_prefix: str = "/api/v1"

    database_url: str = ""

    telegram_bot_token: str = ""
    telegram_chat_ids: str = ""
    app_key: str = ""
    live_seconds: int = 3600

    jwt_secret_key: str = ""
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    hindsight_api_key: str = ""
    hindsight_base_url: str = "https://api.hindsight.ai"
    hindsight_bank_id: str = "sentra-safety"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()
