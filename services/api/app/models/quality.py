"""Tier 1 quality gate report."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class QualityIssue(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(description="Stable machine code, e.g. BLUR_SEVERE")
    severity: Literal["info", "warning", "block"]
    message: str = Field(description="Vietnamese message shown to the user")


class QualityMetrics(BaseModel):
    model_config = ConfigDict(extra="forbid")

    width: int
    height: int
    blur_score: float = Field(description="Variance of Laplacian on normalized grayscale; higher = sharper")
    brightness_mean: float = Field(description="0-255")
    contrast_std: float = Field(description="0-255")
    grid_score: float = Field(description="0-1 heuristic: strength of periodic grid pattern")
    red_grid_ratio: float = Field(description="Share of pinkish/red pixels typical of ECG paper")


class QualityReport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["pass", "warn", "block"]
    issues: list[QualityIssue]
    metrics: QualityMetrics
    requires_user_confirmation: list[str] = Field(
        description="Facts the image cannot prove, e.g. paper speed, gain"
    )
