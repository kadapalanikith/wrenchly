from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="WRENCHLY_", env_file=".env", extra="ignore")

    env: str = "development"
    database_url: str = "postgresql+pg8000://wrenchly:wrenchly_dev_only@127.0.0.1:5433/wrenchly"
    jwt_secret: str = Field(default="dev-insecure-secret-change-me-0123456789abcdef", min_length=32)
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    cors_origins: str = "http://localhost:8081"
    public_base_url: str = "http://localhost:8000"
    storage_dir: str = "./var/storage"

    stt_provider: str = "mock"  # none | mock
    extractor: str = "rules"  # rules | claude
    claude_model: str = "claude-haiku-5-5"
    voice_dev_transcripts: bool = True
    voice_daily_cap: int = 200
    voice_max_seconds: int = 90

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.env == "production"


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    if s.is_production and s.jwt_secret.startswith("dev-insecure"):
        raise RuntimeError("WRENCHLY_JWT_SECRET must be set in production")
    return s
