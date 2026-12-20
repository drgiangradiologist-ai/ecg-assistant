import io

from tests.conftest import make_ecg_like, to_jpeg_with_exif


def _upload(client, data: bytes, confirmed: str = "true", name="ecg.jpg", ctype="image/jpeg"):
    return client.post(
        "/api/v1/images",
        files={"file": (name, data, ctype)},
        data={"identifiers_removed": confirmed},
    )


def test_upload_requires_anonymization_confirmation(client):
    r = _upload(client, to_jpeg_with_exif(make_ecg_like()), confirmed="false")
    assert r.status_code == 422


def test_upload_strips_metadata_and_returns_quality(client):
    r = _upload(client, to_jpeg_with_exif(make_ecg_like()))
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["image_id"].startswith("img_")
    assert "exif.gps" in body["metadata_removed"]
    assert body["quality"]["status"] in ("pass", "warn")

    img = client.get(f"/api/v1/images/{body['image_id']}")
    assert img.status_code == 200
    assert img.headers["content-type"] == "image/png"
    assert b"PhoneModel" not in img.content


def test_full_flow_mock_analysis(client):
    image_id = _upload(client, to_jpeg_with_exif(make_ecg_like())).json()["image_id"]
    r = client.post("/api/v1/analyses", json={
        "image_id": image_id,
        "context": {"age_years": 58, "sex": "male", "chief_complaint": "Đau ngực 2 giờ", "paper_speed_mm_s": 25},
    })
    assert r.status_code == 200, r.text
    res = r.json()
    assert res["status"] == "completed"
    assert res["disclaimer"]
    assert len(res["vlm"]["steps"]) == 8
    assert res["model_info"]["mode"] == "mock"
    assert res["digitization"]["status"] == "not_available"
    assert r.headers["X-Educational-Use-Only"] == "true"

    case = client.get(f"/api/v1/analyses/{res['case_id']}")
    assert case.status_code == 200
    rv = client.post(f"/api/v1/analyses/{res['case_id']}/review", json={"label": "agree"})
    assert rv.status_code == 204


def test_blurry_image_is_blocked_before_vlm(client):
    buf = io.BytesIO()
    make_ecg_like(blur=True).save(buf, format="PNG")
    image_id = _upload(client, buf.getvalue(), name="x.png", ctype="image/png").json()["image_id"]
    res = client.post("/api/v1/analyses", json={"image_id": image_id}).json()
    assert res["status"] == "blocked_by_quality_gate"
    assert res["vlm"] is None


def test_rejects_context_with_unknown_fields(client):
    image_id = _upload(client, to_jpeg_with_exif(make_ecg_like())).json()["image_id"]
    r = client.post("/api/v1/analyses", json={"image_id": image_id, "context": {"patient_name": "X"}})
    assert r.status_code == 422


def test_library_endpoint_validates_seed_data(client):
    r = client.get("/api/v1/library")
    assert r.status_code == 200
    assert len(r.json()) >= 4
    assert client.get("/api/v1/library?category=arrhythmia").json()[0]["slug"] == "rung-nhi"
