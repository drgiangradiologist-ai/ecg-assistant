"""Tier 1 Quality Gate: cheap, deterministic checks before any VLM call.

All thresholds live in Settings so they can be tuned on the validation set.
Lead completeness cannot be judged reliably with simple pixel statistics, so it is
checked again after the VLM returns (see services/postcheck.py).
"""

from __future__ import annotations

import io

import numpy as np
from PIL import Image

from app.config import Settings
from app.models.quality import QualityIssue, QualityMetrics, QualityReport

_ANALYSIS_SIDE = 1200  # normalize size so blur scores are comparable across uploads


def _gray_normalized(img: Image.Image) -> np.ndarray:
    g = img.convert("L")
    scale = _ANALYSIS_SIDE / max(g.size)
    if scale < 1:
        g = g.resize((round(g.width * scale), round(g.height * scale)), Image.Resampling.LANCZOS)
    return np.asarray(g, dtype=np.float32)


def laplacian_variance(gray: np.ndarray) -> float:
    lap = (
        -4 * gray[1:-1, 1:-1]
        + gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
    )
    return float(lap.var())


def grid_periodicity(gray: np.ndarray) -> float:
    """0-1 score: how strongly row/column intensity profiles repeat (ECG grid)."""
    scores = []
    for axis in (0, 1):
        profile = gray.mean(axis=axis)
        profile = profile - profile.mean()
        if profile.std() < 1e-6:
            scores.append(0.0)
            continue
        spectrum = np.abs(np.fft.rfft(profile))
        spectrum[:4] = 0  # drop DC / very low frequencies (page layout, lighting)
        total = spectrum.sum()
        if total == 0:
            scores.append(0.0)
            continue
        top = np.sort(spectrum)[-3:].sum()
        scores.append(float(top / total))
    return float(np.clip(np.mean(scores) * 3, 0, 1))


def red_grid_ratio(img: Image.Image) -> float:
    small = img.convert("RGB").resize((300, max(1, round(300 * img.height / img.width))))
    a = np.asarray(small, dtype=np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    pink = (r > 150) & (r - g > 25) & (r - b > 15)
    return float(pink.mean())


def run_quality_gate(png_bytes: bytes, settings: Settings) -> QualityReport:
    with Image.open(io.BytesIO(png_bytes)) as img:
        img.load()
        width, height = img.size
        gray = _gray_normalized(img)
        metrics = QualityMetrics(
            width=width,
            height=height,
            blur_score=round(laplacian_variance(gray), 2),
            brightness_mean=round(float(gray.mean()), 2),
            contrast_std=round(float(gray.std()), 2),
            grid_score=round(grid_periodicity(gray), 3),
            red_grid_ratio=round(red_grid_ratio(img), 3),
        )

    issues: list[QualityIssue] = []

    def add(code: str, severity: str, message: str) -> None:
        issues.append(QualityIssue(code=code, severity=severity, message=message))

    if min(width, height) < settings.min_short_side_px:
        add("RESOLUTION_LOW", "warning",
            f"Độ phân giải thấp ({width}×{height}). Nên chụp ≥ {settings.min_short_side_px}px cạnh ngắn.")

    if metrics.blur_score < settings.blur_block_below:
        add("BLUR_SEVERE", "block", "Ảnh quá mờ, không thể đọc lưới và biên độ. Hãy chụp lại.")
    elif metrics.blur_score < settings.blur_warn_below:
        add("BLUR_MODERATE", "warning", "Ảnh hơi mờ: các phép đo khoảng (PR, QRS, QT) có thể sai lệch.")

    if metrics.brightness_mean < 60:
        add("TOO_DARK", "warning", "Ảnh quá tối.")
    elif metrics.brightness_mean > 245:
        add("OVEREXPOSED", "warning", "Ảnh cháy sáng, có thể mất nét sóng mảnh.")
    if metrics.contrast_std < 15:
        add("LOW_CONTRAST", "block", "Độ tương phản quá thấp, không phân biệt được nét sóng.")

    if metrics.grid_score < settings.grid_warn_below and metrics.red_grid_ratio < 0.02:
        add("GRID_NOT_DETECTED", "warning",
            "Không phát hiện rõ lưới giấy ECG: mọi phép đo thời gian/biên độ chỉ mang tính ước lượng.")

    if height > width * 1.2:
        add("PORTRAIT_ORIENTATION", "info",
            "Ảnh dọc: ECG 12 chuyển đạo thường nằm ngang. Kiểm tra lại hướng ảnh hoặc chuyển đạo bị cắt.")

    status = "block" if any(i.severity == "block" for i in issues) else (
        "warn" if any(i.severity == "warning" for i in issues) else "pass"
    )
    return QualityReport(
        status=status,
        issues=issues,
        metrics=metrics,
        requires_user_confirmation=["paper_speed_mm_s", "gain_mm_mv", "patient_identifiers_removed"],
    )
