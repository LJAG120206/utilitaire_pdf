"""Application configuration."""
from pathlib import Path
from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "PDF Toolbox"
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    max_upload_size_mb: int = 100
    upload_dir: str = "uploads"
    temp_dir: str = "temp"
    output_dir: str = "output"
    cors_origins: str = "http://localhost:8000,http://127.0.0.1:8000"

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def upload_path(self) -> Path:
        path = Path(__file__).resolve().parent.parent / self.upload_dir
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def temp_path(self) -> Path:
        path = Path(__file__).resolve().parent.parent / self.temp_dir
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def output_path(self) -> Path:
        path = Path(__file__).resolve().parent.parent / self.output_dir
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache
def get_settings() -> Settings:
    return Settings()
