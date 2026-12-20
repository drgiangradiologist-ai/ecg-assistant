# 04. Kế hoạch triển khai MVP 4 tuần

Giả định đội: 1 full-stack dev, 1 dev backend/AI (có thể là cùng một người), 1–2 bác sĩ tim mạch/nội khoa làm cố vấn chuyên môn (~4 giờ/tuần), 5–10 sinh viên/bác sĩ trẻ thử nghiệm ở tuần 4.

Trạng thái khi bắt đầu: khung code trong repo này đã chạy được (backend 20 test đạt, frontend build đạt, luồng upload → kết quả chạy ở chế độ mock).

## Tuần 1: Nền tảng & Hướng dẫn đọc

| Việc | Chi tiết |
|---|---|
| Hạ tầng | Repo, CI (`.github/workflows/ci.yml`), môi trường staging (Docker Compose), quản lý secrets, `ECG_VLM_MODE=live` trên staging |
| Module 1 | Bác sĩ duyệt nội dung 8 bước (`lib/reading-steps.ts`): checklist, giá trị bình thường, bẫy; thêm hình minh họa cho từng bước |
| Khung UI | Layout, disclaimer mọi trang, responsive mobile, tiếng Việt chuẩn thuật ngữ |
| Dữ liệu | Chốt danh sách 25–30 pattern cho thư viện; tải PTB-XL, viết script dựng ảnh 12 chuyển đạo (3×4+1, 25 mm/s, 10 mm/mV) |

**Nghiệm thu:** checklist 8 bước được bác sĩ ký duyệt; chế độ "tự đọc trước" khóa gợi ý đúng; tiến độ lưu khi tải lại trang; CI xanh; staging truy cập được.

## Tuần 2: Thư viện & Pipeline phân tích

| Việc | Chi tiết |
|---|---|
| Module 2 | Nhập ≥ 20 mục thư viện đủ trường schema, ảnh dựng từ PTB-XL, ghi nguồn/giấy phép; trang chi tiết, lọc theo nhóm, liên kết chẩn đoán phân biệt; tìm kiếm theo tên/tag |
| Module 3 | Bật VLM thật, ghi log token/độ trễ/chi phí mỗi ca; xử lý lỗi, từ chối, timeout; thu thập tập đánh giá 60–100 ảnh ECG đã ẩn danh (chụp điện thoại + scan, có ảnh xấu cố ý) kèm đáp án của bác sĩ |
| Ẩn danh | Kiểm thử che thông tin trên điện thoại (cảm ứng); thêm bước xem lại ảnh trước khi gửi |

**Nghiệm thu:** ≥ 20 mục `in_review` trở lên, 100% có nguồn/giấy phép hợp lệ (CI validate `library.json`); 100% ảnh tải lên không còn EXIF/GPS (test tự động); p95 thời gian phân tích < 60 s; lỗi VLM hiển thị thông báo rõ, không bao giờ hiện kết quả giả.

## Tuần 3: Đánh giá an toàn & tinh chỉnh

| Việc | Chi tiết |
|---|---|
| Đánh giá nội bộ | Chạy toàn bộ tập đánh giá; bác sĩ chấm từng ca qua `POST /analyses/{id}/review` (agree / partially / disagree / unusable) |
| Chỉ số | (a) độ nhạy red flag (STEMI, block AV cao độ, QRS rộng nhanh, QTc > 500, tăng K⁺); (b) tỷ lệ gợi ý chính đúng/chấp nhận được; (c) tỷ lệ số đo "bịa" (báo `measured_from_grid` khi lưới không đọc được); (d) hiệu chỉnh độ tin cậy (ca `high` sai bao nhiêu %); (e) quality gate: tỷ lệ chặn đúng ảnh xấu / chặn nhầm ảnh tốt |
| Tinh chỉnh | Ngưỡng quality gate trong `config.py`; sửa prompt (tăng `prompt_version`); thêm luật post-check cho lỗi lặp lại |
| UX kết quả | Bác sĩ góp ý cách trình bày cảnh báo, thứ tự thông tin |

**Nghiệm thu (ngưỡng đề xuất, bác sĩ cố vấn chốt lại):** độ nhạy red flag ≥ 90% trên tập đánh giá; 0 ca red flag cấp cứu bị gắn `high` cho chẩn đoán lành tính; ≥ 70% ca "agree/partially agree"; ca có độ tin cậy `high` đúng ≥ 85%; quality gate chặn ≥ 90% ảnh không đọc được và chặn nhầm ≤ 10% ảnh tốt. Không đạt → không mở cho người dùng thử, ghi rõ giới hạn.

## Tuần 4: Thử nghiệm người dùng & phát hành MVP

| Việc | Chi tiết |
|---|---|
| Bảo mật | Đăng nhập (email/SSO trường), rate limit, giới hạn kích thước, CORS chặt, xóa dữ liệu theo `ECG_RETENTION_DAYS`, chính sách quyền riêng tư & điều khoản sử dụng |
| Pilot | 5–10 người dùng, 1 tuần; khảo sát SUS + câu hỏi về mức tin tưởng quá mức; theo dõi tỷ lệ mở gợi ý trước khi tự đọc |
| Vận hành | Dashboard chi phí/độ trễ/lỗi; quy trình báo lỗi chuyên môn; sao lưu |
| Tài liệu | Hướng dẫn sử dụng, trang "Giới hạn của công cụ" |

**Nghiệm thu:** toàn bộ luồng 3 module chạy trên production; disclaimer hiện trên mọi trang và mọi kết quả; không có lỗi mức nghiêm trọng mở; SUS ≥ 70; báo cáo pilot + danh sách việc giai đoạn 2.

## Rủi ro chính

| # | Rủi ro | Mức | Giảm thiểu |
|---|---|---|---|
| R1 | VLM ảo giác số đo/dấu hiệu, người học tin quá mức | Cao | Structured output + post-check + hạ độ tin cậy + "bắt buộc tự đo lại" + ẩn gợi ý tới khi tự đọc + đánh giá tuần 3 trước khi mở |
| R2 | Lọt thông tin bệnh nhân trong pixel (tên, mã in trên ECG) | Cao | Che trên trình duyệt + xác nhận bắt buộc + prompt cấm chép; giai đoạn 2: OCR tự động phát hiện chữ định danh và chặn |
| R3 | Bị dùng như công cụ chẩn đoán/cấp cứu | Cao | Disclaimer nhiều lớp, red flag chỉ hướng tới khám trực tiếp, không đưa điều trị, điều khoản sử dụng, giới hạn đối tượng (đăng nhập trường/bệnh viện) |
| R4 | Ảnh điện thoại chất lượng kém (nghiêng, bóng, cong giấy) | Trung bình | Quality gate + hướng dẫn chụp; giai đoạn 2: tự nắn phối cảnh |
| R5 | Bản quyền ảnh thư viện | Trung bình | Bắt buộc trường `sources.license`, ưu tiên PTB-XL (CC BY 4.0) dựng lại, review trước khi `approved` |
| R6 | Chi phí/độ trễ VLM | Trung bình | Quality gate chặn trước khi gọi, cache system prompt, thu nhỏ ảnh, theo dõi chi phí mỗi ca, giới hạn lượt/người/ngày |
| R7 | Thiếu thời gian bác sĩ duyệt nội dung | Trung bình | Lên lịch cố định từ tuần 1, ưu tiên 20 pattern quan trọng nhất |
| R8 | Quy định pháp lý (dữ liệu sức khỏe, thiết bị y tế phần mềm) | Trung bình | Định vị rõ là công cụ giáo dục, không lưu ảnh gốc, tham vấn pháp chế của trường/bệnh viện trước khi mở rộng |

## Sau MVP (giai đoạn 2)

Tầng 3 digitization + 1D-CNN trên PTB-XL, so khớp với VLM; OCR chặn thông tin định danh; chế độ quiz có chấm điểm; so sánh với ECG cũ; Postgres + object storage; bảng điều khiển cho giảng viên.
