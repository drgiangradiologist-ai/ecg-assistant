"""Image sanitization: validate, strip ALL metadata, re-encode.

Strategy: never trust the incoming container. We decode the pixels, apply the EXIF
orientation (so the image still looks right once EXIF is gone), copy the raw pixels
into a brand-new image object that carries no `info`, and re-encode as PNG. This
drops EXIF (incl. GPS, device serials, timestamps), XMP, IPTC, ICC profiles, PNG
text chunks and JPEG comments in one go.

What this does NOT do: remove patient names/IDs printed *in the pixels* (the header
of most ECG printouts). The UI forces the user to crop/cover those before upload,
and the VLM prompt forbids transcribing any identifier. An OCR-based redaction pass
is planned (see docs/04-mvp-plan.md, risk R2).
"""

from __future__ import annotations

import hashlib
import io
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}


class ImageRejected(ValueError):
    """Raised for files that must not enter the pipeline. Message is user-facing."""


@dataclass(frozen=True)
class SanitizedImage:
    png_bytes: bytes
    width: int
    height: int
    sha256: str
    original_format: str
    removed_metadata_keys: list[str]


def _metadata_keys(img: Image.Image) -> list[str]:
    keys = set(img.info.keys())
    try:
        exif = img.getexif()
        if len(exif):
            keys.add("exif")
            if exif.get_ifd(0x8825):  # GPSInfo IFD
                keys.add("exif.gps")
    except Exception:  # pragma: no cover - malformed EXIF is still dropped below
        keys.add("exif(malformed)")
    return sorted(keys)


def sanitize_image(data: bytes, *, max_bytes: int, max_pixels: int) -> SanitizedImage:
    if not data:
        raise ImageRejected("Tệp rỗng.")
    if len(data) > max_bytes:
        raise ImageRejected(f"Tệp vượt quá {max_bytes // (1024 * 1024)} MB.")

    Image.MAX_IMAGE_PIXELS = max_pixels
    try:
        with Image.open(io.BytesIO(data)) as probe:
            fmt = probe.format or ""
            probe.verify()  # structural check; object unusable afterwards
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError) as exc:
        raise ImageRejected("Không đọc được ảnh hoặc ảnh quá lớn.") from exc

    if fmt not in ALLOWED_FORMATS:
        raise ImageRejected("Chỉ hỗ trợ JPEG, PNG hoặc WEBP.")

    with Image.open(io.BytesIO(data)) as img:
        removed = _metadata_keys(img)
        img = ImageOps.exif_transpose(img)  # bake orientation into pixels
        if getattr(img, "n_frames", 1) > 1:
            img.seek(0)  # animated WEBP/PNG: keep first frame only
        mode = "RGB" if img.mode not in ("L", "RGB") else img.mode
        pixels = img.convert(mode)

        clean = Image.new(mode, pixels.size)
        clean.paste(pixels)  # copies pixels only, never .info

    buf = io.BytesIO()
    clean.save(buf, format="PNG", optimize=False)  # no pnginfo -> no text chunks
    png = buf.getvalue()

    return SanitizedImage(
        png_bytes=png,
        width=clean.width,
        height=clean.height,
        sha256=hashlib.sha256(png).hexdigest(),
        original_format=fmt,
        removed_metadata_keys=removed,
    )
