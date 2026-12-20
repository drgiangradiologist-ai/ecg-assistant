"""Data contract for an ECG analysis.

These Pydantic models are the single source of truth. `scripts/export_schemas.py`
writes them to `packages/schemas/*.schema.json`, and the frontend types in
`apps/web/lib/types.ts` mirror them.

Two layers:
- `VLMAnalysis`: exactly what the vision model must return (Tier 2). It is sent to
  the API as the structured-output schema, so every field is required and
  nullable fields use `| None`.
- `AnalysisResult`: what the backend returns to the client. It wraps the VLM output
  with the quality gate (Tier 1), deterministic post-checks, the Tier-3 slot and
  the disclaimer.
"""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.quality import QualityReport

SCHEMA_VERSION = "1.0.0"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Lead(StrEnum):
    I = "I"  # noqa: E741 (lead name)
    II = "II"
    III = "III"
    aVR = "aVR"
    aVL = "aVL"
    aVF = "aVF"
    V1 = "V1"
    V2 = "V2"
    V3 = "V3"
    V4 = "V4"
    V5 = "V5"
    V6 = "V6"
    rhythm_strip = "rhythm_strip"


class Confidence(StrEnum):
    low = "low"
    moderate = "moderate"
    high = "high"


class StepId(StrEnum):
    """The 8 standard reading steps, in order."""

    rhythm = "rhythm"  # 1. Nhịp & tính đều
    rate = "rate"  # 2. Tần số
    axis = "axis"  # 3. Trục điện tim
    p_wave_pr = "p_wave_pr"  # 4. Sóng P & khoảng PR
    qrs = "qrs"  # 5. Phức bộ QRS
    st_t = "st_t"  # 6. Đoạn ST & sóng T
    qtc = "qtc"  # 7. QT/QTc
    territory = "territory"  # 8. Đối chiếu vùng chuyển đạo & tổng hợp


class MeasurementMethod(StrEnum):
    measured_from_grid = "measured_from_grid"  # counted small/large boxes on visible grid
    estimated_visually = "estimated_visually"  # eyeballed, no reliable grid count
    not_measurable = "not_measurable"


class Measurement(Strict):
    name: str = Field(description="e.g. 'PR', 'QRS', 'QT', 'RR', 'heart_rate', 'axis'")
    value: float | None = Field(description="Numeric value, null if not measurable")
    unit: Literal["ms", "bpm", "deg", "mm", "mV"]
    method: MeasurementMethod
    leads: list[Lead] = Field(description="Leads where it was measured")


class StepFinding(Strict):
    step: StepId
    observation: str = Field(description="What is actually visible, in Vietnamese, no diagnosis")
    measurements: list[Measurement]
    interpretation: str = Field(description="Short interpretation of this step only")
    confidence: Confidence
    uncertainty_reason: str | None = Field(description="Why confidence is not high; null if high")


class ImageAssessment(Strict):
    """The model's own view of the image; cross-checked against the Tier-1 gate."""

    is_ecg: bool
    layout: Literal["3x4", "3x4+1", "6x2", "12x1", "single_lead", "other", "unknown"]
    leads_visible: list[Lead]
    leads_missing_or_unreadable: list[Lead]
    grid_visible: bool
    calibration_pulse_visible: bool
    paper_speed_mm_s: float | None = Field(description="Only if printed on image or given by user")
    paper_speed_source: Literal["printed_on_image", "user_provided", "unknown"]
    gain_mm_mv: float | None
    gain_source: Literal["printed_on_image", "calibration_pulse", "user_provided", "unknown"]
    artifacts: list[str] = Field(description="Baseline wander, tremor, lead reversal suspicion...")
    readable_enough: bool


class KeyFinding(Strict):
    finding: str
    leads: list[Lead]
    evidence: str = Field(description="Concrete visual evidence: which complexes, how many boxes")


class Impression(Strict):
    label: str = Field(description="Suggested pattern, phrased as a suggestion, not a diagnosis")
    confidence: Confidence
    rationale: str


class Differential(Strict):
    diagnosis: str
    supporting: list[str]
    against: list[str]
    confidence: Confidence


class VerifyItem(Strict):
    item: str = Field(description="What the learner must re-measure on the paper ECG")
    reason: str


class RedFlag(Strict):
    flag: str
    urgency: Literal["routine", "urgent", "emergent"]
    advice: str = Field(description="Always points to real clinical evaluation, never treatment")


class VLMAnalysis(Strict):
    """Exact structured output required from the vision model (Tier 2)."""

    image_assessment: ImageAssessment
    analysis_performed: bool = Field(description="False if image not ECG or not readable")
    not_performed_reason: str | None
    steps: list[StepFinding] = Field(description="Exactly the 8 steps in order when performed, else empty")
    key_findings: list[KeyFinding]
    primary_impression: Impression | None
    differentials: list[Differential]
    must_verify_on_paper: list[VerifyItem]
    red_flags: list[RedFlag]
    limitations: list[str]


# ---------------------------------------------------------------------------
# Client-facing wrapper
# ---------------------------------------------------------------------------


class Sex(StrEnum):
    male = "male"
    female = "female"
    other = "other"
    unknown = "unknown"


class ClinicalContext(Strict):
    """Minimal clinical context. No names, IDs, dates of birth or addresses."""

    age_years: int | None = Field(default=None, ge=0, le=120)
    sex: Sex = Sex.unknown
    chief_complaint: str | None = Field(default=None, max_length=300)
    medications: str | None = Field(default=None, max_length=300)
    paper_speed_mm_s: Literal[25, 50] | None = None
    gain_mm_mv: Literal[5, 10, 20] | None = None


class PostCheck(Strict):
    code: str
    severity: Literal["info", "warning", "critical"]
    message: str


class DigitizationSlot(Strict):
    """Tier 3 placeholder: digitization -> 1D-CNN/ResNet. Not active in the MVP."""

    status: Literal["not_available", "pending", "completed", "failed"] = "not_available"
    model: str | None = None
    predictions: list[dict] = Field(default_factory=list)


class ModelInfo(Strict):
    provider: str
    model: str
    prompt_version: str
    mode: Literal["live", "mock"]


class AnalysisStatus(StrEnum):
    completed = "completed"
    blocked_by_quality_gate = "blocked_by_quality_gate"
    not_performed = "not_performed"  # VLM said image not ECG / unreadable
    error = "error"


class AnalysisResult(Strict):
    schema_version: str = SCHEMA_VERSION
    case_id: str
    image_id: str
    created_at: datetime
    status: AnalysisStatus
    disclaimer: str
    context: ClinicalContext
    quality_gate: QualityReport
    vlm: VLMAnalysis | None
    post_checks: list[PostCheck]
    digitization: DigitizationSlot = Field(default_factory=DigitizationSlot)
    model_info: ModelInfo | None
