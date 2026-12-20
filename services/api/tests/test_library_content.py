"""Content integrity checks for the curated library (apps/web/data/library.json)."""

import json
from pathlib import Path

from app.models.analysis import StepId
from app.models.library import LibraryItem

LIB = Path(__file__).resolve().parents[3] / "apps" / "web" / "data" / "library.json"


def _items() -> list[LibraryItem]:
    return [LibraryItem.model_validate(x) for x in json.loads(LIB.read_text(encoding="utf-8"))]


def test_library_size_and_unique_ids():
    items = _items()
    assert 40 <= len(items) <= 60
    assert len({i.slug for i in items}) == len(items)
    assert len({i.id for i in items}) == len(items)


def test_related_slugs_resolve():
    slugs = {i.slug for i in _items()}
    for item in _items():
        for d in item.differentials:
            assert d.related_slug is None or d.related_slug in slugs, (item.slug, d.related_slug)
            assert d.related_slug != item.slug


def test_every_item_is_draft_with_references_and_reference_answers():
    for item in _items():
        assert item.review.status == "draft", item.slug  # only a clinical reviewer may approve
        assert item.references, item.slug
        assert item.reference_answers is not None, item.slug
        for step in StepId:
            assert getattr(item.reference_answers, step.value), (item.slug, step.value)
        assert any(f.is_mandatory for f in item.key_features), item.slug
        assert item.teaching_points and item.pitfalls, item.slug
