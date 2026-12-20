from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ECG_", env_file=".env", extra="ignore")

    # Storage
    data_dir: Path = Path("./data")
    max_upload_mb: int = 15
    max_image_pixels: int = 40_000_000  # decompression-bomb guard
    retention_days: int = 30  # anonymized images + results are purged after this

    # VLM
    vlm_mode: Literal["live", "mock"] = "mock"  # "mock" works without an API key
    vlm_model: str = "claude-opus-5-5"
    vlm_effort: Literal["low", "medium", "high", "xhigh", "max"] = "high"
    vlm_max_tokens: int = 16000
    vlm_max_image_side: int = 2400  # downscale before sending, keeps grid legible

    # Quality gate thresholds (tune on the internal validation set in week 3)
    min_short_side_px: int = 700
    blur_block_below: float = 40.0
    blur_warn_below: float = 120.0
    grid_warn_below: float = 0.15

    cors_origins: list[str] = ["http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
