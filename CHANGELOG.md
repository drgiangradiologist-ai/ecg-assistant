# CHANGELOG

Mọi nội dung lâm sàng trong dự án đang ở trạng thái **draft** (chưa được duyệt chuyên môn).
Không ai ngoài người duyệt chuyên môn được đổi trạng thái sang `approved`.

Người duyệt chuyên môn: _[điền tên, chuyên khoa, cơ sở công tác]_

## [Chưa phát hành] – P3: tài liệu kiến trúc bản máy chủ

Chỉ có tài liệu, không đổi mã: [`docs/05-server-architecture.md`](docs/05-server-architecture.md).
- Pipeline máy chủ xử lý trong RAM, không lưu ảnh gốc; OCR máy chủ làm lưới an toàn thứ hai.
- Bộ luật cảnh báo độc lập (tầng 5): không nhận đầu ra VLM, kết quả cuối = luật ∪ AI, AI không xóa hay hạ mức cảnh báo của luật; bất biến được kiểm thử trong CI (kiểm thử thuộc tính, kiểm thử vàng, cấm import).
- Kế hoạch đánh giá (PTB-XL, ảnh chụp thực tế, tập làm giàu red flag, tập OCR) với ngưỡng nghiệm thu đề xuất.
- Bảng thời hạn xóa từng loại dữ liệu, audit log chỉ ghi thêm có chuỗi băm.
- Tuân thủ: ghi nhận Nghị định 13/2023/NĐ-CP đã được thay bằng Luật BVDLCN 91/2025/QH15 và Nghị định 356/2025/NĐ-CP từ 01/01/2026; thêm Luật Trí tuệ nhân tạo 134/2025/QH15 (hiệu lực 01/03/2026).

### Cần người duyệt xác nhận (P3)
- Ngưỡng của bộ luật khởi đầu (mục 4.4), nhất là nhịp chậm < 40 l/ph và nhịp nhanh > 150 l/ph (chưa có nguồn cụ thể).
- Ngưỡng nghiệm thu đánh giá (mục 5.2), nhất là sai số đo cho phép.

### Cần pháp chế xác nhận (P3)
- Khung pháp lý hiện hành và số điều cụ thể (tài liệu dựa trên tóm tắt thứ cấp).
- Căn cứ xử lý khi người tải ảnh không phải bệnh nhân; CTIA khi gửi ảnh cho Anthropic API; thời hạn thông báo vi phạm; mọi thời hạn lưu; phân loại theo Luật Trí tuệ nhân tạo và quy định phần mềm thiết bị y tế.

## [Chưa phát hành] – P2: công cụ đo trên ảnh và gợi ý che thông tin

### Công cụ đo (`apps/web/components/ImageViewer.tsx`)
- **Chỉnh nghiêng** ảnh ±15° (thanh trượt, bước 0,5°; phím `[` `]`) trước khi hiệu chuẩn. Lớp đo không xoay theo ảnh, nên "ngang trên màn hình" là ngang theo lưới đã chỉnh.
- **Hiệu chuẩn đa ô**: người dùng nhập N ô lớn (1–20, mặc định 5), bấm 2 điểm cách nhau N ô lớn; px/mm = khoảng cách / (N × 5 mm). Có thể hiệu chuẩn nhiều lần, giá trị dùng là trung bình.
- **Caliper khoảng** (RR, PR, QRS, QT, khác): 2 điểm, tính theo chiều ngang, hiện ms theo tốc độ giấy.
- **Đo ST**: bấm 1 điểm trên đường đẳng điện (đoạn PR/TP), rồi bấm điểm J; hiện độ chênh mm và mV (theo biên độ), dương là chênh lên.
- Tốc độ giấy và biên độ chỉnh ngay trong công cụ; ms và mV được tính lại khi đổi.
- **Ghi theo chuyển đạo**: mỗi phép đo lưu kèm chuyển đạo và loại; bảng tổng hợp lấy **trung bình 3 lần đo gần nhất** cho mỗi chuyển đạo và loại, nhắc khi chưa đủ 3 nhịp; có RR thì tính tần số, có cả RR và QT cùng chuyển đạo thì tính QTc Bazett và Fridericia.
- **Xuất CSV** (UTF-8 có BOM để mở bằng Excel; có thêm nút sao chép CSV vì một số khung nhúng chặn tải xuống) và **xuất ảnh PNG** (ảnh đã chỉnh nghiêng kèm các phép đo và dòng cảnh báo "chỉ dùng học tập").
- **Phím tắt**: K kéo, C hiệu chuẩn, M đo khoảng, S đo ST, + / − phóng to/thu nhỏ, 0 vừa khung, [ ] xoay, Z hoàn tác, Esc bỏ điểm đang chọn. Phím tắt không chạy khi đang gõ trong ô nhập.

### Gợi ý che thông tin bằng OCR (`components/RedactionCanvas.tsx`, `lib/ocr.ts`)
- Nút "Gợi ý vùng có chữ (OCR)" chạy Tesseract.js 7 (tiếng Việt + tiếng Anh) trong Web Worker **ngay trên trình duyệt**; bộ chạy và dữ liệu ngôn ngữ được tự lưu trữ trong `public/ocr` (sao chép từ npm khi build bằng `scripts/copy-ocr-assets.mjs`, dữ liệu ngôn ngữ lưu dạng base64 `.txt` để mọi máy chủ tĩnh đều phục vụ được), nên ảnh không gửi đi đâu và không gọi CDN.
- Gợi ý hiện thành khung cam (nên che) hoặc khung xanh (nhãn chuyển đạo, "25 mm/s", "10 mm/mV": nên giữ). **Không vùng nào bị che cho đến khi người dùng bấm "Che"** từng vùng hoặc "Che tất cả vùng cam"; có thể bỏ qua từng gợi ý; vẫn vẽ tay như cũ.
- Ảnh xuất ra chỉ gồm ảnh gốc và các vùng đen đã xác nhận (không dính khung gợi ý). Nút tiếp tục ghi rõ số gợi ý chưa xử lý.
- Lọc gợi ý có độ tin cậy < 45% để giảm nhận nhầm sóng ECG thành chữ.

### Kiểm thử
- Playwright ở 1280 px và 375 px trên ảnh thử có lưới 10 px/mm: OCR tìm đúng dòng họ tên + mã bệnh nhân trong khoảng 6 giây; hiệu chuẩn 2 lần qua 10 ô lớn cho 10,00 px/mm; 3 nhịp RR 200 px → 800 ms, QT 100 px → 400 ms, ST +20 px → +2,0 mm (+0,20 mV); tần số 75 l/ph, QTc Bazett 447 ms, Fridericia 431 ms; xoay, xuất CSV, xuất ảnh đều chạy; không gọi mạng ra ngoài; không lỗi/cảnh báo console; không tràn ngang.

### Cần người duyệt xác nhận (P2)
- Ngưỡng tin cậy OCR 45% và quy tắc "nên giữ" (nhãn chuyển đạo, giá trị kèm mm/s, mm/mV, Hz).
- Ghi chú: OCR có thể bỏ sót chữ viết tay, chữ nghiêng, chữ chồng lên sóng; người dùng vẫn phải tự kiểm tra.

## [Chưa phát hành] – P1: thư viện mở rộng và Quiz

### Thư viện (55 mẫu, `apps/web/data/library.json`)
- Mở rộng từ 4 lên **55 mẫu**, giữ schema 1.0.0; mọi mẫu `review.status = "draft"` và hiện nhãn "Chưa được duyệt chuyên môn".
- Nhóm: bình thường và biến thể (4), rối loạn nhịp (13), block (10), dày/lớn buồng (6), thiếu máu/nhồi máu (13), điện giải/thuốc/thiết bị (9).
- Nhóm "Khác" (viêm màng ngoài tim, thuyên tắc phổi, Brugada, Takotsubo, bệnh cơ tim phì đại, hạ thân nhiệt) nằm trong nhóm gần nhất của schema và gắn thẻ `khac` để lọc, vì schema 1.0.0 không có nhóm "khác".
- Mỗi mẫu có: thông số, dấu hiệu mấu chốt (`is_mandatory`), chẩn đoán phân biệt có `related_slug` tới mẫu đối chiếu (đã kiểm tra tự động: mọi liên kết đều trỏ tới mẫu có thật), bẫy thường gặp, điểm giảng dạy, `reference_answers` đủ 8 bước.
- Thêm trường tùy chọn `references` (danh sách tài liệu lâm sàng) vào schema; trang chi tiết hiện "Tài liệu tham khảo", ý nghĩa lâm sàng và thẻ.
- STEMI thành dưới: thêm dấu hiệu thất phải (V4R; thận trọng nitrat/lợi tiểu), ST chênh xuống V1–V3 nghĩ thành sau, block AV đi kèm; thêm mẫu riêng "Nhồi máu thất phải".
- Ảnh: chưa có ảnh ECG thật có giấy phép (máy chủ PhysioNet/PTB-XL không truy cập được từ môi trường làm việc). Mọi mẫu dùng ảnh minh họa chung, ghi rõ "Ảnh minh họa, không phải ECG thật của mẫu này" trên trang và trong `sources` (license `own-work`).
- Bộ lọc thư viện: nhóm, độ khó, thẻ, ô tìm kiếm không dấu (gõ "nhoi mau" vẫn tìm được "Nhồi máu").

### Quiz (`#quiz` ở bản dùng thử, `/quiz` ở bản có máy chủ)
- Bốn dạng câu hỏi dựng từ thư viện: (a) chọn chẩn đoán từ mô tả ECG, (b) điền giá trị đo (tần số từ RR, PR, QRS từ số ô nhỏ, QTc Bazett từ QT và RR) với dung sai, (c) chọn tất cả dấu hiệu mấu chốt bắt buộc (nhiều đáp án), (d) cặp đối chiếu.
- Vì chưa có ảnh thật, câu hỏi "nhìn ECG" dùng mô tả ECG (nhịp, thông số, dấu hiệu) thay cho ảnh.
- Chấm điểm, giải thích, liên kết về mẫu. 16 cặp đối chiếu (ví dụ viêm màng ngoài tim và STEMI thành dưới, tăng kali và T tối cấp, tái cực sớm và STEMI thành trước, Mobitz I và Mobitz II).
- Tiến bộ lưu trong localStorage (có try/catch): điểm theo bước đọc, mẫu hay sai, lịch ôn lặp lại ngắt quãng kiểu Leitner (5 hộp: 1, 2, 4, 8, 16 ngày; trả lời sai thì quay về hộp 1 và ôn lại sau 10 phút).
- Bốn chế độ: ngẫu nhiên, ôn tập đến hạn, mẫu hay sai, cặp đối chiếu.

### Kiểm thử
- Thêm `services/api/tests/test_library_content.py`: 40–60 mẫu, slug/id duy nhất, `related_slug` hợp lệ, mọi mẫu draft, có `references` và đủ 8 `reference_answers`, có ít nhất một dấu hiệu bắt buộc.

### Cần người duyệt xác nhận (P1)
- **Toàn bộ nội dung 55 mẫu** (thông số điển hình, dấu hiệu mấu chốt, cách phân biệt, đáp án tham khảo). Mẫu tiện duyệt trước: các mẫu gắn thẻ "Cấp cứu" (19 mẫu).
- Các chỗ trong nội dung có ghi "cần người duyệt xác nhận": ngưỡng T âm ở vận động viên, tỉ số ST/T ở V6 trong viêm màng ngoài tim, tỉ số T/QRS trong phình thất, khoảng thời gian ghi lặp lại ECG khi nghi T tối cấp, ngưỡng kali theo từng giai đoạn, danh sách thuốc gây QT dài, thuật ngữ "block ba bó", diễn đạt chống chỉ định gắng sức trong Wellens, thuật toán Vereckei.
- Nguồn tham khảo cho tăng kali máu và hạ thân nhiệt hiện chỉ là bài tổng quan; cần người duyệt chọn nguồn chuẩn.
- Dung sai trong Quiz: tần số ± 5% (tối thiểu ± 3 l/ph), PR và QRS ± 10 ms, QTc ± 15 ms.
- Ánh xạ nhóm "Khác" vào nhóm của schema (ví dụ thuyên tắc phổi đặt trong "Dày / lớn buồng tim", hạ thân nhiệt trong "Điện giải / ngộ độc thuốc").

## [Chưa phát hành] – P0: sửa lỗi và nội dung lâm sàng

### Sửa lỗi
- **Đáp án tham khảo không bao giờ hiện**: checklist nhận prop `reference` nhưng không nơi nào truyền vào.
  - Thêm trường `reference_answers` (theo id bước: `rhythm`, `rate`, `axis`, `p_wave_pr`, `qrs`, `st_t`, `qtc`, `territory`) vào schema mẫu thư viện
    (Pydantic `services/api/app/models/library.py`, TS `apps/web/lib/types.ts`, JSON Schema `packages/schemas/library-item.schema.json` sinh lại).
    Trường là tùy chọn nên `schema_version` vẫn là `1.0.0`.
  - Bổ sung đáp án tham khảo cho cả 4 mẫu hiện có và truyền vào checklist ở trang chi tiết mẫu (`LibraryDetail`).
  - Trang "Hướng dẫn đọc" chung không truyền đáp án nên không hiện đáp án tham khảo.
- Checklist không còn ghi đè tiến độ đã lưu bằng trạng thái rỗng khi tải trang; tiến độ cũ được ghép đúng khi số mục checklist thay đổi.

### Nội dung checklist 8 bước (`apps/web/lib/reading-steps.ts`)
- Mỗi bước giữ `goal`, `checklist`, `normal`, `pitfalls`, `prompt`, và có thêm `criteria`: danh sách tiêu chuẩn/ngưỡng, **mỗi mục gắn nguồn** và cờ "cần người duyệt xác nhận". Phần này hiện sau khi mở gợi ý, kèm nhãn "Chưa được duyệt chuyên môn".
- Bước 1: kiểm tra đảo điện cực tay (P âm ở DI, P dương ở aVR), phân biệt với tim sang phải.
- Bước 3: thêm LAFB, LPFB với ngưỡng trục và hình dạng QRS.
- Bước 4: số cụ thể cho lớn nhĩ trái (thành phần âm của P ở V1 sâu > 1 mm, rộng > 40 ms; P ≥ 120 ms có khía) và lớn nhĩ phải (P pulmonale).
- Bước 5: QRS 3 khoảng (< 110 / 110 đến < 120 / ≥ 120 ms); Q bệnh lý theo UDMI-4; Sokolow-Lyon, Cornell (theo giới, lưu ý tuổi); dày thất phải; điện thế thấp; tiêu chuẩn RBBB, LBBB.
- Bước 6: ngưỡng ST chênh lên theo giới/tuổi ở V2–V3; ST chênh xuống; các dạng tương đương STEMI (T tối cấp, de Winter, Wellens, nhồi máu thành sau, ST chênh lên aVR kèm chênh xuống lan tỏa, Sgarbossa và Smith-Sgarbossa trong LBBB/nhịp máy).
- Bước 7: một bộ ngưỡng QTc thống nhất theo giới (AHA/ACCF/HRS 2009: ≥ 450 ms nam, ≥ 460 ms nữ; ≤ 390 ms ngắn), QTc > 500 ms nguy cơ cao, QT ngắn, JT khi QRS rộng, phương pháp tiếp tuyến, trung bình nhiều nhịp khi rung nhĩ.
- Bước 8: thêm V7–V9, V3R–V4R; nhắc ghi V4R, tìm thành sau và block AV khi STEMI thành dưới.

### Chặn gõ bừa và tự đánh giá
- Câu trả lời tự đọc phải ≥ 8 ký tự **và** ≥ 2 từ khác nhau (`isMeaningfulAnswer`), nên "aaaaaaaa" không mở được gợi ý.
- Sau khi mở gợi ý, người học tự đánh giá **Đúng / Gần đúng / Sai** cho từng bước; lưu trong localStorage cùng tiến độ (có try/catch), hiện tổng kết ở đầu checklist và nhãn ở từng bước.

### Kết quả phân tích mô phỏng
- Watermark "MÔ PHỎNG" lặp phủ toàn bộ khu vực kết quả khi `model_info.mode = "mock"`.
- Ảnh người dùng tải lên **không bao giờ** nhận kết quả mẫu (STEMI):
  - Bản dùng thử: sau bước chất lượng là màn hình "Chế độ demo: chưa phân tích thật" kèm công cụ đo trên ảnh và checklist 8 bước (không có đáp án).
  - Bản có máy chủ ở chế độ mock: giao diện cũng chuyển sang màn hình trên thay vì hiện fixture.
  - Kết quả mẫu chỉ hiện khi bấm "Xem kết quả mẫu", kèm nhãn "ca minh họa có sẵn, không phải ảnh của bạn".
- Sửa mock cho nhất quán lâm sàng: bỏ mô tả "T dẹt ở DII" trong ca ST chênh lên cấp; QT ghi là kém tin cậy vì ST chênh lên dính vào T, đo thô ở V5
  (`apps/web/data/analysis-result.example.json`, `packages/schemas/examples/…`, `services/api/app/pipeline/mock_vlm_output.json`).

## Nội dung cần người duyệt xác nhận

Tất cả mục dưới đây đang là draft. Các ngưỡng gắn nhãn "cần người duyệt xác nhận" trong giao diện được đánh dấu ★.

### Nguồn
- Đề bài yêu cầu Định nghĩa toàn cầu lần 4 (UDMI-4, 2018). **Định nghĩa toàn cầu lần 5 (UDMI-5) đã công bố tháng 8/2026.** Bản tóm tắt cho biết ngưỡng ST chênh lên không đổi và UDMI-5 có thêm phần dấu hiệu ECG của tắc động mạch vành cấp (T tối cấp, de Winter, Wellens…). Mình chưa đọc được nguyên văn phần ECG của UDMI-5, nên checklist vẫn dẫn UDMI-4 và ghi chú UDMI-5 ở chỗ liên quan. Cần người duyệt chọn nguồn chuẩn và đối chiếu bản gốc.
- Hướng dẫn ACS: dẫn ESC 2023 và ACC/AHA 2025.

### Ngưỡng số
| Bước | Nội dung | Nguồn | Ghi chú |
|---|---|---|---|
| 2 | Nhịp chậm/nhanh xoang < 60 / > 100 l/ph (AHA gợi ý giới hạn dưới 50) ★ | AHA/ACCF/HRS 2007 Part I | Chọn một quy ước |
| 3 | LAFB: trục −45° đến −90°, qR aVL, đỉnh R aVL ≥ 45 ms, QRS < 120 ms | AHA 2009 Part III | |
| 3 | LPFB: trục +90° đến +180°, rS DI/aVL, qR DIII/aVF | AHA 2009 Part III | |
| 4 | Lớn nhĩ trái: P ≥ 120 ms; thành phần âm V1 ≥ 1 mm và ≥ 40 ms ★ | AHA 2009 Part V | Đề bài ghi "> 1 mm, > 40 ms"; bản gốc dùng ≥ — cần thống nhất |
| 4 | Lớn nhĩ phải: P DII > 2,5 mm; P dương V1/V2 > 1,5 mm ★ | AHA 2009 Part V | |
| 4 | Block AV độ 1: PR > 200 ms | AHA 2007 Part I | |
| 5 | QRS < 110 / 110 đến < 120 / ≥ 120 ms | AHA 2009 Part III | |
| 5 | Q bệnh lý: Q > 20 ms hoặc QS ở V2–V3; Q ≥ 30 ms và ≥ 1 mm ở nhóm khác ★ | UDMI-4 | Đề bài ghi "Q ≥ 20 ms", UDMI-4 ghi "> 0,02 s" |
| 5 | Sokolow-Lyon ≥ 35 mm; RaVL ≥ 11 mm; ngưỡng tuổi > 35 hay > 40 ★ | AHA 2009 Part V | |
| 5 | Cornell > 28 mm nam, > 20 mm nữ ★ | AHA 2009 Part V | |
| 5 | Dày thất phải: R V1 ≥ 7 mm, R/S V1 > 1, trục phải (> 90° hay > 110°), S V5–V6 ≥ 7 mm ★ | AHA 2009 Part V | Chọn bộ tiêu chuẩn |
| 5 | Điện thế thấp: < 5 mm mọi chuyển đạo chi, < 10 mm mọi chuyển đạo ngực ★ | AHA 2009 Part V | |
| 6 | ST chênh lên: ≥ 1 mm (trừ V2–V3); V2–V3: ≥ 2 mm nam ≥ 40, ≥ 2,5 mm nam < 40, ≥ 1,5 mm nữ | UDMI-4 (UDMI-5 giữ nguyên) | |
| 6 | ST chênh xuống ≥ 0,5 mm; T đảo > 1 mm | UDMI-4 | |
| 6 | Thành sau: V7–V9 ≥ 0,5 mm (≥ 1 mm nam < 40) ★ | UDMI-4, ESC 2023 | |
| 6 | Thất phải: V3R–V4R ≥ 0,5 mm (≥ 1 mm nam < 30) ★ | UDMI-4 | |
| 6 | ST chênh xuống ≥ 1 mm ở ≥ 8 chuyển đạo + ST chênh lên aVR/V1 | ESC 2023 | |
| 6 | de Winter: ST chênh xuống chếch lên 1–3 mm V1–V6, aVR chênh lên 1–2 mm ★ | de Winter 2008 | |
| 6 | Wellens: ST < 1 mm, T hai pha/đảo sâu V2–V3 ★ | de Zwaan 1982 | |
| 6 | T tối cấp (định tính) ★ | ESC 2023, UDMI-5 | |
| 6 | Sgarbossa: 5/3/2 điểm, ≥ 3 điểm | Sgarbossa 1996 | |
| 6 | Smith-Sgarbossa: ST/S ≤ −0,25 ★ | Smith 2012 | |
| 7 | QTc kéo dài ≥ 450 ms nam, ≥ 460 ms nữ; QT ngắn ≤ 390 ms | AHA 2009 Part IV | Bộ ngưỡng thống nhất duy nhất trong ứng dụng |
| 7 | QTc > 500 ms hoặc tăng > 60 ms: nguy cơ xoắn đỉnh cao | AHA/ACCF 2010 | |
| 7 | Ngưỡng JT/JTc khi QRS rộng ★ | AHA 2009 Part IV | Chưa ghi số, chờ người duyệt |
| 7 | Hội chứng QT ngắn: QTc ≤ 360 ms + tiêu chí khác; ≤ 320 ms ★ | ESC 2022 VA | |
| 7 | Rung nhĩ: số nhịp lấy trung bình (5–10) ★ | — | |

### Nội dung khác
- Đáp án tham khảo (`reference_answers`) của 4 mẫu: nhịp xoang bình thường, rung nhĩ, STEMI thành dưới, tăng kali máu.
- Mẫu STEMI thành dưới: nhắc thận trọng nitrat/lợi tiểu khi nhồi máu thất phải.
- Mock kết quả phân tích (ca STEMI thành dưới): mô tả QT kém tin cậy.
