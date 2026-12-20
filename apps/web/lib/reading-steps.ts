import type { StepId } from "./types";

/**
 * Nội dung lâm sàng của checklist 8 bước.
 * Mọi ngưỡng số đều gắn nguồn (SOURCES) và trạng thái duyệt. Không tự đặt "approved":
 * chỉ người duyệt chuyên môn được đổi `STEPS_REVIEW.status`.
 */

export type SourceId =
  | "UDMI4" | "UDMI5" | "AHA2009_I" | "AHA2009_III" | "AHA2009_IV" | "AHA2009_V"
  | "ESC2023_ACS" | "ACCAHA2025_ACS" | "AHA2010_QT" | "ESC2022_VA"
  | "SGARBOSSA1996" | "SMITH2012" | "DEWINTER2008" | "WELLENS1982";

export const SOURCES: Record<SourceId, string> = {
  UDMI4: "Thygesen K, et al. Fourth Universal Definition of Myocardial Infarction (2018). Circulation 2018;138:e618–e651 / Eur Heart J 2019;40:237–269.",
  UDMI5: "Fifth Universal Definition of Myocardial Infarction (2026). ESC/ACC/AHA/WHF Task Force. Eur Heart J 2026 / Circulation (CIR.0000000000001477).",
  AHA2009_I: "Kligfield P, et al. AHA/ACCF/HRS Recommendations for the Standardization and Interpretation of the ECG, Part I. Circulation 2007;115:1306–1324.",
  AHA2009_III: "Surawicz B, et al. AHA/ACCF/HRS Recommendations…, Part III: Intraventricular Conduction Disturbances. Circulation 2009;119:e235–e240.",
  AHA2009_IV: "Rautaharju PM, et al. AHA/ACCF/HRS Recommendations…, Part IV: The ST Segment, T and U Waves, and the QT Interval. Circulation 2009;119:e241–e250.",
  AHA2009_V: "Hancock EW, et al. AHA/ACCF/HRS Recommendations…, Part V: ECG Changes Associated With Cardiac Chamber Hypertrophy. Circulation 2009;119:e251–e261.",
  ESC2023_ACS: "Byrne RA, et al. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J 2023;44:3720–3826.",
  ACCAHA2025_ACS: "Rao SV, et al. 2025 ACC/AHA/ACEP/NAEMSP/SCAI Guideline for the Management of Patients With Acute Coronary Syndromes. Circulation 2025.",
  AHA2010_QT: "Drew BJ, et al. Prevention of Torsade de Pointes in Hospital Settings. AHA/ACCF Scientific Statement. Circulation 2010;121:1047–1060.",
  ESC2022_VA: "Zeppenfeld K, et al. 2022 ESC Guidelines for ventricular arrhythmias and the prevention of sudden cardiac death. Eur Heart J 2022;43:3997–4126.",
  SGARBOSSA1996: "Sgarbossa EB, et al. ECG diagnosis of evolving AMI in the presence of LBBB. N Engl J Med 1996;334:481–487.",
  SMITH2012: "Smith SW, et al. Diagnosis of STEMI in the presence of LBBB with the ST-elevation to S-wave ratio in a modified Sgarbossa rule. Ann Emerg Med 2012;60:766–776.",
  DEWINTER2008: "de Winter RJ, et al. A new ECG sign of proximal LAD occlusion. N Engl J Med 2008;359:2071–2073.",
  WELLENS1982: "de Zwaan C, Bär FW, Wellens HJ. Characteristic ECG pattern indicating a critical stenosis high in LAD. Am Heart J 1982;103:730–736.",
};

export interface Criterion {
  text: string;
  sources: SourceId[];
  /** true: con số/tiêu chuẩn cần người duyệt chuyên môn xác nhận trước khi dùng giảng dạy. */
  needs_review?: boolean;
}

export interface ReadingStep {
  id: StepId;
  order: number;
  title: string;
  goal: string;
  checklist: string[];
  normal: string;
  pitfalls: string[];
  prompt: string; // câu hỏi ở chế độ "tự đọc trước"
  /** Tiêu chuẩn và ngưỡng chi tiết, mỗi mục có nguồn. Hiện sau khi mở gợi ý. */
  criteria: Criterion[];
}

export const STEPS_REVIEW = {
  status: "draft" as "draft" | "in_review" | "approved",
  reviewed_by: [] as string[],
  reviewed_at: null as string | null,
  notes: "Toàn bộ ngưỡng số cần người duyệt chuyên môn đối chiếu với bản gốc của nguồn.",
};

export const READING_STEPS: ReadingStep[] = [
  {
    id: "rhythm",
    order: 1,
    title: "Nhịp & tính đều",
    goal: "Kiểm tra kỹ thuật ghi, xác định nhịp có đều không và nguồn gốc nhịp.",
    checklist: [
      "Kiểm tra hiệu chuẩn: tốc độ giấy (25/50 mm/s) và xung chuẩn 10 mm/mV",
      "Kiểm tra đảo điện cực tay: P âm ở DI và P dương ở aVR (kèm QRS, T âm ở DI) gợi ý đảo điện cực tay trái–phải",
      "So sánh các khoảng RR trên dải nhịp dài (DII)",
      "Có sóng P trước mỗi QRS và QRS sau mỗi P không?",
      "P dương ở DI, DII; âm ở aVR (gợi ý nhịp xoang)",
    ],
    normal: "Nhịp xoang: P đồng dạng, dương ở DI và DII, âm ở aVR, PR hằng định, RR đều.",
    pitfalls: [
      "Loạn nhịp xoang hô hấp (sinus arrhythmia) không phải bệnh lý",
      "Nhiễu run cơ có thể giả rung/cuồng nhĩ",
      "Đảo điện cực tay trái–phải giả trục lệch phải hoặc tim sang phải (dextrocardia); dextrocardia thật thì sóng R giảm dần từ V1 đến V6, còn đảo điện cực tay thì chuyển đạo ngực vẫn bình thường",
    ],
    prompt: "Nhịp này đều hay không đều? Nguồn gốc nhịp là gì? Điện cực có đặt đúng không?",
    criteria: [
      { text: "Đảo điện cực tay trái–phải (LA/RA reversal): DI đảo ngược toàn bộ (P, QRS, T âm), aVR dương, aVL và aVR hoán đổi; chuyển đạo ngực không đổi.", sources: ["AHA2009_I"] },
      { text: "Nhịp xoang: sóng P có trục bình thường (dương ở DI, DII, aVF; âm ở aVR), mỗi P dẫn một QRS.", sources: ["AHA2009_I"] },
    ],
  },
  {
    id: "rate",
    order: 2,
    title: "Tần số",
    goal: "Tính tần số thất (và nhĩ nếu khác).",
    checklist: [
      "Nhịp đều: 300 / số ô lớn giữa 2 R, hoặc 1500 / số ô nhỏ (giấy 25 mm/s)",
      "Nhịp không đều: đếm số QRS trong 10 giây × 6",
      "Nếu P và QRS phân ly: tính riêng tần số nhĩ và thất",
    ],
    normal: "Khoảng 60–100 l/ph ở người trưởng thành khi nghỉ (một số tài liệu dùng 50–100 l/ph).",
    pitfalls: ["Tốc độ giấy 50 mm/s làm tần số tính theo 300/ô lớn bị gấp đôi sai"],
    prompt: "Tần số thất ước tính bao nhiêu? Bạn dùng cách tính nào?",
    criteria: [
      { text: "Ngưỡng nhịp chậm/nhịp nhanh xoang: < 60 và > 100 l/ph là quy ước kinh điển; AHA/ACCF/HRS đề cập giới hạn dưới 50 l/ph — cần người duyệt chọn một quy ước thống nhất.", sources: ["AHA2009_I"], needs_review: true },
    ],
  },
  {
    id: "axis",
    order: 3,
    title: "Trục điện tim",
    goal: "Xác định trục QRS trên mặt phẳng trán và tìm block phân nhánh.",
    checklist: [
      "Xem hướng QRS ưu thế ở DI và aVF",
      "Nếu DI (+), aVF (−): xem DII để phân biệt lệch trái nhẹ (DII +) với lệch trái rõ (DII −)",
      "Trục −45° đến −90° kèm qR ở aVL, rS ở DII, DIII, aVF: nghĩ block phân nhánh trái trước (LAFB)",
      "Trục +90° đến +180° kèm rS ở DI, aVL, qR ở DIII, aVF: nghĩ block phân nhánh trái sau (LPFB), sau khi loại trừ nguyên nhân khác",
      "Tìm chuyển đạo đẳng pha để ước lượng độ",
    ],
    normal: "−30° đến +90° ở người trưởng thành.",
    pitfalls: [
      "Đảo điện cực tay trái–phải làm DI âm toàn bộ (P, QRS, T)",
      "LPFB là chẩn đoán loại trừ: dày thất phải, người gầy cao, bệnh phổi, nhồi máu thành bên cũng gây trục phải",
    ],
    prompt: "Trục bình thường, lệch trái, lệch phải hay vô định? Có block phân nhánh không?",
    criteria: [
      { text: "LAFB (left anterior fascicular block): trục −45° đến −90°; qR ở aVL; thời gian đến đỉnh R ở aVL ≥ 45 ms; rS ở DII, DIII, aVF; QRS < 120 ms.", sources: ["AHA2009_III"] },
      { text: "LPFB (left posterior fascicular block): trục +90° đến +180° ở người lớn; rS ở DI và aVL; qR ở DIII và aVF; QRS < 120 ms; loại trừ các nguyên nhân khác gây trục phải.", sources: ["AHA2009_III"] },
    ],
  },
  {
    id: "p_wave_pr",
    order: 4,
    title: "Sóng P & khoảng PR",
    goal: "Đánh giá hoạt động nhĩ và dẫn truyền nhĩ–thất.",
    checklist: [
      "P ở DII: thời gian < 120 ms, biên độ < 2,5 mm",
      "Lớn nhĩ trái: thành phần âm của P ở V1 sâu > 1 mm và rộng > 40 ms; hoặc P ở DII rộng ≥ 120 ms, có khía (P mitrale)",
      "Lớn nhĩ phải (P pulmonale): P ở DII cao > 2,5 mm; P dương ở V1/V2 > 1,5 mm",
      "PR 120–200 ms, hằng định giữa các nhịp?",
      "PR ngắn + sóng delta? PR dài dần rồi rơi nhịp?",
    ],
    normal: "PR 120–200 ms; P < 120 ms và < 2,5 mm ở DII.",
    pitfalls: [
      "P ẩn trong sóng T của nhịp trước khi nhịp nhanh",
      "Tiêu chuẩn lớn nhĩ trên ECG có độ nhạy thấp so với siêu âm tim",
    ],
    prompt: "Sóng P và PR có bình thường không? Có lớn nhĩ, block AV hay tiền kích thích không?",
    criteria: [
      { text: "Lớn nhĩ trái (left atrial abnormality): thời gian P ≥ 120 ms ở DII, có khía; hoặc thành phần âm cuối của P ở V1 sâu ≥ 1 mm và kéo dài ≥ 40 ms.", sources: ["AHA2009_V"], needs_review: true },
      { text: "Lớn nhĩ phải (right atrial abnormality): biên độ P ở DII > 2,5 mm; phần dương của P ở V1 hoặc V2 > 1,5 mm.", sources: ["AHA2009_V"], needs_review: true },
      { text: "Block AV độ 1: PR > 200 ms ở người trưởng thành.", sources: ["AHA2009_I"] },
    ],
  },
  {
    id: "qrs",
    order: 5,
    title: "Phức bộ QRS",
    goal: "Đánh giá thời gian, hình dạng, điện thế QRS và sóng Q.",
    checklist: [
      "Thời gian QRS: < 110 ms hẹp; 110 đến < 120 ms block nhánh không hoàn toàn hoặc rối loạn dẫn truyền trong thất không đặc hiệu; ≥ 120 ms rộng",
      "Hình dạng block nhánh: rsR' ở V1 kèm S rộng ở DI, V6 (RBBB); R rộng có khía ở DI, aVL, V5–V6, không có q (LBBB)",
      "Q bệnh lý: Q ≥ 30 ms và sâu ≥ 1 mm (hoặc QS) ở ≥ 2 chuyển đạo liền kề trong nhóm DI, DII, aVL, aVF, V4–V6; hoặc Q > 20 ms / QS ở V2–V3",
      "Dày thất trái: Sokolow-Lyon (SV1 + RV5 hoặc RV6 ≥ 35 mm) hoặc Cornell (RaVL + SV3 > 28 mm ở nam, > 20 mm ở nữ)",
      "Dày thất phải: R ở V1 ≥ 7 mm, R/S ở V1 > 1, trục lệch phải, S sâu ở V5–V6",
      "Điện thế thấp: QRS < 5 mm ở mọi chuyển đạo chi, hoặc < 10 mm ở mọi chuyển đạo ngực",
      "Vùng chuyển tiếp ở ngực (thường V3–V4)",
    ],
    normal: "QRS 70–110 ms; chuyển tiếp V3–V4; không có Q bệnh lý.",
    pitfalls: [
      "Điện thế cao ở người trẻ, gầy, vận động viên không đồng nghĩa dày thất (tiêu chuẩn điện thế kém đặc hiệu ở người < 35–40 tuổi)",
      "Q nhỏ, hẹp ở DI, aVL, V5–V6 (Q vách) và Q đơn độc ở DIII là bình thường",
      "Không áp dụng tiêu chuẩn điện thế dày thất trái khi có LBBB",
    ],
    prompt: "QRS hẹp hay rộng? Có Q bệnh lý, block nhánh, dày thất, điện thế thấp không?",
    criteria: [
      { text: "Q bệnh lý (nhồi máu cũ): Q > 20 ms hoặc dạng QS ở V2–V3; hoặc Q ≥ 30 ms và sâu ≥ 1 mm hoặc QS ở DI, DII, aVL, aVF hay V4–V6, ở ≥ 2 chuyển đạo liền kề cùng nhóm; hoặc R > 40 ms ở V1–V2 với R/S > 1 kèm T dương đồng hướng (không có rối loạn dẫn truyền). Đề bài ghi “Q ≥ 20 ms” ở V2–V3, bản gốc UDMI-4 ghi “> 0,02 s”.", sources: ["UDMI4"], needs_review: true },
      { text: "RBBB hoàn toàn: QRS ≥ 120 ms; rsr', rsR' hoặc rSR' ở V1–V2; S rộng hơn R hoặc > 40 ms ở DI và V6. Không hoàn toàn: cùng hình dạng, QRS 110–120 ms.", sources: ["AHA2009_III"] },
      { text: "LBBB hoàn toàn: QRS ≥ 120 ms; R rộng, có khía hoặc dạng cao nguyên ở DI, aVL, V5–V6; không có q ở DI, V5–V6; thời gian đến đỉnh R > 60 ms ở V5–V6; ST-T thường ngược chiều QRS.", sources: ["AHA2009_III"] },
      { text: "Rối loạn dẫn truyền trong thất không đặc hiệu: QRS > 110 ms nhưng không đủ tiêu chuẩn RBBB hay LBBB.", sources: ["AHA2009_III"] },
      { text: "Sokolow-Lyon: SV1 + RV5 hoặc RV6 ≥ 35 mm (3,5 mV); hoặc RaVL ≥ 11 mm. Kém đặc hiệu ở người trẻ; ngưỡng tuổi cụ thể (thường nêu > 35 hoặc > 40 tuổi) cần người duyệt xác nhận.", sources: ["AHA2009_V"], needs_review: true },
      { text: "Cornell voltage: RaVL + SV3 > 28 mm ở nam, > 20 mm ở nữ. Ngưỡng theo giới; độ đặc hiệu thay đổi theo tuổi, chủng tộc, thể trạng.", sources: ["AHA2009_V"], needs_review: true },
      { text: "Dày thất phải: R ở V1 ≥ 7 mm; R/S ở V1 > 1; trục lệch phải (> +90° đến +110° tùy tiêu chuẩn); S ở V5–V6 ≥ 7 mm; có thể kèm ST-T dạng tăng gánh ở V1–V3. Chọn bộ tiêu chuẩn cụ thể cần người duyệt xác nhận.", sources: ["AHA2009_V"], needs_review: true },
      { text: "Điện thế thấp: biên độ QRS < 0,5 mV (5 mm) ở tất cả chuyển đạo chi; hoặc < 1,0 mV (10 mm) ở tất cả chuyển đạo ngực.", sources: ["AHA2009_V"], needs_review: true },
    ],
  },
  {
    id: "st_t",
    order: 6,
    title: "Đoạn ST & sóng T",
    goal: "Tìm dấu hiệu thiếu máu, tổn thương, tắc động mạch vành cấp và rối loạn tái cực.",
    checklist: [
      "Đo ST tại điểm J so với đường đẳng điện (đoạn PR/TP)",
      "ST chênh lên ở ≥ 2 chuyển đạo liền kề: ≥ 1 mm ở mọi chuyển đạo trừ V2–V3; ở V2–V3: ≥ 2 mm nam ≥ 40 tuổi, ≥ 2,5 mm nam < 40 tuổi, ≥ 1,5 mm nữ",
      "ST chênh xuống đi ngang hoặc chếch xuống ≥ 0,5 mm ở ≥ 2 chuyển đạo liền kề; có soi gương (reciprocal) không?",
      "Sóng T: cao nhọn, dẹt, đảo ngược (> 1 mm ở chuyển đạo có R ưu thế), hai pha?",
      "Rà các dạng tương đương STEMI (STEMI equivalents): T tối cấp (hyperacute T)",
      "de Winter: ST chênh xuống dạng chếch lên ở điểm J tại V1–V6 kèm T cao, đối xứng (thường kèm ST chênh lên nhẹ ở aVR)",
      "Wellens: T hai pha hoặc đảo sâu, đối xứng ở V2–V3 khi hết đau, R còn, không có Q",
      "Nhồi máu thành sau: ST chênh xuống V1–V3 (nhất là kèm R cao, T dương) → ghi V7–V9",
      "ST chênh lên ở aVR (± V1) kèm ST chênh xuống lan tỏa (≥ 8 chuyển đạo)",
      "LBBB hoặc nhịp máy tạo nhịp: áp dụng tiêu chuẩn Sgarbossa / Smith-Sgarbossa",
    ],
    normal: "ST đẳng điện (chênh lên nhẹ ở V2–V3 có thể bình thường); T cùng chiều QRS (trừ aVR, có thể V1, DIII).",
    pitfalls: [
      "LBBB, nhịp máy, dày thất trái gây biến đổi ST-T thứ phát",
      "Tái cực sớm lành tính (early repolarization) và viêm màng ngoài tim có thể giống STEMI",
      "Bỏ sót tắc động mạch vành cấp vì ECG không đủ ngưỡng STEMI: luôn rà các dạng tương đương",
    ],
    prompt: "Có ST chênh hoặc bất thường sóng T không? Ở vùng nào? Có dạng tương đương STEMI không?",
    criteria: [
      { text: "ST chênh lên mới tại điểm J ở ≥ 2 chuyển đạo liền kề: ≥ 1 mm ở mọi chuyển đạo trừ V2–V3; ở V2–V3: ≥ 2 mm nam ≥ 40 tuổi, ≥ 2,5 mm nam < 40 tuổi, ≥ 1,5 mm nữ (mọi tuổi); khi không có dày thất trái hoặc LBBB. UDMI-5 (2026) được tóm tắt là giữ nguyên các ngưỡng này.", sources: ["UDMI4", "UDMI5"] },
      { text: "ST chênh xuống mới, đi ngang hoặc chếch xuống ≥ 0,5 mm ở ≥ 2 chuyển đạo liền kề và/hoặc T đảo > 1 mm ở ≥ 2 chuyển đạo liền kề có R ưu thế hoặc R/S > 1.", sources: ["UDMI4"] },
      { text: "Nhồi máu thành sau: ST chênh xuống ở V1–V3; xác nhận bằng ST chênh lên ở V7–V9 ≥ 0,5 mm (≥ 1 mm ở nam < 40 tuổi).", sources: ["UDMI4", "ESC2023_ACS"], needs_review: true },
      { text: "Nhồi máu thất phải: ST chênh lên ở V3R–V4R ≥ 0,5 mm (≥ 1 mm ở nam < 30 tuổi).", sources: ["UDMI4"], needs_review: true },
      { text: "ST chênh xuống ≥ 1 mm ở ≥ 8 chuyển đạo kèm ST chênh lên ở aVR và/hoặc V1: gợi ý tắc thân chung/thương tổn nhiều nhánh hoặc thiếu máu dưới nội mạc lan tỏa; UDMI-5 lưu ý dạng này không đặc hiệu cho nhồi máu.", sources: ["ESC2023_ACS", "UDMI5"] },
      { text: "de Winter: ST chênh xuống dạng chếch lên 1–3 mm ở điểm J tại V1–V6, T cao đối xứng, thường ST chênh lên 1–2 mm ở aVR; gợi ý tắc đoạn gần LAD.", sources: ["DEWINTER2008", "UDMI5"], needs_review: true },
      { text: "Wellens: T hai pha (type A) hoặc đảo sâu, đối xứng (type B) ở V2–V3 trong lúc hết đau; ST đẳng điện hoặc chênh < 1 mm; không có Q, R tiến triển bình thường; gợi ý hẹp nặng đoạn gần LAD.", sources: ["WELLENS1982", "UDMI5"], needs_review: true },
      { text: "T tối cấp (hyperacute T): T rộng đáy, cao, đối xứng, lớn so với QRS, khu trú theo vùng động mạch; có thể là dấu hiệu sớm nhất của tắc mạch vành.", sources: ["ESC2023_ACS", "UDMI5"], needs_review: true },
      { text: "Sgarbossa trong LBBB/nhịp máy: ST chênh lên đồng hướng ≥ 1 mm (5 điểm); ST chênh xuống ≥ 1 mm ở V1–V3 (3 điểm); ST chênh lên ngược hướng ≥ 5 mm (2 điểm); ≥ 3 điểm gợi ý nhồi máu cấp.", sources: ["SGARBOSSA1996", "ESC2023_ACS"] },
      { text: "Smith-Sgarbossa: thay tiêu chí thứ ba bằng tỉ số ST/S ≤ −0,25 (ST chênh lên ngược hướng ≥ 25% độ sâu sóng S) ở bất kỳ chuyển đạo nào.", sources: ["SMITH2012"], needs_review: true },
      { text: "Hướng dẫn ACS hiện hành (ESC 2023, ACC/AHA 2025) coi LBBB/nhịp máy có dấu hiệu thiếu máu, nhồi máu thành sau đơn độc và ST chênh lên aVR kèm chênh xuống nhiều chuyển đạo là các dạng ECG cần xử trí như nghi tắc mạch vành cấp tùy bối cảnh lâm sàng.", sources: ["ESC2023_ACS", "ACCAHA2025_ACS"], needs_review: true },
    ],
  },
  {
    id: "qtc",
    order: 7,
    title: "QT / QTc",
    goal: "Đo QT, hiệu chỉnh theo tần số và nhận diện QT dài hoặc ngắn.",
    checklist: [
      "Đo QT ở chuyển đạo có T rõ và dài nhất (thường DII hoặc V2–V3, V5), từ đầu QRS tới cuối T",
      "Xác định cuối T bằng phương pháp tiếp tuyến (tangent method): giao điểm của tiếp tuyến dốc nhất phần xuống của T với đường đẳng điện",
      "Bazett: QTc = QT / √RR (giây); ưu tiên Fridericia hoặc công thức tuyến tính khi nhịp chậm hoặc nhanh",
      "Rung nhĩ hoặc RR thay đổi: đo và lấy trung bình nhiều nhịp",
      "QRS rộng (≥ 120 ms): đánh giá thêm JT (JT = QT − QRS) thay vì chỉ dựa QTc",
      "So ngưỡng thống nhất: QTc ≥ 450 ms ở nam, ≥ 460 ms ở nữ là kéo dài; ≤ 390 ms là ngắn; > 500 ms nguy cơ xoắn đỉnh cao",
      "Đối chiếu thuốc đang dùng, điện giải",
    ],
    normal: "QTc < 450 ms ở nam, < 460 ms ở nữ (AHA/ACCF/HRS 2009); QTc > 390 ms.",
    pitfalls: [
      "Sóng U lẫn vào cuối T làm QT dài giả",
      "Bazett tính quá mức khi nhịp nhanh và thiếu khi nhịp chậm",
      "Không tính QTc tin cậy từ một nhịp khi rung nhĩ",
      "ST chênh lên dính vào T (ví dụ nhồi máu cấp) làm điểm kết thúc T khó xác định",
    ],
    prompt: "QTc ước tính bao nhiêu? Bình thường, dài hay ngắn? Bạn đo ở chuyển đạo nào?",
    criteria: [
      { text: "QT kéo dài: QTc ≥ 450 ms ở nam và ≥ 460 ms ở nữ. QT ngắn: QTc ≤ 390 ms. Khuyến cáo dùng công thức hiệu chỉnh tuyến tính thay cho Bazett.", sources: ["AHA2009_IV"] },
      { text: "QTc > 500 ms (hoặc tăng > 60 ms so với nền) liên quan nguy cơ xoắn đỉnh cao, nhất là do thuốc.", sources: ["AHA2010_QT"] },
      { text: "QRS rộng: AHA/ACCF/HRS khuyến cáo hiệu chỉnh QT theo thời gian QRS hoặc dùng JT; ngưỡng JT/JTc cụ thể cần người duyệt xác nhận.", sources: ["AHA2009_IV"], needs_review: true },
      { text: "Hội chứng QT ngắn: QTc ≤ 360 ms kèm tiêu chí khác (đột biến, tiền sử gia đình, sống sót sau VT/VF); có thể cân nhắc khi QTc ≤ 320 ms — cần người duyệt xác nhận.", sources: ["ESC2022_VA"], needs_review: true },
      { text: "Rung nhĩ: lấy trung bình QT/RR của nhiều nhịp liên tiếp (số nhịp cụ thể cần người duyệt xác nhận, thường 5–10 nhịp).", sources: ["AHA2009_IV"], needs_review: true },
    ],
  },
  {
    id: "territory",
    order: 8,
    title: "Đối chiếu vùng & tổng hợp",
    goal: "Gom các bất thường theo vùng giải phẫu và kết luận có cấu trúc.",
    checklist: [
      "Dưới: DII, DIII, aVF — Bên: DI, aVL, V5, V6 — Trước vách: V1–V4 — Sau: V7–V9 — Thất phải: V3R–V4R",
      "Thay đổi soi gương có phù hợp vùng đối diện không?",
      "ST chênh lên thành dưới: ghi V4R (thất phải) và tìm ST chênh xuống V1–V3 (thành sau), block AV đi kèm",
      "So sánh với ECG cũ (nếu có)",
      "Viết kết luận: nhịp, tần số, trục, bất thường chính, gợi ý & chẩn đoán phân biệt",
    ],
    normal: "Không có bất thường khu trú theo vùng.",
    pitfalls: ["Kết luận khi chưa đi đủ 7 bước trước", "Neo theo triệu chứng lâm sàng"],
    prompt: "Kết luận tổng hợp của bạn là gì?",
    criteria: [
      { text: "Chuyển đạo liền kề (contiguous leads): nhóm dưới DII, DIII, aVF; nhóm bên DI, aVL; chuyển đạo ngực V1–V6 theo thứ tự; V7–V9 cho thành sau; V3R–V4R cho thất phải.", sources: ["UDMI4"] },
    ],
  },
];

/** Câu trả lời tự đọc hợp lệ: ≥ 8 ký tự và ≥ 2 từ khác nhau (chặn "aaaaaaaa"). */
export const MIN_ANSWER_CHARS = 8;
export const MIN_DISTINCT_WORDS = 2;

export function isMeaningfulAnswer(text: string): boolean {
  const t = text.normalize("NFC").trim();
  if (t.length < MIN_ANSWER_CHARS) return false;
  const words = new Set(
    t
      .toLocaleLowerCase("vi")
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean),
  );
  return words.size >= MIN_DISTINCT_WORDS;
}
