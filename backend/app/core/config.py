from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Auralis Music API"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Security & JWT
    JWT_SECRET_KEY: str = "dev-insecure-change-me-in-production-min-32-chars"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    ACCESS_COOKIE_NAME: str = "auralis_session"
    CSRF_COOKIE_NAME: str = "auralis_csrf"
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: str | None = None
    CSRF_SECRET_KEY: str = "dev-csrf-change-me-in-production"

    # MongoDB
    MONGODB_URI: str = ""
    MONGODB_DB_NAME: str = "music_streaming"

    # Google Drive API v3
    GOOGLE_APPLICATION_CREDENTIALS: str = ""
    GOOGLE_SERVICE_ACCOUNT_JSON_B64: str = ""
    GDRIVE_ROOT_FOLDER_ID: str = ""

    # Upload & rate limits
    MAX_AUDIO_UPLOAD_MB: int = 50
    MAX_IMAGE_UPLOAD_MB: int = 10
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 120
    AUTH_RATE_LIMIT_PER_MINUTE: int = 20

    # Password reset / email
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@auralis.app"
    FRONTEND_URL: str = "http://localhost:5173"

    @property
    def allowed_origins_list(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @property
    def max_audio_bytes(self) -> int:
        return self.MAX_AUDIO_UPLOAD_MB * 1024 * 1024

    @property
    def max_image_bytes(self) -> int:
        return self.MAX_IMAGE_UPLOAD_MB * 1024 * 1024

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
