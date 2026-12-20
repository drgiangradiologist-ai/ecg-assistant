# 01. Kiến trúc hệ thống

## Tổng quan

```
Trình duyệt (Next.js App Router)
 ├─ /guide     Checklist 8 bước, chế độ "tự đọc trước"
 ├─ /library   Thư viện mẫu (JSON đã kiểm duyệt, SSG)
 └─ /analyze   Ẩn danh → che thông tin → upload → chất lượng → ngữ cảnh → kết quả
        │  (ảnh đã mã hóa lại PNG trên trình duyệt: mất EXIF/GPS, vùng che đã "đốt" vào pixel)
        ▼
FastAPI (services/api)
 ├─ POST /api/v1/images        sanitize (strip metadata) → Tầng 1 Quality Gate → lưu PNG sạch
 ├─ POST /api/v1/analyses      orchestrator: Tầng 1 → Tầng 2 VLM → post-checks → Tầng 3 slot
 ├─ GET  /api/v1/analyses/:id  lịch sử ca
 ├─ POST /api/v1/analyses/:id/review   bác sĩ chấm kết quả (đánh giá nội bộ)
 └─ GET  /api/v1/library[/:slug]
        │
        ├─ SQLite + thư mục ảnh (MVP) → Postgres + object storage (sau MVP)
        └─ Anthropic Messages API (structured outputs, claude-opus-5-5)
```

Luồng upload tách 2 bước có chủ đích: người dùng thấy báo cáo chất lượng ảnh **trước khi** tốn một lượt gọi VLM.

## Pipeline AI lai 3 tầng

| Tầng | Vị trí code | Vai trò | Khi lỗi |
|---|---|---|---|
| 0. Ẩn danh | `components/RedactionCanvas.tsx`, `services/anonymize.py` | Mã hóa lại ảnh ở trình duyệt **và** máy chủ, bỏ toàn bộ metadata; người dùng tô đen thông tin hành chính; bắt buộc tick xác nhận | Từ chối 422 |
| 1. Quality Gate | `services/quality_gate.py` | Độ phân giải, độ mờ (variance of Laplacian), sáng/tối, tương phản, phát hiện lưới (FFT + tỷ lệ pixel hồng), hướng ảnh | `block` → không gọi VLM; `warn` → vẫn phân tích nhưng giới hạn độ tin cậy |
| 2. Structured VLM | `services/vlm_client.py` + `prompts/ecg_analysis_system.md` | Ép trả JSON đúng `VLMAnalysis` (SDK kiểm tra schema), 8 bước, quan sát → diễn giải, độ tin cậy, chẩn đoán phân biệt, điểm bắt buộc tự đo | Lỗi/ từ chối → `status=error`, không có kết quả giả |
| Post-check | `services/postcheck.py` | Luật tất định chống ảo giác: dấu hiệu ở chuyển đạo không thấy, tốc độ giấy chưa rõ/mâu thuẫn, HR↔RR, QTc↔QT/RR (Bazett), giá trị phi sinh lý, giới hạn độ tin cậy theo chất lượng ảnh, nêu bật red flag | Thêm cảnh báo, hạ độ tin cậy |
| 3. Digitization (slot) | `pipeline/digitization.py` | Giao diện `Digitizer` sẵn sàng cho: phát hiện bố cục → tách nét → tín hiệu 12×N → 1D-CNN/ResNet (huấn luyện trên PTB-XL) → so khớp với VLM | MVP trả `not_available` |

## Quyết định thiết kế chính

- **Một nguồn sự thật cho schema**: Pydantic trong `services/api/app/models/`. `scripts/export_schemas.py` sinh `packages/schemas/*.schema.json`; CI fail nếu schema bị lệch. Type TS trong `apps/web/lib/types.ts` phản chiếu schema.
- **VLM có thể thay thế**: `VLMClient` là Protocol; `MockVLMClient` cho phép làm UI/CI không cần API key (`ECG_VLM_MODE=mock`).
- **Gọi Claude**: `client.beta.messages.parse(..., output_format=VLMAnalysis)` với `thinking: adaptive`, `effort: high`, system prompt cố định đặt đầu và cache được, `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) để khi bộ lọc an toàn từ chối thì API tự chạy lại trên mô hình dự phòng. Ảnh được thu nhỏ còn cạnh dài 2400 px để giữ lưới đọc được.
- **Không lưu ảnh gốc**: chỉ PNG đã làm sạch được ghi đĩa; `Storage.purge_older_than()` xóa theo `ECG_RETENTION_DAYS`.
- **Disclaimer ở mọi lớp**: banner layout mọi trang, trong chính đối tượng kết quả (`AnalysisResult.disclaimer`), header HTTP `X-Educational-Use-Only`, và trong prompt.

## Bảo mật & tuân thủ (MVP)

- Ngữ cảnh lâm sàng `extra="forbid"`: không có trường tên/mã/ngày sinh; gửi trường lạ → 422.
- Giới hạn 15 MB, chống decompression bomb (`MAX_IMAGE_PIXELS`), chỉ JPEG/PNG/WEBP, nhận dạng theo nội dung chứ không theo đuôi file.
- Văn bản trong ảnh được prompt coi là dữ liệu (chống prompt injection qua ảnh).
- Việc còn lại trước khi dùng ngoài nhóm thử nghiệm: xác thực người dùng, rate limit, OCR tự động phát hiện chữ định danh còn sót, nhật ký truy cập, rà soát pháp lý về dữ liệu y tế (Nghị định 13/2023 về bảo vệ dữ liệu cá nhân).
