from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict

from app.deps import get_storage, get_vlm
from app.models.analysis import AnalysisResult, ClinicalContext
from app.pipeline.orchestrator import analyze_image
from app.services.storage import Storage
from app.services.vlm_client import VLMClient

router = APIRouter(prefix="/api/v1/analyses", tags=["analyses"])


class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    image_id: str
    context: ClinicalContext = ClinicalContext()
    proceed_despite_warnings: bool = True


class ReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    label: Literal["agree", "partially_agree", "disagree", "unusable"]
    notes: str | None = None


@router.post("", response_model=AnalysisResult)
async def create_analysis(
    body: AnalysisRequest, storage: Storage = Depends(get_storage), vlm: VLMClient = Depends(get_vlm)
) -> AnalysisResult:
    loaded = storage.load_image(body.image_id)
    if loaded is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy ảnh. Hãy tải ảnh lên trước.")
    png, quality = loaded
    result = await run_in_threadpool(
        analyze_image,
        image_id=body.image_id, png_bytes=png, quality=quality, context=body.context,
        vlm=vlm, allow_warn=body.proceed_despite_warnings,
    )
    storage.save_case(result)
    return result


@router.get("/{case_id}", response_model=AnalysisResult)
def get_analysis(case_id: str, storage: Storage = Depends(get_storage)) -> AnalysisResult:
    result = storage.get_case(case_id)
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy ca.")
    return result


@router.get("")
def list_analyses(storage: Storage = Depends(get_storage)) -> list[dict]:
    return storage.list_cases()


@router.post("/{case_id}/review", status_code=status.HTTP_204_NO_CONTENT)
def review_analysis(case_id: str, body: ReviewRequest, storage: Storage = Depends(get_storage)) -> None:
    """Internal evaluation: a clinician grades the AI output (feeds the week-3 metrics)."""
    if not storage.add_review(case_id, body.label, body.notes):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy ca.")
