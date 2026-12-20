"""Deterministic post-checks on the VLM output (hallucination & consistency guard).

The VLM output is never shown as-is: these rules can downgrade confidence and add
warnings. They are cheap, testable, and catch the most common failure modes:
- findings cited in leads the model itself said were not visible,
- precise-looking intervals without a known paper speed,
- internally inconsistent numbers (HR vs RR, QTc vs QT/RR),
- physiologically implausible values.
"""

from __future__ import annotations

import math

from app.models.analysis import (
    ClinicalContext,
    Confidence,
    MeasurementMethod,
    PostCheck,
    StepId,
    VLMAnalysis,
)
from app.models.quality import QualityReport

EXPECTED_STEPS = list(StepId)

PLAUSIBLE = {
    "heart_rate": (20, 300),
    "PR": (60, 600),
    "QRS": (40, 260),
    "QT": (200, 700),
    "RR": (200, 3000),
}


def _measure(vlm: VLMAnalysis, name: str) -> float | None:
    for step in vlm.steps:
        for m in step.measurements:
            if m.name.lower() == name.lower() and m.value is not None:
                return m.value
    return None


def _cap(conf: Confidence, ceiling: Confidence) -> Confidence:
    order = [Confidence.low, Confidence.moderate, Confidence.high]
    return order[min(order.index(conf), order.index(ceiling))]


def run_postchecks(
    vlm: VLMAnalysis, quality: QualityReport, context: ClinicalContext
) -> tuple[VLMAnalysis, list[PostCheck]]:
    vlm = vlm.model_copy(deep=True)
    checks: list[PostCheck] = []

    def add(code: str, severity: str, message: str) -> None:
        checks.append(PostCheck(code=code, severity=severity, message=message))

    if not vlm.analysis_performed:
        return vlm, checks

    ia = vlm.image_assessment

    # 1. Structure: 8 steps, in order.
    if [s.step for s in vlm.steps] != EXPECTED_STEPS:
        add("STEPS_INCOMPLETE", "critical", "Kết quả không đủ 8 bước theo đúng thứ tự; cần đọc lại thủ công.")

    # 2. Findings in leads the model said it could not see.
    visible = set(ia.leads_visible) - set(ia.leads_missing_or_unreadable)
    for kf in vlm.key_findings:
        bad = [lead.value for lead in kf.leads if lead not in visible]
        if bad:
            add("FINDING_IN_UNSEEN_LEAD", "warning",
                f"Dấu hiệu '{kf.finding}' được nêu ở chuyển đạo không đọc được ({', '.join(bad)}). Không đáng tin cậy.")
    if ia.leads_missing_or_unreadable:
        add("LEADS_MISSING", "warning",
            "Thiếu/không đọc được: " + ", ".join(lead.value for lead in ia.leads_missing_or_unreadable)
            + ". Không thể loại trừ bất thường ở các chuyển đạo này.")

    # 3. Calibration: user-provided vs printed, unknown speed.
    if context.paper_speed_mm_s and ia.paper_speed_mm_s and context.paper_speed_mm_s != ia.paper_speed_mm_s:
        add("PAPER_SPEED_CONFLICT", "critical",
            f"Tốc độ giấy bạn nhập ({context.paper_speed_mm_s} mm/s) khác tốc độ in trên ảnh "
            f"({ia.paper_speed_mm_s:g} mm/s). Kiểm tra lại trước khi dùng bất kỳ phép đo nào.")
    speed_known = bool(context.paper_speed_mm_s or ia.paper_speed_source == "printed_on_image")
    if not speed_known:
        add("PAPER_SPEED_UNKNOWN", "warning",
            "Chưa biết tốc độ giấy: mọi khoảng thời gian và tần số chỉ là ước lượng giả định 25 mm/s.")
        for step in vlm.steps:
            for m in step.measurements:
                if m.unit in ("ms", "bpm") and m.method == MeasurementMethod.measured_from_grid:
                    m.method = MeasurementMethod.estimated_visually
            if step.step in (StepId.rate, StepId.p_wave_pr, StepId.qrs, StepId.qtc):
                step.confidence = _cap(step.confidence, Confidence.moderate)

    # 4. Internal consistency.
    hr, rr, qt = _measure(vlm, "heart_rate"), _measure(vlm, "RR"), _measure(vlm, "QT")
    if hr and rr and abs(60000 / rr - hr) / hr > 0.15:
        add("HR_RR_INCONSISTENT", "warning",
            f"Tần số ({hr:g} l/ph) không khớp với RR ({rr:g} ms → {60000 / rr:.0f} l/ph).")
    qtc_reported = _measure(vlm, "QTc_Bazett") or _measure(vlm, "QTc")
    if qt and rr and qtc_reported:
        qtc_calc = qt / math.sqrt(rr / 1000)
        if abs(qtc_calc - qtc_reported) > 30:
            add("QTC_INCONSISTENT", "warning",
                f"QTc báo cáo {qtc_reported:g} ms, tính lại theo Bazett từ QT/RR là {qtc_calc:.0f} ms.")

    # 5. Plausibility.
    for name, (lo, hi) in PLAUSIBLE.items():
        v = _measure(vlm, name)
        if v is not None and not lo <= v <= hi:
            add("VALUE_IMPLAUSIBLE", "warning", f"Giá trị {name} = {v:g} nằm ngoài khoảng sinh lý hợp lý.")

    # 6. Image quality caps overall confidence.
    if quality.status == "warn":
        for step in vlm.steps:
            step.confidence = _cap(step.confidence, Confidence.moderate)
        if vlm.primary_impression:
            vlm.primary_impression.confidence = _cap(vlm.primary_impression.confidence, Confidence.moderate)
        for d in vlm.differentials:
            d.confidence = _cap(d.confidence, Confidence.moderate)
        add("CONFIDENCE_CAPPED", "info", "Chất lượng ảnh có cảnh báo nên độ tin cậy tối đa được giới hạn ở mức 'trung bình'.")

    if "GRID_NOT_DETECTED" in {i.code for i in quality.issues} and ia.grid_visible:
        add("GRID_DISAGREEMENT", "info", "Bộ kiểm tra ảnh không thấy rõ lưới nhưng mô hình báo có lưới; ưu tiên tự đo lại.")

    # 7. Surface emergent red flags prominently.
    if any(rf.urgency == "emergent" for rf in vlm.red_flags):
        add("EMERGENT_PATTERN", "critical",
            "Có hình ảnh gợi ý tình trạng cấp cứu. Nếu đây là bệnh nhân thật, không chờ công cụ này: "
            "báo ngay bác sĩ phụ trách và xử trí theo quy trình của cơ sở.")

    return vlm, checks
