import type { StepId } from "./types";

export interface ReadingStep {
  id: StepId;
  order: number;
  title: string;
  goal: string;
  checklist: string[];
  normal: string;
  pitfalls: string[];
  prompt: string; // question asked in "self-read first" mode
}

export const READING_STEPS: ReadingStep[] = [
  {
    id: "rhythm",
    order: 1,
    title: "Nhịp & tính đều",
    goal: "Xác định nhịp có đều không và nguồn gốc nhịp.",
    checklist: [
      "Kiểm tra hiệu chuẩn: tốc độ giấy (25/50 mm/s) và xung chuẩn 10 mm/mV",
      "So sánh các khoảng RR trên dải nhịp dài (DII)",
      "Có sóng P trước mỗi QRS và QRS sau mỗi P không?",
      "P dương ở DII, âm ở aVR (gợi ý nhịp xoang)",
    ],
    normal: "Nhịp xoang: P đồng dạng, dương ở DII, PR hằng định, RR đều (dao động < 10%).",
    pitfalls: ["Loạn nhịp xoang hô hấp không phải bệnh lý", "Nhiễu run cơ có thể giả rung/cuồng nhĩ"],
    prompt: "Nhịp này đều hay không đều? Nguồn gốc nhịp là gì?",
  },
  {
    id: "rate",
    order: 2,
    title: "Tần số",
    goal: "Tính tần số thất (và nhĩ nếu khác).",
    checklist: [
      "Nhịp đều: 300 / số ô lớn giữa 2 R, hoặc 1500 / số ô nhỏ",
      "Nhịp không đều: đếm số QRS trong 10 giây × 6",
      "Nếu P và QRS phân ly: tính riêng tần số nhĩ và thất",
    ],
    normal: "60–100 l/ph ở người trưởng thành khi nghỉ.",
    pitfalls: ["Tốc độ giấy 50 mm/s làm tần số tính theo 300/ô lớn bị gấp đôi sai"],
    prompt: "Tần số thất ước tính bao nhiêu? Bạn dùng cách tính nào?",
  },
  {
    id: "axis",
    order: 3,
    title: "Trục điện tim",
    goal: "Xác định trục QRS trên mặt phẳng trán.",
    checklist: [
      "Xem hướng QRS ưu thế ở DI và aVF",
      "Nếu DI (+), aVF (−): xem DII để phân biệt lệch trái sinh lý (DII +) với bệnh lý",
      "Tìm chuyển đạo đẳng pha để ước lượng độ",
    ],
    normal: "−30° đến +90°.",
    pitfalls: ["Đảo điện cực tay trái–phải làm DI âm toàn bộ (P, QRS, T)"],
    prompt: "Trục bình thường, lệch trái, lệch phải hay vô định?",
  },
  {
    id: "p_wave_pr",
    order: 4,
    title: "Sóng P & khoảng PR",
    goal: "Đánh giá hoạt động nhĩ và dẫn truyền nhĩ–thất.",
    checklist: [
      "P ở DII: thời gian < 120 ms, biên độ < 2,5 mm",
      "P ở V1: phần âm rộng/sâu gợi ý lớn nhĩ trái",
      "PR 120–200 ms, hằng định giữa các nhịp?",
      "PR ngắn + sóng delta? PR dài dần rồi rơi nhịp?",
    ],
    normal: "PR 120–200 ms; P < 120 ms, < 2,5 mm.",
    pitfalls: ["P ẩn trong sóng T của nhịp trước khi nhịp nhanh"],
    prompt: "Sóng P và PR có bình thường không? Có block AV hay tiền kích thích không?",
  },
  {
    id: "qrs",
    order: 5,
    title: "Phức bộ QRS",
    goal: "Đánh giá thời gian, hình dạng, điện thế QRS.",
    checklist: [
      "Thời gian QRS: hẹp (< 110 ms) / rộng (≥ 120 ms)",
      "Hình dạng block nhánh: rSR' V1 (RBBB), R rộng có khía V6 (LBBB)",
      "Sóng Q bệnh lý: ≥ 40 ms hoặc ≥ 25% R, ở ≥ 2 chuyển đạo liên tiếp",
      "Tiêu chuẩn điện thế dày thất (Sokolow-Lyon, Cornell)",
      "Vùng chuyển tiếp ở ngực (thường V3–V4)",
    ],
    normal: "QRS 70–110 ms; chuyển tiếp V3–V4.",
    pitfalls: ["Điện thế cao ở người trẻ gầy không đồng nghĩa dày thất"],
    prompt: "QRS hẹp hay rộng? Có Q bệnh lý, block nhánh, dày thất không?",
  },
  {
    id: "st_t",
    order: 6,
    title: "Đoạn ST & sóng T",
    goal: "Tìm dấu hiệu thiếu máu, tổn thương, rối loạn tái cực.",
    checklist: [
      "Đo ST tại điểm J so với đường đẳng điện (PR/TP)",
      "ST chênh lên/xuống ở chuyển đạo nào, có soi gương không?",
      "Sóng T: cao nhọn, dẹt, đảo ngược, hai pha?",
      "Có ST chênh lên ở aVR kèm ST chênh xuống lan tỏa?",
    ],
    normal: "ST đẳng điện (chênh lên nhẹ ở V2–V3 có thể bình thường); T cùng chiều QRS.",
    pitfalls: ["LBBB, nhịp máy, dày thất trái gây biến đổi ST-T thứ phát", "Tái cực sớm lành tính"],
    prompt: "Có ST chênh hoặc bất thường sóng T không? Ở vùng nào?",
  },
  {
    id: "qtc",
    order: 7,
    title: "QT / QTc",
    goal: "Đo QT và hiệu chỉnh theo tần số.",
    checklist: [
      "Đo QT ở chuyển đạo có T rõ nhất (DII hoặc V5), từ đầu QRS tới cuối T",
      "Bazett: QTc = QT / √RR (giây); Fridericia khi nhịp chậm/nhanh",
      "Đối chiếu thuốc đang dùng, điện giải",
    ],
    normal: "QTc < 450 ms (nam), < 460–470 ms (nữ); > 500 ms là nguy cơ cao.",
    pitfalls: ["Sóng U lẫn vào cuối T", "Không tính QTc tin cậy khi rung nhĩ RR thay đổi nhiều"],
    prompt: "QTc ước tính bao nhiêu? Bình thường, dài hay ngắn?",
  },
  {
    id: "territory",
    order: 8,
    title: "Đối chiếu vùng & tổng hợp",
    goal: "Gom các bất thường theo vùng giải phẫu và kết luận có cấu trúc.",
    checklist: [
      "Dưới: DII, DIII, aVF — Bên: DI, aVL, V5, V6 — Trước vách: V1–V4",
      "Thay đổi soi gương có phù hợp vùng đối diện không?",
      "So sánh với ECG cũ (nếu có)",
      "Viết kết luận: nhịp, tần số, trục, bất thường chính, gợi ý & chẩn đoán phân biệt",
    ],
    normal: "Không có bất thường khu trú theo vùng.",
    pitfalls: ["Kết luận khi chưa đi đủ 7 bước trước", "Neo theo triệu chứng lâm sàng"],
    prompt: "Kết luận tổng hợp của bạn là gì?",
  },
];
