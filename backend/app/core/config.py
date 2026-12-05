from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator
from typing import Optional

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        # .env.example also carries DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME for
        # deployment tooling; the app only reads DATABASE_URL, so ignore unknown keys
        # instead of refusing to start.
        extra="ignore"
    )

    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"
    APP_HOST: str = "127.0.0.1"
    APP_PORT: int = 8000
    FRONTEND_URL: str = "http://localhost:5173"

    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # PostgreSQL Database URL; supports SQLite fallback for local test suites
    DATABASE_URL: str = "sqlite:///./smart_ewaste_dev.db"

    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 10

    # v2 model is live; the v1 weights stay at ./ml/weights/ewaste_resnet18.pth for rollback
    MODEL_WEIGHTS_PATH: str = "./ml/weights/candidates/ewaste_resnet18_v2_candidate_best.pt"
    CONFIDENCE_THRESHOLD: float = 0.70

    # Flat incentive (₹) recorded for the collector when a customer accepts after their pickup
    COLLECTOR_INCENTIVE_PER_PICKUP: float = 50.0

    # Stage 6: Restricted Shadow Mode (Candidate Model)
    # Off: the shadow candidate is now the live model, so shadowing it would only log duplicates
    SHADOW_MODEL_ENABLED: bool = False
    SHADOW_MODEL_WEIGHTS_PATH: str = "./ml/weights/candidates/ewaste_resnet18_v2_candidate_best.pt"
    SHADOW_MODEL_VERSION: str = "resnet18_v2_epoch7_shadow"
    SHADOW_LOG_PATH: str = "./ml/logs/shadow_predictions.jsonl"

    # Cloudflare Turnstile (bot check on login and sign-up). Empty secret = off (development only).
    TURNSTILE_SECRET: str = ""
    TURNSTILE_HOSTNAMES: str = ""

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, v: str) -> str:
        if not v or len(v.strip()) < 32:
            raise ValueError("SECRET_KEY must be provided and must be at least 32 characters long.")
        return v

settings = Settings()
