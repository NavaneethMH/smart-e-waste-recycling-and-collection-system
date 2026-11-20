from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"
    APP_HOST: str = "127.0.0.1"
    APP_PORT: int = 8000
    FRONTEND_URL: str = "http://localhost:5173"

    SECRET_KEY: str = "temporary-dev-secret-key-32-characters-minimum"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # PostgreSQL Database URL; supports SQLite fallback for local test suites
    DATABASE_URL: str = "sqlite:///./smart_ewaste_dev.db"

    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 10

    MODEL_WEIGHTS_PATH: str = "./ml/weights/ewaste_resnet18.pth"
    CONFIDENCE_THRESHOLD: float = 0.70

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
