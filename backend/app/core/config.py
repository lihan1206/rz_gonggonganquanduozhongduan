from functools import lru_cache
from typing import List

from pydantic import Field, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(case_sensitive=True, env_file=".env", extra="ignore")

    app_name: str = "公共安全多终端报警云协同系统"
    database_url: str = Field(
        default="postgresql+psycopg://public_safety:public_safety@db:5432/public_safety",
        alias="DATABASE_URL",
    )
    jwt_secret_key: str = Field(default="public-safety-secret-key", alias="JWT_SECRET_KEY")
    jwt_algorithm: str = "HS256"
    token_expire_minutes: int = 1440
    upload_dir: str = Field(default="/app/uploads", alias="UPLOAD_DIR")
    cors_origins: str = Field(default="http://localhost:3000", alias="CORS_ORIGINS")

    @computed_field
    @property
    def cors_origin_list(self) -> List[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
