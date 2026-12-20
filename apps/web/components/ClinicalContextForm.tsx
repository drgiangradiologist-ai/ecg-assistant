"use client";

import type { ClinicalContext } from "@/lib/types";

interface Props {
  value: ClinicalContext;
  onChange: (v: ClinicalContext) => void;
}

const input = "mt-1 w-full rounded-md border border-slate-300 p-2 text-sm focus:border-sky-500 focus:outline-none";

export const EMPTY_CONTEXT: ClinicalContext = {
  age_years: null,
  sex: "unknown",
  chief_complaint: null,
  medications: null,
  paper_speed_mm_s: null,
  gain_mm_mv: null,
};

export default function ClinicalContextForm({ value, onChange }: Props) {
  const set = <K extends keyof ClinicalContext>(k: K, v: ClinicalContext[K]) => onChange({ ...value, [k]: v });

  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-2 text-sm text-slate-600">
        Ngữ cảnh tối thiểu (không nhập họ tên, mã bệnh nhân, ngày sinh, địa chỉ).
      </legend>
      <label className="text-sm">
        Tuổi
        <input
          type="number" min={0} max={120} className={input}
          value={value.age_years ?? ""}
          onChange={(e) => set("age_years", e.target.value === "" ? null : Number(e.target.value))}
        />
      </label>
      <label className="text-sm">
        Giới
        <select className={input} value={value.sex} onChange={(e) => set("sex", e.target.value as ClinicalContext["sex"])}>
          <option value="unknown">Không rõ</option>
          <option value="male">Nam</option>
          <option value="female">Nữ</option>
          <option value="other">Khác</option>
        </select>
      </label>
      <label className="text-sm sm:col-span-2">
        Triệu chứng chính
        <input
          className={input} maxLength={300} placeholder="VD: đau ngực trái 2 giờ, hồi hộp…"
          value={value.chief_complaint ?? ""}
          onChange={(e) => set("chief_complaint", e.target.value || null)}
        />
      </label>
      <label className="text-sm sm:col-span-2">
        Thuốc đang dùng (nếu có)
        <input
          className={input} maxLength={300} placeholder="VD: digoxin, amiodarone, lợi tiểu…"
          value={value.medications ?? ""}
          onChange={(e) => set("medications", e.target.value || null)}
        />
      </label>
      <label className="text-sm">
        Tốc độ giấy
        <select
          className={input}
          value={value.paper_speed_mm_s ?? ""}
          onChange={(e) => set("paper_speed_mm_s", e.target.value ? (Number(e.target.value) as 25 | 50) : null)}
        >
          <option value="">Không rõ</option>
          <option value="25">25 mm/s</option>
          <option value="50">50 mm/s</option>
        </select>
      </label>
      <label className="text-sm">
        Biên độ (gain)
        <select
          className={input}
          value={value.gain_mm_mv ?? ""}
          onChange={(e) => set("gain_mm_mv", e.target.value ? (Number(e.target.value) as 5 | 10 | 20) : null)}
        >
          <option value="">Không rõ</option>
          <option value="5">5 mm/mV</option>
          <option value="10">10 mm/mV</option>
          <option value="20">20 mm/mV</option>
        </select>
      </label>
    </fieldset>
  );
}
