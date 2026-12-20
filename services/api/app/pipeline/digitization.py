"""Tier 3 extension slot: ECG digitization -> 1D signal model.

Planned flow (phase 2, after the MVP):
  1. Layout detection: locate the 12 lead panels + rhythm strip (object detector).
  2. Grid removal & trace extraction: color filtering / U-Net segmentation.
  3. Vectorize to 12 x N samples at 500 Hz using the confirmed paper speed and gain.
  4. Run a 1D-CNN/ResNet trained on PTB-XL (CC BY 4.0) for rhythm/morphology labels.
  5. Return predictions that are compared with the VLM's suggestion in post-checks
     (disagreement => lower confidence + "must verify" item).

Implement `Digitizer` and register it in `get_digitizer()`; the orchestrator already
calls it and stores the result in `AnalysisResult.digitization`.
"""

from __future__ import annotations

from typing import Protocol

from app.models.analysis import ClinicalContext, DigitizationSlot


class Digitizer(Protocol):
    def run(self, png_bytes: bytes, context: ClinicalContext) -> DigitizationSlot: ...


class NotAvailableDigitizer:
    def run(self, png_bytes: bytes, context: ClinicalContext) -> DigitizationSlot:
        return DigitizationSlot(status="not_available")


def get_digitizer() -> Digitizer:
    return NotAvailableDigitizer()
