"""Library API. MVP reads the curated JSON shipped with the web app; validated on load."""

from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException, status

from app.models.library import Category, LibraryItem

router = APIRouter(prefix="/api/v1/library", tags=["library"])

LIBRARY_FILE = Path(
    os.environ.get("ECG_LIBRARY_FILE")
    or Path(__file__).resolve().parents[4] / "apps" / "web" / "data" / "library.json"
)


@lru_cache
def _items() -> list[LibraryItem]:
    raw = json.loads(LIBRARY_FILE.read_text(encoding="utf-8"))
    return [LibraryItem.model_validate(x) for x in raw]


@router.get("", response_model=list[LibraryItem])
def list_items(category: Category | None = None) -> list[LibraryItem]:
    items = _items()
    return [i for i in items if category is None or i.category == category]


@router.get("/{slug}", response_model=LibraryItem)
def get_item(slug: str) -> LibraryItem:
    for item in _items():
        if item.slug == slug:
            return item
    raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy mẫu.")
