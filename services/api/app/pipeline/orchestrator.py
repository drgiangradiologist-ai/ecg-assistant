"""Runs Tier 1 -> Tier 2 -> post-checks -> Tier 3 slot for one stored image."""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime

from app.models.analysis import (
    AnalysisResult,
    AnalysisStatus,
    ClinicalContext,
    ModelInfo,
    PostCheck,
)
from app.models.quality import QualityReport
from app.pipeline.digitization import get_digitizer
from app.services.postcheck import run_postchecks
from app.services.vlm_client import VLMClient, VLMError

log = logging.getLogger(__name__)

DISCLAIMER = (
    "Công cụ hỗ trợ HỌC TẬP và đối chiếu checklist. Không phải chẩn đoán y khoa, không thay thế "
    "đánh giá của bác sĩ và không dùng cho quyết định cấp cứu. Mọi phép đo cần được tự kiểm tra lại "
    "trên bản ECG gốc."
)


def analyze_image(
    *,
    image_id: str,
    png_bytes: bytes,
    quality: QualityReport,
    context: ClinicalContext,
    vlm: VLMClient,
    allow_warn: bool = True,
) -> AnalysisResult:
    base = dict(
        case_id=f"case_{uuid.uuid4().hex}",
        image_id=image_id,
        created_at=datetime.now(UTC),
        disclaimer=DISCLAIMER,
        context=context,
        quality_gate=quality,
    )
    model_info = ModelInfo(provider=vlm.provider, model=vlm.model, prompt_version=vlm.prompt_version, mode=vlm.mode)

    # Tier 1: hard stop.
    if quality.status == "block" or (quality.status == "warn" and not allow_warn):
        return AnalysisResult(
            **base, status=AnalysisStatus.blocked_by_quality_gate, vlm=None, model_info=None,
            post_checks=[PostCheck(code="QUALITY_BLOCK", severity="critical",
                                   message="Ảnh không đạt chất lượng tối thiểu nên không được phân tích. Hãy chụp lại.")],
        )

    # Tier 2: structured VLM analysis.
    try:
        raw = vlm.analyze(png_bytes, context)
    except VLMError as exc:
        log.warning("VLM failed for %s: %s", image_id, exc)
        return AnalysisResult(
            **base, status=AnalysisStatus.error, vlm=None, model_info=model_info,
            post_checks=[PostCheck(code="VLM_ERROR", severity="critical", message=str(exc))],
        )

    checked, post = run_postchecks(raw, quality, context)
    status = AnalysisStatus.completed if checked.analysis_performed else AnalysisStatus.not_performed

    # Tier 3 slot (no-op in MVP).
    digitization = get_digitizer().run(png_bytes, context)

    return AnalysisResult(
        **base, status=status, vlm=checked, post_checks=post, digitization=digitization, model_info=model_info,
    )
