"""Typed ML service settings loaded once via pydantic-settings."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import AnyHttpUrl, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    port: int = 8000
    kafka_brokers: str
    redis_url: str
    pinecone_api_key: SecretStr
    pinecone_index_face: str
    pinecone_index_reid: str
    api_base_url: AnyHttpUrl
    ml_service_token: SecretStr
    model_dir: Path = Path("artifacts/models")
    model_version: str = "0.1.0"
    device: Literal["cpu", "cuda"] = "cpu"
    fp16: bool = False
    batch_size: int = 16
    batch_max_wait_ms: int = 20
    embedding_dim: int = 512
    arcface_model_version: str = "arcface-w600k-r50@1"
    osnet_model_version: str = "osnet-x1-0@1"
    allowed_image_hosts: str = "res.cloudinary.com"


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
