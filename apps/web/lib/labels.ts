import type { Category, Confidence, MeasurementMethod } from "./types";

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  low: "Thấp",
  moderate: "Trung bình",
  high: "Cao",
};

export const METHOD_LABEL: Record<MeasurementMethod, string> = {
  measured_from_grid: "Đếm ô lưới",
  estimated_visually: "Ước lượng",
  not_measurable: "Không đo được",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  normal: "Bình thường",
  arrhythmia: "Rối loạn nhịp",
  ischemia_infarction: "Thiếu máu / nhồi máu cơ tim",
  conduction_block: "Block dẫn truyền",
  chamber_enlargement: "Dày / lớn buồng tim",
  electrolyte_drug: "Điện giải / ngộ độc thuốc",
};

export const DIFFICULTY_LABEL: Record<"basic" | "intermediate" | "advanced", string> = {
  basic: "Cơ bản",
  intermediate: "Trung bình",
  advanced: "Nâng cao",
};

export const TAG_LABEL: Record<string, string> = {
  "cap-cuu": "Cấp cứu",
  "nang-cao": "Nâng cao",
  "co-ban": "Cơ bản",
  "doi-chieu": "Dễ nhầm / đối chiếu",
  "khac": "Khác",
  "roi-loan-nhip": "Rối loạn nhịp",
  "qrs-rong": "QRS rộng",
  "nhip-nhanh-qrs-hep": "Nhịp nhanh QRS hẹp",
  "svt": "Nhịp nhanh trên thất",
  "wpw": "Tiền kích thích",
  "thieu-mau": "Thiếu máu cơ tim",
  "st-chenh-len": "ST chênh lên",
  "tuong-duong-stemi": "Tương đương STEMI",
  "block": "Block dẫn truyền",
  "truc": "Trục điện tim",
  "day-buong-tim": "Dày / lớn buồng tim",
  "dien-giai": "Điện giải",
  "thuoc": "Thuốc",
  "thiet-bi": "Máy tạo nhịp",
  "qt-dai": "QT dài",
  "qt-ngan": "QT ngắn",
  "song-t": "Sóng T",
  "song-p": "Sóng P",
  "song-q": "Sóng Q",
  "bien-the-binh-thuong": "Biến thể bình thường",
};

export const tagLabel = (t: string) => TAG_LABEL[t] ?? t;

/** Placeholder images are generic drawings, not the ECG of the item. */
export const isPlaceholderImage = (src: string) => src.includes("placeholder");
