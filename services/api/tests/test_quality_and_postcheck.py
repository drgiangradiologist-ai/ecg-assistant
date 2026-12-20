import io
import json

from app.config import Settings
from app.models.analysis import ClinicalContext, Confidence, Lead, VLMAnalysis
from app.services.postcheck import run_postchecks
from app.services.quality_gate import run_quality_gate
from app.services.vlm_client import MOCK_PATH
from tests.conftest import make_ecg_like


def _png(img) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_sharp_ecg_passes_gate():
    report = run_quality_gate(_png(make_ecg_like()), Settings())
    assert report.status == "pass", report.issues
    assert report.metrics.red_grid_ratio > 0.02


def test_blurred_ecg_is_blocked():
    report = run_quality_gate(_png(make_ecg_like(blur=True)), Settings())
    assert report.status == "block"
    assert any(i.code == "BLUR_SEVERE" for i in report.issues)


def _mock() -> VLMAnalysis:
    return VLMAnalysis.model_validate(json.loads(MOCK_PATH.read_text(encoding="utf-8")))


def _gate(status="pass"):
    r = run_quality_gate(_png(make_ecg_like()), Settings())
    return r.model_copy(update={"status": status})


def test_unknown_paper_speed_downgrades_measurements():
    out, checks = run_postchecks(_mock(), _gate(), ClinicalContext())
    codes = {c.code for c in checks}
    assert "PAPER_SPEED_UNKNOWN" in codes
    assert "EMERGENT_PATTERN" in codes
    rate = next(s for s in out.steps if s.step.value == "rate")
    assert rate.confidence != Confidence.high


def test_paper_speed_conflict_is_critical():
    vlm = _mock()
    vlm.image_assessment.paper_speed_mm_s = 50
    vlm.image_assessment.paper_speed_source = "printed_on_image"
    _, checks = run_postchecks(vlm, _gate(), ClinicalContext(paper_speed_mm_s=25))
    assert any(c.code == "PAPER_SPEED_CONFLICT" and c.severity == "critical" for c in checks)


def test_finding_in_unseen_lead_is_flagged():
    vlm = _mock()
    vlm.image_assessment.leads_missing_or_unreadable = [Lead.aVL]
    _, checks = run_postchecks(vlm, _gate(), ClinicalContext(paper_speed_mm_s=25))
    assert any(c.code == "FINDING_IN_UNSEEN_LEAD" for c in checks)
    assert any(c.code == "LEADS_MISSING" for c in checks)


def test_qtc_inconsistency_detected():
    vlm = _mock()
    qtc_step = next(s for s in vlm.steps if s.step.value == "qtc")
    next(m for m in qtc_step.measurements if m.name == "QTc_Bazett").value = 480
    _, checks = run_postchecks(vlm, _gate(), ClinicalContext(paper_speed_mm_s=25))
    assert any(c.code == "QTC_INCONSISTENT" for c in checks)


def test_quality_warning_caps_confidence():
    vlm = _mock()
    for s in vlm.steps:
        s.confidence = Confidence.high
    out, checks = run_postchecks(vlm, _gate("warn"), ClinicalContext(paper_speed_mm_s=25))
    assert all(s.confidence != Confidence.high for s in out.steps)
    assert any(c.code == "CONFIDENCE_CAPPED" for c in checks)
