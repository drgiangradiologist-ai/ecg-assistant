import io

import pytest
from PIL import Image

from app.services.anonymize import ImageRejected, sanitize_image
from tests.conftest import make_ecg_like, to_jpeg_with_exif

LIMITS = dict(max_bytes=15 * 1024 * 1024, max_pixels=40_000_000)


def test_strips_exif_gps_and_comments_and_applies_orientation():
    src = make_ecg_like(1600, 900)
    raw = to_jpeg_with_exif(src)
    assert b"PhoneModel" in raw and b"BN123456" in raw

    out = sanitize_image(raw, **LIMITS)

    assert "exif" in out.removed_metadata_keys
    assert "exif.gps" in out.removed_metadata_keys
    assert b"PhoneModel" not in out.png_bytes
    assert b"BN123456" not in out.png_bytes
    with Image.open(io.BytesIO(out.png_bytes)) as img:
        assert img.format == "PNG"
        assert len(img.getexif()) == 0
        assert not {"exif", "icc_profile", "comment", "xmp"} & set(img.info)
        # Orientation=6 was baked in: landscape source becomes portrait.
        assert img.size == (900, 1600)


def test_strips_png_text_chunks():
    from PIL.PngImagePlugin import PngInfo

    info = PngInfo()
    info.add_text("Patient", "Tran Thi B")
    buf = io.BytesIO()
    make_ecg_like(800, 600).save(buf, format="PNG", pnginfo=info)

    out = sanitize_image(buf.getvalue(), **LIMITS)
    assert b"Tran Thi B" not in out.png_bytes
    assert "Patient" in out.removed_metadata_keys


@pytest.mark.parametrize("payload", [b"", b"not an image", b"%PDF-1.7 fake"])
def test_rejects_non_images(payload):
    with pytest.raises(ImageRejected):
        sanitize_image(payload, **LIMITS)


def test_rejects_oversize():
    with pytest.raises(ImageRejected):
        sanitize_image(b"x" * 2048, max_bytes=1024, max_pixels=1000)


def test_rejects_gif():
    buf = io.BytesIO()
    Image.new("RGB", (50, 50)).save(buf, format="GIF")
    with pytest.raises(ImageRejected):
        sanitize_image(buf.getvalue(), **LIMITS)
