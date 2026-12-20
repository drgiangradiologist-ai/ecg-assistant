# 05. Kiến trúc bản máy chủ (P3, bản thiết kế)

> **Trạng thái:** bản nháp thiết kế, chưa triển khai. Mọi ngưỡng lâm sàng ghi "cần người duyệt xác nhận". Mọi thời hạn lưu trữ và mọi điểm pháp lý ghi "cần pháp chế xác nhận". Tài liệu này không phải ý kiến pháp lý.
>
> **Người duyệt chuyên môn:** [điền tên, chuyên khoa, cơ sở công tác]
> **Người duyệt pháp chế:** [điền tên, đơn vị]

Tài liệu mô tả cách đưa "Trợ lý ECG" từ bản dùng thử chạy hoàn toàn trên trình duyệt lên bản có máy chủ, có tài khoản và gọi mô hình thị giác (VLM). Định vị sản phẩm giữ nguyên: **công cụ học tập, không chẩn đoán, không dùng cho quyết định cấp cứu**. Tài liệu kế thừa [01-architecture.md](01-architecture.md) và [04-mvp-plan.md](04-mvp-plan.md). Khi có chỗ khác nhau, tài liệu này ghi đè.

## 1. Nguyên tắc thiết kế

| # | Nguyên tắc | Hệ quả kỹ thuật |
|---|---|---|
| N1 | Không lưu ảnh gốc | Ảnh gốc chỉ tồn tại trong bộ nhớ trình duyệt. Máy chủ chỉ nhận ảnh đã che và mã hóa lại, rồi mã hóa lại lần nữa trong RAM. Byte nhận được không bao giờ ghi xuống đĩa. |
| N2 | Cảnh báo theo quy tắc độc lập với AI | Bộ luật tất định chạy riêng, đầu vào riêng. Kết quả của AI chỉ được **thêm** cảnh báo, không được xóa, hạ mức hay đổi lời cảnh báo của luật. |
| N3 | Tối thiểu hóa dữ liệu | Không có trường tên, mã bệnh nhân, ngày sinh (schema `extra="forbid"`). Tuổi theo nhóm, không theo ngày. Log không chứa nội dung ảnh hay văn bản tự do. |
| N4 | Mọi thứ có hạn xóa | Mỗi loại dữ liệu có thời hạn lưu (mục 6). Một job xóa chạy hằng ngày, có kiểm thử. |
| N5 | Truy vết được | Mỗi kết quả ghi rõ phiên bản mô hình, prompt, bộ luật, ngưỡng. Audit log chỉ ghi thêm và có chuỗi băm (mục 7). |
| N6 | Học trước, gợi ý sau | Giữ luồng hiện tại: người học tự đọc 8 bước và tự đo trước, sau đó mới mở gợi ý của AI. |

## 2. Sơ đồ tổng thể

```
Trình duyệt (Next.js)
 ├─ Tầng 0a  Che thông tin: OCR cục bộ (tesseract.js) gợi ý vùng → người dùng xác nhận → "đốt" vào pixel
 ├─ Tầng 0b  Mã hóa lại PNG trên canvas (mất EXIF/GPS/ICC), ảnh gốc giải phóng khỏi bộ nhớ
 ├─ Đo tay   ImageViewer: hiệu chuẩn, compa RR/QT, ST → số đo của người học (JSON)
 └─ Gửi      PNG đã che + số đo của người học + ngữ cảnh tối thiểu (TLS 1.2+)
        │
        ▼
API Gateway (rate limit, kích thước tối đa, xác thực phiên)
        │
        ▼
FastAPI (services/api), xử lý trong RAM
 ├─ Tầng 0c  Kiểm tra nội dung (magic bytes, giới hạn pixel), mã hóa lại lần 2, OCR máy chủ kiểm tra lần 2
 │           (còn chữ định danh → chặn 422, yêu cầu che lại)
 ├─ Tầng 1   Quality Gate (độ mờ, lưới, sáng, hướng) → block / warn / pass
 ├─ Tầng 2   Số hóa tín hiệu (Digitizer, khi có) → khoảng RR/PR/QRS/QT tự động
 ├─ Tầng 3   VLM có cấu trúc (Claude, structured outputs) → VLMAnalysis
 ├─ Tầng 4   Post-check tất định (đã có: postcheck.py)
 ├─ Tầng 5   Bộ luật cảnh báo độc lập (rules engine) ← số đo người học + số hóa, KHÔNG đọc VLM
 └─ Hợp nhất  Cảnh báo cuối = luật ∪ AI (AI không xóa được luật) → AnalysisResult
        │
        ├─ Postgres: kết quả JSON, nhãn đánh giá của bác sĩ, audit log (bảng riêng, chỉ INSERT)
        ├─ Object storage: PNG đã che, chỉ khi người dùng chọn "lưu ca", mã hóa lúc lưu, tự xóa theo hạn
        └─ Anthropic API: chỉ PNG đã che + ngữ cảnh tối thiểu (chuyển dữ liệu ra nước ngoài, xem mục 8)
```

## 3. Pipeline chi tiết

| Tầng | Nơi chạy | Đầu vào | Đầu ra | Dữ liệu giữ lại | Khi lỗi |
|---|---|---|---|---|---|
| 0a Che thông tin | Trình duyệt | Ảnh gốc | Ảnh đã che | Không | Bắt buộc tick xác nhận đã che |
| 0b Mã hóa lại | Trình duyệt | Ảnh đã che | PNG sạch | Không | Không gửi được |
| 0c Kiểm tra máy chủ | API, RAM | PNG sạch | PNG mã hóa lại | Không (chỉ băm SHA-256 để chống gửi trùng, xóa theo hạn) | 415/413/422 |
| 1 Quality Gate | API | PNG | QualityReport | Trong kết quả | `block` thì dừng, không gọi VLM |
| 2 Số hóa | Worker | PNG | Tín hiệu + khoảng đo tự động | Chỉ số đo, không giữ tín hiệu | `not_available`, luật vẫn chạy với số đo của người học |
| 3 VLM | Worker → Anthropic | PNG + ngữ cảnh | VLMAnalysis | Trong kết quả | `status=error`, không bao giờ hiện kết quả giả |
| 4 Post-check | API | VLMAnalysis + QualityReport | VLMAnalysis đã hạ độ tin cậy + cảnh báo | Trong kết quả | Không thể lỗi (hàm thuần) |
| 5 Luật độc lập | API | Số đo người học, số đo số hóa, ngữ cảnh | RuleAlert[] | Trong kết quả | Luật lỗi thì hiện "không kiểm tra được", không im lặng |

**Ghi chú về OCR máy chủ (0c):** dùng cùng logic `isLabelOnly()` như trình duyệt (nhãn chuyển đạo, đơn vị được giữ). Chỉ chặn khi phát hiện chuỗi có dạng định danh (chuỗi chữ hoa dài, mã số ≥ 6 chữ số, ngày tháng). Ngưỡng tin cậy khởi đầu 45%, giống bản trình duyệt (**cần người duyệt xác nhận**). OCR máy chủ là lưới an toàn thứ hai, không thay thế việc người dùng tự che.

**Hàng đợi:** tầng 2 và 3 chạy trong worker (ví dụ Celery/RQ hoặc tác vụ nền của FastAPI). Ảnh trong hàng đợi chỉ nằm trong RAM hoặc trên tmpfs, có TTL ngắn (đề xuất 15 phút, **cần pháp chế xác nhận**), và xóa ngay khi xong.

## 4. Bộ luật cảnh báo độc lập (AI không ghi đè được)

### 4.1 Vì sao tách riêng

VLM có thể bỏ sót hoặc "trấn an" sai. Post-check hiện tại (tầng 4) chỉ kiểm tra tính nhất quán **của chính đầu ra VLM**, nên nếu VLM bỏ sót thì post-check cũng không thấy. Tầng 5 dùng nguồn số đo khác (người học tự đo bằng compa, và số hóa tín hiệu khi có), nên vẫn bật cảnh báo khi AI im lặng.

### 4.2 Bất biến (invariants) bắt buộc

1. Tầng 5 **không nhận** `VLMAnalysis` làm đầu vào. Hàm luật có chữ ký `evaluate(measurements, context) -> list[RuleAlert]`, không có tham số VLM.
2. `final_alerts = rule_alerts ∪ vlm_red_flags`. Không có đường code nào xóa, gộp làm mất, hay hạ `severity` của một `RuleAlert`.
3. Khi luật và AI mâu thuẫn (ví dụ luật báo QTc > 500 ms, AI ghi QT bình thường), giao diện hiện cả hai, đặt cảnh báo của luật lên trên, kèm dòng "Hai nguồn không khớp: hãy tự đo lại".
4. Ngữ cảnh lâm sàng do người dùng nhập không tắt được luật (không có cờ "bỏ qua cảnh báo").
5. Mỗi `RuleAlert` ghi `rule_id`, `rule_version`, `inputs` (giá trị và nguồn đo), `threshold`, `threshold_source` (mã nguồn trong `SOURCES` của `reading-steps.ts`), `review_status` của ngưỡng.

Kiểm thử bắt buộc trong CI:
- **Kiểm thử thuộc tính:** sinh ngẫu nhiên `VLMAnalysis` (kể cả đầu ra "mọi thứ bình thường"), chứng minh tập `RuleAlert` cuối không đổi.
- **Kiểm thử vàng:** mỗi luật có ca ngay dưới ngưỡng, đúng ngưỡng, trên ngưỡng.
- **Kiểm thử kiến trúc:** import-linter cấm `app/services/rules/` import `app/services/vlm_client` hay `VLMAnalysis`.

### 4.3 Schema đề xuất (Pydantic, thêm vào `app/models/analysis.py`)

```python
class MeasurementSource(StrEnum):
    learner_caliper = "learner_caliper"   # người học đo bằng ImageViewer
    digitizer = "digitizer"               # tầng số hóa
    user_entered = "user_entered"         # người dùng gõ tay

class RuleInput(Strict):
    name: str            # "QTc_Bazett", "HR", "QRS", "ST_elevation_mm"...
    value: float
    unit: str
    lead: Lead | None
    source: MeasurementSource

class RuleAlert(Strict):
    rule_id: str                 # "R-QTC-500"
    rule_version: str            # "2026.12.0"
    severity: Literal["critical", "warning", "info"]
    message: str                 # tiếng Việt, kèm tên tiếng Anh trong ngoặc
    inputs: list[RuleInput]
    threshold: str               # "> 500 ms"
    threshold_source: str        # "AHA2010_QT"
    threshold_review: Literal["draft", "approved"]  # luôn "draft" tới khi người duyệt xác nhận

# AnalysisResult thêm: rule_alerts: list[RuleAlert], rules_version: str
```

### 4.4 Bộ luật khởi đầu

Tất cả ngưỡng dưới đây lấy từ bảng P0 trong `CHANGELOG.md` và `lib/reading-steps.ts`, cùng nguồn. **Tất cả cần người duyệt xác nhận** trước khi bật cho người dùng.

| Mã luật | Điều kiện | Mức | Nguồn ngưỡng |
|---|---|---|---|
| R-QTC-500 | QTc (Bazett hoặc Fridericia) > 500 ms | critical | AHA2010_QT |
| R-QTC-LONG | QTc ≥ 450 ms (nam) / ≥ 460 ms (nữ), ≤ 500 ms | warning | AHA2009_IV |
| R-QTC-SHORT | QTc ≤ 390 ms | warning | AHA2009_IV |
| R-WCT | QRS ≥ 120 ms **và** HR > 100 l/ph | critical | AHA2009_III, ESC2022_VA |
| R-BRADY-SEVERE | HR < 40 l/ph | critical | cần người duyệt xác nhận ngưỡng |
| R-TACHY-150 | HR > 150 l/ph | warning | cần người duyệt xác nhận ngưỡng |
| R-ST-ELEV | ST chênh lên tại điểm J ở ≥ 2 chuyển đạo liền kề, vượt ngưỡng UDMI theo chuyển đạo, tuổi, giới | critical | UDMI4 (UDMI5 không đổi ngưỡng) |
| R-ST-DEP | ST chênh xuống ≥ 0,5 mm ở ≥ 2 chuyển đạo liền kề | warning | UDMI4 |
| R-PR-LONG | PR > 200 ms | info | AHA2009_I |
| R-QRS-WIDE | QRS ≥ 120 ms | warning | AHA2009_III |
| R-SPEED-UNKNOWN | Chưa hiệu chuẩn hoặc chưa biết tốc độ giấy | warning | Luật hệ thống, không phải ngưỡng lâm sàng |

Nguyên tắc nội dung: lời cảnh báo không đưa ra điều trị. Mức `critical` luôn kèm câu đã có trong post-check `EMERGENT_PATTERN`: "Nếu đây là bệnh nhân thật, không chờ công cụ này: báo ngay bác sĩ phụ trách và xử trí theo quy trình của cơ sở."

Phiên bản hóa: ngưỡng nằm trong một file dữ liệu (`rules/thresholds.yaml`) có `version`, `sources`, `review.status`. Đổi ngưỡng thì tăng version, kết quả cũ vẫn giữ version cũ.

## 5. Kế hoạch đánh giá

### 5.1 Tập dữ liệu

| Tập | Nội dung | Mục đích |
|---|---|---|
| E1 – PTB-XL dựng ảnh | Dựng ảnh 12 chuyển đạo từ fold kiểm thử khuyến nghị của PTB-XL (CC BY 4.0), có nhãn SCP-ECG | Độ nhạy, độ đặc hiệu theo nhóm chẩn đoán; sai số đo so với giá trị chuẩn của tín hiệu |
| E2 – Ảnh chụp thực tế | 100–200 ảnh ECG đã ẩn danh: điện thoại, scan, có ảnh xấu cố ý (nghiêng, bóng, cong giấy) | Quality gate, OCR che thông tin, độ bền với ảnh thật |
| E3 – Ca red flag | Tập làm giàu các ca STEMI và tương đương STEMI, block AV cao độ, QRS rộng nhanh, QTc > 500, tăng K⁺ | Độ nhạy red flag với khoảng tin cậy chấp nhận được |
| E4 – Kiểm thử OCR | Ảnh có chữ định danh tổng hợp (tên, mã, ngày) ở nhiều vị trí, phông, độ nghiêng | Tỷ lệ phát hiện vùng định danh; tỷ lệ che nhầm nhãn chuyển đạo |

Đáp án: 2 bác sĩ đọc độc lập, bác sĩ thứ 3 phân xử. Đo độ đồng thuận giữa người đọc (kappa) để biết trần hiệu năng hợp lý.

### 5.2 Chỉ số và ngưỡng nghiệm thu đề xuất

Các ngưỡng dưới đây kế thừa `04-mvp-plan.md`. **Cần người duyệt xác nhận** trước khi dùng làm điều kiện mở cho người dùng.

| Chỉ số | Cách đo | Ngưỡng đề xuất |
|---|---|---|
| Độ nhạy red flag (hệ thống cuối, luật ∪ AI) | Trên E3, kèm khoảng tin cậy 95% (Wilson) | ≥ 90%, cận dưới CI ≥ 80% |
| Ca red flag bị AI gắn "lành tính" độ tin cậy cao | Đếm trên E1 + E3 | 0 ca |
| Sai số đo (RR, PR, QRS, QT) | Bland–Altman so với chuẩn PTB-XL; báo sai số trung bình và giới hạn đồng thuận 95% | cần người duyệt xác nhận (gợi ý: QRS ±20 ms, QT ±40 ms) |
| Hiệu chỉnh độ tin cậy | Tỷ lệ đúng theo từng mức low / moderate / high | Mức high đúng ≥ 85% |
| Quality gate | Chặn đúng ảnh không đọc được / chặn nhầm ảnh tốt (E2) | ≥ 90% / ≤ 10% |
| OCR che thông tin | Tỷ lệ vùng định danh được gợi ý (E4); tỷ lệ che nhầm nhãn | ≥ 95% / ≤ 5%, cần người duyệt xác nhận |
| Bất biến luật | Kiểm thử thuộc tính mục 4.2 | 100%, bắt buộc trong CI |

Phân tích nhóm con: ảnh chụp và ảnh scan, tốc độ 25 và 50 mm/s, nam và nữ, nhóm tuổi, mức chất lượng ảnh. Kết quả kém ở nhóm nào thì ghi vào trang "Giới hạn của công cụ".

### 5.3 Đánh giá lại và giám sát

- Mỗi lần đổi mô hình, prompt (`prompt_version`) hay bộ luật: chạy lại E1–E4 như một cổng hồi quy. Không đạt thì không triển khai.
- Sau triển khai: bác sĩ chấm ngẫu nhiên một tỷ lệ ca mỗi tuần qua `POST /analyses/{id}/review`; bảng theo dõi tỷ lệ "disagree", tỷ lệ luật và AI mâu thuẫn, tỷ lệ bị quality gate chặn.
- Kênh báo lỗi chuyên môn ngay trong trang kết quả.

## 6. Dữ liệu và thời hạn xóa

Tất cả thời hạn là **đề xuất, cần pháp chế xác nhận**.

| Loại dữ liệu | Nơi lưu | Thời hạn | Ghi chú |
|---|---|---|---|
| Ảnh gốc | Không lưu (chỉ RAM trình duyệt) | 0 | Nguyên tắc N1 |
| Byte ảnh máy chủ nhận | RAM / tmpfs của worker | Xóa ngay khi xử lý xong, tối đa 15 phút | Không ghi xuống đĩa thường |
| PNG đã che, khi người dùng không chọn lưu | Không lưu | 0 | Mặc định |
| PNG đã che, khi người dùng chọn "lưu ca" | Object storage, mã hóa lúc lưu | 30 ngày (`ECG_RETENTION_DAYS`, hiện là 30) | Người dùng xóa được bất cứ lúc nào |
| Kết quả phân tích (JSON) | Postgres | 30 ngày, hoặc đến khi người dùng xóa | Không có định danh |
| Ca dùng cho đánh giá chất lượng | Postgres + object storage, tách riêng | Theo đề cương đánh giá, cần đồng ý riêng | Không mặc định |
| Tài khoản (email, vai trò) | Postgres | Đến khi xóa tài khoản + 30 ngày | |
| Audit log | Bảng chỉ ghi thêm | 12 tháng | Không chứa ảnh, kết quả hay văn bản tự do |
| Hồ sơ sự cố vi phạm dữ liệu | Kho tài liệu nội bộ | Tối thiểu 5 năm sau khi khắc phục | Theo Nghị định 356/2025 (nguồn thứ cấp, cần pháp chế xác nhận) |
| Log ứng dụng | Hệ thống log | 14 ngày | Không ghi body request |
| Sao lưu | Kho sao lưu mã hóa | 30 ngày, vòng xoay | Dữ liệu đã xóa sẽ hết khỏi sao lưu sau tối đa 30 ngày |

Job xóa: chạy hằng ngày, ghi số bản ghi đã xóa vào audit log, có kiểm thử tích hợp (tạo bản ghi quá hạn, chạy job, khẳng định đã mất).

## 7. Audit log

**Sự kiện ghi:** đăng nhập/đăng xuất; tạo ca; gọi VLM (mô hình, prompt_version, số token, độ trễ, trạng thái); OCR máy chủ chặn ảnh; luật cảnh báo kích hoạt (rule_id, version); bác sĩ chấm ca; người dùng xem, tải, xóa ca; yêu cầu của chủ thể dữ liệu (truy cập, xóa, rút đồng ý); thay đổi cấu hình, ngưỡng, quyền; job xóa chạy.

**Trường:** `event_id`, `ts` (UTC), `actor_id` (ID nội bộ, không phải email), `actor_role`, `action`, `object_type`, `object_id`, `outcome`, `request_id`, `ip_prefix` (rút gọn, ví dụ /24), `prev_hash`, `hash`.

**Không ghi:** ảnh, nội dung kết quả, ngữ cảnh lâm sàng, văn bản tự do, email, IP đầy đủ.

**Toàn vẹn:** bảng chỉ cho phép INSERT (quyền DB tách riêng), mỗi dòng chứa băm của dòng trước (chuỗi băm). Một job hằng ngày kiểm tra chuỗi và xuất điểm neo băm ra nơi lưu khác. Chỉ vai trò "kiểm toán" đọc được.

## 8. Tuân thủ pháp luật Việt Nam

> **Cập nhật quan trọng:** yêu cầu ban đầu nêu Nghị định 13/2023/NĐ-CP. Từ 01/01/2026, khung pháp lý hiện hành là **Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15** (hiệu lực 01/01/2026) và **Nghị định 356/2025/NĐ-CP** (ban hành 31/12/2025, hiệu lực 01/01/2026), **thay thế Nghị định 13/2023/NĐ-CP**. Ngoài ra **Luật Trí tuệ nhân tạo số 134/2025/QH15** có hiệu lực từ 01/03/2026. Bảng dưới đây dựa trên các bản tóm tắt thứ cấp (PwC, EY, cổng thông tin tỉnh Hà Tĩnh), chưa đối chiếu toàn văn. **Toàn bộ mục này cần pháp chế xác nhận.**

| Yêu cầu | Cách đáp ứng trong thiết kế | Trạng thái |
|---|---|---|
| Dữ liệu sức khỏe là dữ liệu cá nhân nhạy cảm | Coi mọi ảnh ECG và kết quả là dữ liệu nhạy cảm, kể cả đã che, vì có thể còn khả năng nhận dạng lại | Áp dụng mặc định |
| Đồng ý của chủ thể dữ liệu, không đặt sẵn "đồng ý" | Ô đồng ý không tick sẵn, tách riêng: (a) xử lý ảnh, (b) gửi ảnh ra nước ngoài cho VLM, (c) lưu ca, (d) dùng ca cho đánh giá. Rút lại được bất cứ lúc nào | Cần thiết kế UI |
| Ảnh ECG của bệnh nhân không phải của người dùng | Người dùng cam kết đã che định danh và có quyền dùng ảnh cho mục đích học tập; điều khoản sử dụng nêu rõ. **Cần pháp chế xác nhận** căn cứ xử lý phù hợp khi người tải lên không phải chủ thể dữ liệu | Mở |
| Hồ sơ đánh giá tác động xử lý dữ liệu (DPIA) | Lập trước khi vận hành; cập nhật định kỳ 6 tháng hoặc khi đổi mục đích, đổi bên liên quan (theo tóm tắt Nghị định 356) | Cần lập |
| Chuyển dữ liệu ra nước ngoài (gọi Anthropic API) | Lập hồ sơ đánh giá tác động chuyển dữ liệu xuyên biên giới (CTIA); thỏa thuận bằng văn bản với bên nhận; chỉ gửi ảnh đã che và ngữ cảnh tối thiểu; cân nhắc tùy chọn chỉ dùng chế độ không gửi ảnh ra nước ngoài | Cần lập; rủi ro phạt cao nhất (tới 5% doanh thu năm trước) |
| Bộ phận / nhân sự bảo vệ dữ liệu | Chỉ định nhân sự đủ điều kiện (theo tóm tắt: cao đẳng trở lên, ≥ 2 năm kinh nghiệm liên quan, có đào tạo) hoặc thuê dịch vụ | Cần chỉ định |
| Miễn trừ cho doanh nghiệp nhỏ, khởi nghiệp | Theo tóm tắt, **không áp dụng** khi xử lý dữ liệu nhạy cảm, nên dự án không nên dựa vào miễn trừ | Ghi nhận |
| Quyền chủ thể dữ liệu (biết, truy cập, sửa, xóa, rút đồng ý, phản đối) | Trang "Dữ liệu của tôi": xem, tải, xóa ca, xóa tài khoản, rút đồng ý; xử lý trong thời hạn luật định (tóm tắt Nghị định 356 nêu tối đa 30 ngày, có thể gia hạn) | Cần xây |
| Thông báo vi phạm dữ liệu | Quy trình ứng phó sự cố: phát hiện, cô lập, đánh giá, thông báo cơ quan chuyên trách (Cục A05, Bộ Công an) và chủ thể dữ liệu theo thời hạn luật định; lưu hồ sơ ≥ 5 năm. **Thời hạn chính xác cần pháp chế xác nhận** | Cần viết quy trình |
| Bảo mật kỹ thuật | TLS, mã hóa lúc lưu, phân quyền tối thiểu, audit log (mục 7), không lưu ảnh gốc | Thiết kế |
| Luật Trí tuệ nhân tạo 134/2025 | Gắn nhãn rõ nội dung do AI tạo; minh bạch giới hạn; xác định mức rủi ro của hệ thống AI dùng trong lĩnh vực y tế, kể cả khi chỉ dùng để học tập. **Cần pháp chế xác nhận phân loại** | Mở |
| Quản lý trang thiết bị y tế (phần mềm) | Định vị giáo dục, không đưa ra chẩn đoán hay điều trị, không dùng trên bệnh nhân. **Cần pháp chế xác nhận** sản phẩm không thuộc diện phần mềm là thiết bị y tế | Mở |

## 9. Bảo mật và vận hành

- **Xác thực:** email có xác minh hoặc SSO của trường/bệnh viện; vai trò `learner`, `reviewer`, `admin`, `auditor`.
- **Giới hạn:** rate limit theo người dùng và IP; hạn mức lượt VLM/người/ngày; ảnh ≤ 15 MB; giới hạn số pixel.
- **Bí mật:** khóa API trong trình quản lý bí mật, không nằm trong image; xoay vòng định kỳ.
- **Mạng:** CORS chỉ cho domain chính thức; CSP chặt; header `X-Educational-Use-Only` giữ nguyên.
- **Hạ tầng:** Postgres và object storage có mã hóa lúc lưu; ưu tiên đặt tại Việt Nam nếu pháp chế yêu cầu (**cần pháp chế xác nhận**).
- **Prompt injection qua ảnh:** giữ quy tắc "văn bản trong ảnh là dữ liệu"; OCR máy chủ cũng chặn ảnh có khối văn bản dài bất thường.

## 10. Lộ trình triển khai đề xuất

| Giai đoạn | Nội dung | Điều kiện chuyển giai đoạn |
|---|---|---|
| S1 | Tài khoản, đồng ý, Postgres, job xóa, audit log, trang "Dữ liệu của tôi" | Kiểm thử job xóa và chuỗi băm đạt |
| S2 | Bộ luật độc lập (tầng 5) + bất biến trong CI; gửi số đo của người học lên máy chủ | Kiểm thử thuộc tính 100%, ngưỡng được người duyệt xác nhận |
| S3 | OCR máy chủ (0c), VLM thật trên staging, tập E1–E4 | Đạt ngưỡng mục 5.2 |
| S4 | DPIA, CTIA, quy trình sự cố, điều khoản, chính sách quyền riêng tư | Pháp chế ký duyệt |
| S5 | Pilot nhóm nhỏ (đăng nhập trường/bệnh viện) | Báo cáo pilot, không có lỗi nghiêm trọng mở |
| S6 | Số hóa tín hiệu (tầng 2), so khớp với VLM | Đánh giá lại E1–E4 |

## 11. Cần người duyệt và pháp chế xác nhận

**Chuyên môn**
1. Toàn bộ ngưỡng của bộ luật ở mục 4.4, nhất là R-BRADY-SEVERE (< 40) và R-TACHY-150 (> 150), hai ngưỡng chưa có nguồn cụ thể.
2. Ngưỡng nghiệm thu ở mục 5.2, nhất là sai số đo cho phép.
3. Ngưỡng tin cậy OCR 45% và quy tắc chặn chuỗi định danh ở máy chủ.

**Pháp chế**
1. Xác nhận khung pháp lý: Luật 91/2025/QH15 + Nghị định 356/2025/NĐ-CP thay cho Nghị định 13/2023/NĐ-CP, và các điều khoản cụ thể (tài liệu này chưa ghi số điều vì chưa đối chiếu toàn văn).
2. Căn cứ xử lý khi người tải ảnh không phải là bệnh nhân.
3. Yêu cầu CTIA và thỏa thuận khi gửi ảnh cho Anthropic API (ngoài Việt Nam); có cần lưu trữ trong nước không.
4. Thời hạn thông báo vi phạm và thời hạn trả lời yêu cầu của chủ thể dữ liệu.
5. Mọi thời hạn lưu ở mục 6.
6. Phân loại theo Luật Trí tuệ nhân tạo 134/2025 và quy định về phần mềm thiết bị y tế.

## Nguồn pháp lý đã tham khảo (thứ cấp)

- Cổng thông tin Hà Tĩnh: Luật Bảo vệ dữ liệu cá nhân có hiệu lực từ 01/01/2026 – https://hatinh.gov.vn/vi/bai-viet/luat-bao-ve-du-lieu-ca-nhan-chinh-thuc-co-hieu-luc-thi-hanh-tu-ngay-112026
- EY: Nghị định 356/2025/NĐ-CP – https://www.ey.com/vi_vn/technical/tax/tax-and-law-updates/nghi-dinh-so-356-2025-nd-cp-quy-dinh-chi-tiet-mot-so-dieu-va-bien-phap-thi-hanh-luat-bao-ve-du-lieu-ca-nhan
- PwC: Quy định mới về bảo vệ dữ liệu cá nhân (01/2026) – https://www.pwc.com/vn/vn/publications/legal-news-brief/20260128-new-rules-personal-data-protection.html
- Thư viện pháp luật: Luật Trí tuệ nhân tạo số 134/2025/QH15 – https://thuvienphapluat.vn/van-ban/Cong-nghe-thong-tin/Luat-Tri-tue-nhan-tao-2025-so-134-2025-QH15-679013.aspx
