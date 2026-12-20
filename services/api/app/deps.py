from functools import lru_cache

from fastapi import Depends

from app.config import Settings, get_settings
from app.services.storage import Storage
from app.services.vlm_client import VLMClient, get_vlm_client


@lru_cache
def _storage(data_dir: str) -> Storage:
    from pathlib import Path

    return Storage(Path(data_dir))


def get_storage(settings: Settings = Depends(get_settings)) -> Storage:
    return _storage(str(settings.data_dir))


_vlm: VLMClient | None = None


def get_vlm(settings: Settings = Depends(get_settings)) -> VLMClient:
    global _vlm
    if _vlm is None:
        _vlm = get_vlm_client(settings)
    return _vlm
