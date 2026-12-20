# ECG Assistant

Trợ lý hỗ trợ **học tập** và đối chiếu đọc điện tâm đồ 12 chuyển đạo cho sinh viên y và bác sĩ.

> ⚠️ Không phải công cụ chẩn đoán, không thay thế đánh giá của bác sĩ, không dùng cho quyết định cấp cứu.

3 phân hệ: **Hướng dẫn đọc 8 bước** (checklist tương tác, chế độ tự đọc trước) · **Thư viện mẫu** (thông số, dấu hiệu mấu chốt, chẩn đoán phân biệt, nguồn/giấy phép) · **Phân tích ảnh tải lên** (ẩn danh → quality gate → VLM có cấu trúc → post-check chống ảo giác).

## Cấu trúc thư mục

```
ecg-assistant/
├── apps/web/                      Next.js 16 (App Router) + TypeScript + Tailwind 4
│   ├── app/
│   │   ├── layout.tsx             Disclaimer banner trên mọi trang
│   │   ├── guide/                 Module 1: quy trình 8 bước
│   │   ├── library/[slug]/        Module 2: danh sách + chi tiết mẫu
│   │   └── analyze/               Module 3: luồng phân tích ảnh
│   ├── components/
│   │   ├── ReadingChecklist.tsx   (a) Checklist đọc ECG, "tự đọc trước khi mở gợi ý"
│   │   ├── RedactionCanvas.tsx    Che thông tin + mã hóa lại ảnh trên trình duyệt (xóa EXIF)
│   │   ├── ImageViewer.tsx        Zoom/pan + hiệu chuẩn 1 ô lớn + thước đo ms/mV
│   │   ├── ClinicalContextForm.tsx Tuổi, giới, triệu chứng, thuốc, tốc độ giấy, gain
│   │   ├── UploadFlow.tsx         4 bước: ẩn danh → che → chất lượng & ngữ cảnh → kết quả
│   │   └── AnalysisResultView.tsx (c) UI kết quả có cảnh báo, độ tin cậy, ẩn gợi ý tới khi tự đọc
│   ├── data/library.json          Dữ liệu thư viện (validate bởi backend)
│   └── lib/                       types.ts, reading-steps.ts, api.ts, labels.ts
├── services/api/                  FastAPI (Python 3.11+)
│   ├── app/
│   │   ├── models/                Pydantic = nguồn sự thật của schema
│   │   ├── routers/images.py      (b) POST /api/v1/images: upload + strip EXIF + quality gate
│   │   ├── routers/analyses.py    POST /api/v1/analyses, lịch sử ca, review nội bộ
│   │   ├── services/anonymize.py  Xóa toàn bộ metadata bằng cách mã hóa lại pixel
│   │   ├── services/quality_gate.py   Tầng 1
│   │   ├── services/vlm_client.py     Tầng 2 (Claude, structured outputs) + mock
│   │   ├── services/postcheck.py      Luật tất định chống ảo giác
│   │   ├── pipeline/orchestrator.py   Điều phối Tầng 1 → 2 → post-check → 3
│   │   ├── pipeline/digitization.py   Tầng 3: khe cắm digitization → 1D-CNN
│   │   └── prompts/ecg_analysis_system.md  System prompt (có version)
│   ├── scripts/export_schemas.py  Sinh packages/schemas từ Pydantic
│   └── tests/                     20 test: ẩn danh, quality gate, post-check, API
├── packages/schemas/              JSON Schema + ví dụ (sinh tự động)
├── docs/                          01 kiến trúc · 02 đặc tả dữ liệu · 03 system prompt · 04 kế hoạch MVP · 05 kiến trúc máy chủ
├── docker-compose.yml, .env.example, .github/workflows/ci.yml
```

## Chạy thử

```bash
# Backend (chế độ mock, không cần API key)
cd services/api
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
pytest -q
uvicorn app.main:app --reload --port 8000     # http://localhost:8000/docs

# Frontend
cd apps/web
npm install
npm run dev                                    # http://localhost:3000
```

Bật phân tích thật: `ECG_VLM_MODE=live`, rồi đăng nhập bằng `ant auth login` (hoặc đặt `ANTHROPIC_API_KEY`). Mặc định dùng `claude-opus-5-5`, `effort=high`.

Docker: `cp .env.example .env && docker compose up --build`.

Khi sửa model Pydantic: `cd services/api && python -m scripts.export_schemas`, rồi cập nhật `apps/web/lib/types.ts`.

## Bản dùng thử tĩnh (không cần máy chủ)

`cd apps/web && npm run build:demo` tạo thư mục `out/`: một trang duy nhất định tuyến bằng `#hash`, ảnh xử lý ngay trên trình duyệt, kết quả phân tích là dữ liệu mô phỏng. Khi đưa lên máy chủ không cho phép thư mục bắt đầu bằng `_`, đổi `_next/` thành tên khác và thay chuỗi `_next/` trong `index.html` và các file JS tương ứng.
