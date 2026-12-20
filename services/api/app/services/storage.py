"""Case history storage (MVP: SQLite + local files).

Only the *sanitized* PNG is ever written to disk; the original upload stays in
memory. Swap for Postgres + S3-compatible storage later without changing callers.
"""

from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

from app.models.analysis import AnalysisResult
from app.models.quality import QualityReport

SCHEMA = """
CREATE TABLE IF NOT EXISTS images (
    id TEXT PRIMARY KEY,
    sha256 TEXT NOT NULL,
    width INTEGER, height INTEGER,
    quality_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY,
    image_id TEXT NOT NULL REFERENCES images(id),
    status TEXT NOT NULL,
    result_json TEXT NOT NULL,
    reviewer_label TEXT,          -- filled by clinicians during internal evaluation
    reviewer_notes TEXT,
    created_at TEXT NOT NULL
);
"""


class Storage:
    def __init__(self, data_dir: Path):
        self.dir = data_dir
        (self.dir / "images").mkdir(parents=True, exist_ok=True)
        self.db_path = self.dir / "ecg.sqlite3"
        with self._conn() as c:
            c.executescript(SCHEMA)

    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def save_image(self, png: bytes, sha256: str, width: int, height: int, quality: QualityReport) -> str:
        image_id = f"img_{uuid.uuid4().hex}"
        (self.dir / "images" / f"{image_id}.png").write_bytes(png)
        with self._conn() as c:
            c.execute(
                "INSERT INTO images VALUES (?,?,?,?,?,?)",
                (image_id, sha256, width, height, quality.model_dump_json(), _now()),
            )
        return image_id

    def load_image(self, image_id: str) -> tuple[bytes, QualityReport] | None:
        if not image_id.startswith("img_") or not image_id[4:].isalnum():
            return None
        path = self.dir / "images" / f"{image_id}.png"
        with self._conn() as c:
            row = c.execute("SELECT quality_json FROM images WHERE id=?", (image_id,)).fetchone()
        if row is None or not path.exists():
            return None
        return path.read_bytes(), QualityReport.model_validate_json(row["quality_json"])

    def save_case(self, result: AnalysisResult) -> None:
        with self._conn() as c:
            c.execute(
                "INSERT INTO cases (id, image_id, status, result_json, created_at) VALUES (?,?,?,?,?)",
                (result.case_id, result.image_id, result.status.value, result.model_dump_json(), _now()),
            )

    def get_case(self, case_id: str) -> AnalysisResult | None:
        with self._conn() as c:
            row = c.execute("SELECT result_json FROM cases WHERE id=?", (case_id,)).fetchone()
        return AnalysisResult.model_validate_json(row["result_json"]) if row else None

    def list_cases(self, limit: int = 50) -> list[dict]:
        with self._conn() as c:
            rows = c.execute(
                "SELECT id, image_id, status, reviewer_label, created_at FROM cases ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [dict(r) for r in rows]

    def add_review(self, case_id: str, label: str, notes: str | None) -> bool:
        with self._conn() as c:
            cur = c.execute(
                "UPDATE cases SET reviewer_label=?, reviewer_notes=? WHERE id=?", (label, notes, case_id)
            )
        return cur.rowcount == 1

    def purge_older_than(self, days: int) -> int:
        cutoff = (datetime.now(UTC) - timedelta(days=days)).isoformat()
        with self._conn() as c:
            old = [r["id"] for r in c.execute("SELECT id FROM images WHERE created_at < ?", (cutoff,))]
            c.execute("DELETE FROM cases WHERE image_id IN (SELECT id FROM images WHERE created_at < ?)", (cutoff,))
            c.execute("DELETE FROM images WHERE created_at < ?", (cutoff,))
        for image_id in old:
            (self.dir / "images" / f"{image_id}.png").unlink(missing_ok=True)
        return len(old)


def _now() -> str:
    return datetime.now(UTC).isoformat()


def result_to_json(result: AnalysisResult) -> dict:
    return json.loads(result.model_dump_json())
