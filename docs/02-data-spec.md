# 02. Đặc tả dữ liệu & JSON Schema

File schema đầy đủ (sinh tự động, đừng sửa tay):

- `packages/schemas/vlm-analysis.schema.json`: đầu ra bắt buộc của VLM (Tầng 2)
- `packages/schemas/analysis-result.schema.json`: kết quả backend trả cho client
- `packages/schemas/library-item.schema.json`: một mục thư viện
- Ví dụ: `packages/schemas/examples/*.example.json`

Nguồn: `services/api/app/models/{analysis,quality,library}.py`. Đổi model → chạy `python -m scripts.export_schemas` → cập nhật `apps/web/lib/types.ts`.

## 1. `VLMAnalysis` (mô hình phải trả về)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `image_assessment` | object | `is_ecg`, `layout`, `leads_visible[]`, `leads_missing_or_unreadable[]`, `grid_visible`, `calibration_pulse_visible`, `paper_speed_mm_s` + `paper_speed_source` (`printed_on_image`/`user_provided`/`unknown`), `gain_mm_mv` + `gain_source`, `artifacts[]`, `readable_enough` |
| `analysis_performed` | bool | `false` nếu không phải ECG / không đọc được |
| `not_performed_reason` | string\|null | |
| `steps[8]` | `StepFinding` | đúng thứ tự `rhythm, rate, axis, p_wave_pr, qrs, st_t, qtc, territory` |
| `key_findings[]` | `{finding, leads[], evidence}` | `evidence` = bằng chứng thị giác cụ thể |
| `primary_impression` | `{label, confidence, rationale}`\|null | luôn diễn đạt dạng "Gợi ý…" |
| `differentials[]` | `{diagnosis, supporting[], against[], confidence}` | bắt buộc có cả ủng hộ lẫn chống lại |
| `must_verify_on_paper[]` | `{item, reason}` | ≥ 3 mục |
| `red_flags[]` | `{flag, urgency: routine\|urgent\|emergent, advice}` | `advice` không bao giờ là chỉ định điều trị |
| `limitations[]` | string[] | ≥ 1 mục |

`StepFinding`: `step`, `observation` (chỉ mô tả), `measurements[]`, `interpretation`, `confidence` (`low|moderate|high`), `uncertainty_reason` (bắt buộc khi không phải `high`).

`Measurement`: `name` (`PR`, `QRS`, `QT`, `RR`, `QTc_Bazett`, `heart_rate`, `axis`, `ST_elevation`…), `value` (null nếu không đo được), `unit` (`ms|bpm|deg|mm|mV`), `method` (`measured_from_grid|estimated_visually|not_measurable`), `leads[]`.

Lưu ý structured outputs: mọi object `additionalProperties: false`; không dùng `minimum/maxLength` trong schema gửi đi (SDK tự loại bỏ và kiểm tra phía client). Các ràng buộc ngữ nghĩa (8 bước, nhất quán số đo) do `postcheck.py` kiểm.

## 2. `AnalysisResult` (backend → client)

```jsonc
{
  "schema_version": "1.0.0",
  "case_id": "case_…", "image_id": "img_…", "created_at": "ISO-8601",
  "status": "completed | blocked_by_quality_gate | not_performed | error",
  "disclaimer": "…",
  "context": { "age_years": 58, "sex": "male", "chief_complaint": "…", "medications": null,
               "paper_speed_mm_s": 25, "gain_mm_mv": null },
  "quality_gate": { "status": "pass|warn|block", "issues": [{"code","severity","message"}],
                    "metrics": {"width","height","blur_score","brightness_mean","contrast_std","grid_score","red_grid_ratio"},
                    "requires_user_confirmation": ["paper_speed_mm_s","gain_mm_mv","patient_identifiers_removed"] },
  "vlm": { /* VLMAnalysis sau post-check (độ tin cậy có thể đã bị hạ) */ },
  "post_checks": [{ "code": "PAPER_SPEED_UNKNOWN", "severity": "info|warning|critical", "message": "…" }],
  "digitization": { "status": "not_available", "model": null, "predictions": [] },
  "model_info": { "provider": "anthropic", "model": "claude-opus-5-5", "prompt_version": "ecg-analysis-v1.0.0", "mode": "live" }
}
```

Mã post-check: `STEPS_INCOMPLETE`, `FINDING_IN_UNSEEN_LEAD`, `LEADS_MISSING`, `PAPER_SPEED_CONFLICT`, `PAPER_SPEED_UNKNOWN`, `HR_RR_INCONSISTENT`, `QTC_INCONSISTENT`, `VALUE_IMPLAUSIBLE`, `CONFIDENCE_CAPPED`, `GRID_DISAGREEMENT`, `EMERGENT_PATTERN`, `QUALITY_BLOCK`, `VLM_ERROR`.

Mã quality gate: `RESOLUTION_LOW`, `BLUR_SEVERE` (block), `BLUR_MODERATE`, `TOO_DARK`, `OVEREXPOSED`, `LOW_CONTRAST` (block), `GRID_NOT_DETECTED`, `PORTRAIT_ORIENTATION`.

## 3. `LibraryItem`

| Trường | Ghi chú |
|---|---|
| `id`, `slug`, `title_vi`, `title_en` | slug tiếng Việt không dấu |
| `category` | `normal`, `arrhythmia`, `ischemia_infarction`, `conduction_block`, `chamber_enlargement`, `electrolyte_drug` |
| `subcategory`, `difficulty` (`basic|intermediate|advanced`), `summary`, `tags[]` | |
| `images[]` | `src, alt, width, height, paper_speed_mm_s, gain_mm_mv, layout`; ảnh đã ẩn danh |
| `parameters` | `rate_bpm, pr_ms, qrs_ms, qtc_ms, axis_deg` dạng `{min,max,typical}` + `rhythm` |
| `key_features[]` | `{feature, leads[], is_mandatory}`: mandatory = bắt buộc để gọi tên pattern |
| `differentials[]` | `{diagnosis, how_to_distinguish, related_slug}` → liên kết chéo |
| `teaching_points[]`, `pitfalls[]`, `clinical_relevance` | |
| `sources[]` (≥ 1) | `{name, url, license, attribution, retrieved_at, modifications}`; `license` ∈ `CC0-1.0, CC-BY-4.0, CC-BY-SA-4.0, CC-BY-NC-SA-4.0, public-domain, own-work, written-permission` |
| `review` | `{status: draft|in_review|approved|retired, reviewed_by[], reviewed_at, notes}`; UI gắn nhãn "chưa duyệt" nếu khác `approved` |

Quy tắc nguồn ảnh: chỉ nhận ảnh có giấy phép rõ ràng. Gợi ý nguồn chính là **PTB-XL** (PhysioNet, CC BY 4.0): dựng ảnh từ tín hiệu số nên kiểm soát được tốc độ giấy/biên độ và không có thông tin bệnh nhân. Ảnh CC BY-NC-SA chỉ dùng nếu dự án phi thương mại và giữ nguyên giấy phép khi chia sẻ lại. 4 mục mẫu hiện tại dùng ảnh minh họa placeholder, trạng thái `draft`.
