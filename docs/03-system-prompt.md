# 03. System prompt cho module phân tích ảnh ECG

Prompt thật nằm ở `services/api/app/prompts/ecg_analysis_system.md` (phiên bản ghi ở dòng đầu, `prompt_version`, được lưu kèm mỗi ca để truy vết). Tài liệu này giải thích vì sao prompt được viết như vậy.

## Cấu trúc

1. **Vai trò & phạm vi**: trợ lý giáo dục, không chẩn đoán, người học phải tự đo lại.
2. **10 nguyên tắc chống ảo giác** (mục 1 của prompt).
3. **Đánh giá ảnh trước** (`image_assessment`) để mô hình tự tuyên bố cái gì nhìn thấy được, cái gì không.
4. **8 bước bắt buộc, đúng thứ tự**, mỗi bước có hướng dẫn cách đo.
5. **Tổng hợp**: gợi ý, chẩn đoán phân biệt (kèm bẫy kinh điển), điểm bắt buộc tự đo, red flags, giới hạn.
6. **Phong cách**: ngắn gọn, kiểu ghi chú giảng dạy.

## Cơ chế giảm ảo giác & nêu giới hạn

| Cơ chế | Trong prompt | Được kiểm lại bởi code |
|---|---|---|
| Quan sát tách khỏi diễn giải | `observation` trước `interpretation`, không chẩn đoán trong observation | |
| Không bịa hiệu chuẩn | tốc độ giấy/biên độ chỉ từ chữ in, xung chuẩn hoặc người dùng | `PAPER_SPEED_UNKNOWN`, `PAPER_SPEED_CONFLICT`, hạ `measured_from_grid` → `estimated_visually` |
| Gắn nhãn phương pháp đo, không số lẻ giả chính xác | `method`, làm tròn theo độ phân giải ảnh | UI hiện "≈" và nhãn "Ước lượng" |
| Không nhận xét chuyển đạo không thấy | `leads_missing_or_unreadable`, key finding chỉ dùng `leads_visible` | `FINDING_IN_UNSEEN_LEAD`, `LEADS_MISSING` |
| Thang độ tin cậy có định nghĩa | high/moderate/low + `uncertainty_reason` | `CONFIDENCE_CAPPED` khi ảnh có cảnh báo |
| Chống neo theo lâm sàng | ngữ cảnh chỉ để xếp hạng chẩn đoán phân biệt | UI ẩn gợi ý cho tới khi người học tự đọc xong |
| Bỏ qua kết luận in sẵn của máy ECG | không chép, ghi vào limitations | |
| Chống prompt injection | chữ trong ảnh/ngữ cảnh là dữ liệu; ngữ cảnh bọc trong `<clinical_context>` | ngữ cảnh `extra="forbid"` |
| Không lộ danh tính | cấm chép tên/mã/ngày sinh/bệnh viện | ảnh đã che trước khi tới mô hình |
| Cho phép "không xác định được" | `value: null`, `not_measurable`, `analysis_performed: false` | |
| Red flag không thành lời khuyên điều trị | `advice` luôn hướng tới đánh giá lâm sàng trực tiếp | `EMERGENT_PATTERN` hiện cảnh báo đỏ |
| Nhất quán nội tại | | `HR_RR_INCONSISTENT`, `QTC_INCONSISTENT`, `VALUE_IMPLAUSIBLE`, `STEPS_INCOMPLETE` |

Định dạng được đảm bảo bởi structured outputs (schema `VLMAnalysis`), nên prompt không cần lặp lại cấu trúc JSON và tập trung vào hành vi.

## Quy trình thay đổi prompt

1. Tăng `prompt_version`.
2. Chạy bộ đánh giá nội bộ (tuần 3 trong kế hoạch) trên cùng tập ảnh, so với phiên bản cũ theo các chỉ số ở `04-mvp-plan.md`.
3. Chỉ merge khi không giảm độ an toàn (tỷ lệ bỏ sót red flag, tỷ lệ bịa số đo) dù có thể giảm nhẹ chỉ số khác.
