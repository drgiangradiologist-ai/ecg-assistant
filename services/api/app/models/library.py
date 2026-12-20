"""Library item (Module 2): one reference ECG pattern."""

from __future__ import annotations

from datetime import date
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl

from app.models.analysis import Lead


class Category(StrEnum):
    normal = "normal"
    arrhythmia = "arrhythmia"
    ischemia_infarction = "ischemia_infarction"
    conduction_block = "conduction_block"
    chamber_enlargement = "chamber_enlargement"
    electrolyte_drug = "electrolyte_drug"


class License(StrEnum):
    cc0 = "CC0-1.0"
    cc_by_4 = "CC-BY-4.0"
    cc_by_sa_4 = "CC-BY-SA-4.0"
    cc_by_nc_sa_4 = "CC-BY-NC-SA-4.0"
    public_domain = "public-domain"
    own_work = "own-work"
    permission = "written-permission"


class _M(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Range(_M):
    min: float | None = None
    max: float | None = None
    typical: float | None = None


class LibraryImage(_M):
    src: str = Field(description="Path under /public or CDN URL; already de-identified")
    alt: str
    width: int
    height: int
    paper_speed_mm_s: Literal[25, 50]
    gain_mm_mv: Literal[5, 10, 20]
    layout: Literal["3x4", "3x4+1", "6x2", "12x1", "single_lead"]


class Parameters(_M):
    rate_bpm: Range | None = None
    pr_ms: Range | None = None
    qrs_ms: Range | None = None
    qtc_ms: Range | None = None
    axis_deg: Range | None = None
    rhythm: str | None = None


class KeyFeature(_M):
    feature: str
    leads: list[Lead] = Field(default_factory=list)
    is_mandatory: bool = Field(default=True, description="Required to call the pattern")


class DifferentialEntry(_M):
    diagnosis: str
    how_to_distinguish: str
    related_slug: str | None = None


class ReferenceAnswers(_M):
    """Reference answers for the 8-step reading checklist, keyed by step id (see StepId)."""

    rhythm: str | None = None
    rate: str | None = None
    axis: str | None = None
    p_wave_pr: str | None = None
    qrs: str | None = None
    st_t: str | None = None
    qtc: str | None = None
    territory: str | None = None


class Source(_M):
    name: str
    url: HttpUrl | None = None
    license: License
    attribution: str = Field(description="Exact attribution text to display")
    retrieved_at: date | None = None
    modifications: str | None = Field(default=None, description="Cropping, annotations, re-rendering...")


class Review(_M):
    status: Literal["draft", "in_review", "approved", "retired"]
    reviewed_by: list[str] = Field(default_factory=list, description="Clinician reviewer names/roles")
    reviewed_at: date | None = None
    notes: str | None = None


class LibraryItem(_M):
    schema_version: Literal["1.0.0"] = "1.0.0"
    id: str
    slug: str
    title_vi: str
    title_en: str
    category: Category
    subcategory: str | None = None
    difficulty: Literal["basic", "intermediate", "advanced"]
    summary: str
    images: list[LibraryImage]
    parameters: Parameters
    key_features: list[KeyFeature]
    differentials: list[DifferentialEntry]
    teaching_points: list[str]
    pitfalls: list[str]
    clinical_relevance: str | None = None
    tags: list[str] = Field(default_factory=list)
    reference_answers: ReferenceAnswers | None = Field(
        default=None, description="Reference answer per checklist step, shown after the learner reveals hints"
    )
    references: list[str] = Field(
        default_factory=list, description="Clinical literature/guidelines backing the content (citation strings)"
    )
    sources: list[Source] = Field(min_length=1, description="Image/content provenance and licence")
    review: Review
