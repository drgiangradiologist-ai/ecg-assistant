"""Write JSON Schemas + example payloads to packages/schemas from the Pydantic models.

Run from services/api:  python -m scripts.export_schemas
"""

from __future__ import annotations

import io
import json
from pathlib import Path

from PIL import Image

from app.config import Settings
from app.models.analysis import AnalysisResult, ClinicalContext, VLMAnalysis
from app.models.library import LibraryItem
from app.pipeline.orchestrator import analyze_image
from app.services.quality_gate import run_quality_gate
from app.services.vlm_client import MockVLMClient

OUT = Path(__file__).resolve().parents[3] / "packages" / "schemas"


def _write(path: Path, data: dict | list) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote", path.relative_to(OUT.parents[1]))


def main() -> None:
    (OUT / "examples").mkdir(parents=True, exist_ok=True)
    for name, model in {
        "vlm-analysis": VLMAnalysis,
        "analysis-result": AnalysisResult,
        "library-item": LibraryItem,
    }.items():
        schema = model.model_json_schema(mode="serialization")
        schema["$schema"] = "https://json-schema.org/draft/2020-12/schema"
        schema["$id"] = f"https://ecg-assistant.local/schemas/{name}.schema.json"
        _write(OUT / f"{name}.schema.json", schema)

    # Example AnalysisResult produced by the real pipeline in mock mode.
    buf = io.BytesIO()
    Image.new("RGB", (1600, 900), "white").save(buf, format="PNG")
    quality = run_quality_gate(buf.getvalue(), Settings())
    result = analyze_image(
        image_id="img_example",
        png_bytes=buf.getvalue(),
        quality=quality.model_copy(update={"status": "pass", "issues": []}),
        context=ClinicalContext(age_years=58, sex="male", chief_complaint="Đau ngực 2 giờ"),
        vlm=MockVLMClient(),
    )
    data = json.loads(result.model_dump_json())
    data["case_id"], data["created_at"] = "case_example", "2026-12-20T15:30:00Z"
    _write(OUT / "examples" / "analysis-result.example.json", data)

    library = json.loads((OUT.parents[1] / "apps" / "web" / "data" / "library.json").read_text(encoding="utf-8"))
    _write(OUT / "examples" / "library-item.example.json", library[0])


if __name__ == "__main__":
    main()
