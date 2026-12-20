import io

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image


def make_ecg_like(width: int = 1600, height: int = 900, blur: bool = False) -> Image.Image:
    """Synthetic 'ECG paper': pink grid + black trace. Good enough for gate tests."""
    a = np.full((height, width, 3), 255, dtype=np.uint8)
    for x in range(0, width, 8):
        a[:, x] = (255, 200, 200)
    for y in range(0, height, 8):
        a[y, :] = (255, 200, 200)
    for x in range(0, width, 40):
        a[:, x] = (240, 120, 120)
    for y in range(0, height, 40):
        a[y, :] = (240, 120, 120)
    for row in range(4):
        base = 120 + row * 200
        xs = np.arange(width)
        ys = base + (np.sin(xs / 9) * 4).astype(int)
        ys[(xs % 160) < 6] -= 60  # crude QRS spikes
        for x, y in zip(xs, ys, strict=False):
            a[max(0, y - 1): y + 2, x] = (0, 0, 0)
    img = Image.fromarray(a)
    if blur:
        from PIL import ImageFilter

        img = img.filter(ImageFilter.GaussianBlur(radius=10))
    return img


def to_jpeg_with_exif(img: Image.Image) -> bytes:
    exif = Image.Exif()
    exif[0x010F] = "PhoneMaker"  # Make
    exif[0x0110] = "PhoneModel"  # Model
    exif[0x0132] = "2026:12:20 08:00:00"  # DateTime
    exif[0x0112] = 6  # Orientation: rotate 90 CW
    exif[0x8825] = {1: "N", 2: (21.0, 1.0, 0.0), 3: "E", 4: (105.0, 50.0, 0.0)}  # GPS (Hà Nội)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif, quality=92, comment=b"Nguyen Van A - BN123456")
    return buf.getvalue()


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("ECG_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("ECG_VLM_MODE", "mock")
    from app import config, deps

    config.get_settings.cache_clear()
    deps._storage.cache_clear()
    deps._vlm = None
    from app.main import app

    with TestClient(app) as c:
        yield c
