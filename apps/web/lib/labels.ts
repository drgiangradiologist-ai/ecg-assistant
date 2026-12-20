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
