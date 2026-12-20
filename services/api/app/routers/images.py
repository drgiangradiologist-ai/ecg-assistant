"""POST /api/v1/images — upload, strip metadata, run the quality gate.

Two-step flow on purpose: the user sees the quality report (and the sanitized
preview) BEFORE any VLM call is made or billed.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel

from app.config import Settings, get_settings
from app.deps import get_storage
from app.models.quality import QualityReport
from app.services.anonymize import ImageRejected, sanitize_image
from app.services.quality_gate import run_quality_gate
from app.services.storage import Storage

router = APIRouter(prefix="/api/v1/images", tags=["images"])


class ImageUploadResponse(BaseModel):
    image_id: str
    width: int
    height: int
    sha256: str
    original_format: str
    metadata_removed: list[str]
    quality: QualityReport


@router.post("", response_model=ImageUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    identifiers_removed: bool = Form(
        ..., description="User confirms patient name/ID/DOB/hospital are cropped or covered"
    ),
    settings: Settings = Depends(get_settings),
    storage: Storage = Depends(get_storage),
) -> ImageUploadResponse:
    if not identifiers_removed:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Bạn cần xác nhận đã che/cắt thông tin hành chính của bệnh nhân trước khi tải ảnh lên.",
        )

    max_bytes = settings.max_upload_mb * 1024 * 1024
    data = await file.read(max_bytes + 1)  # never read more than the limit
    try:
        clean = sanitize_image(data, max_bytes=max_bytes, max_pixels=settings.max_image_pixels)
    except ImageRejected as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    finally:
        del data  # original bytes (with metadata) are never persisted

    quality = run_quality_gate(clean.png_bytes, settings)
    image_id = storage.save_image(clean.png_bytes, clean.sha256, clean.width, clean.height, quality)

    return ImageUploadResponse(
        image_id=image_id,
        width=clean.width,
        height=clean.height,
        sha256=clean.sha256,
        original_format=clean.original_format,
        metadata_removed=clean.removed_metadata_keys,
        quality=quality,
    )


@router.get("/{image_id}", responses={200: {"content": {"image/png": {}}}})
def get_image(image_id: str, storage: Storage = Depends(get_storage)) -> Response:
    loaded = storage.load_image(image_id)
    if loaded is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Không tìm thấy ảnh.")
    return Response(content=loaded[0], media_type="image/png", headers={"Cache-Control": "private, no-store"})
