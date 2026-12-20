import type { ReactNode } from "react";
import ImageViewer from "./ImageViewer";
import ReadingChecklist from "./ReadingChecklist";
import { asset } from "@/lib/demo";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, isPlaceholderImage, tagLabel } from "@/lib/labels";
import type { LibraryItem, Range } from "@/lib/types";

const fmt = (r: Range | null | undefined, unit: string) => {
  if (!r) return "—";
  const span = r.min != null || r.max != null ? `${r.min ?? "…"}–${r.max ?? "…"} ${unit}` : "";
  return [span, r.typical != null ? `(điển hình ${r.typical})` : ""].filter(Boolean).join(" ") || "—";
};

interface Props {
  item: LibraryItem;
  /** Renders a link to another library item (Next <Link> in the app, a button in the demo). */
  renderLink: (slug: string, children: ReactNode) => ReactNode;
}

export default function LibraryDetail({ item, renderLink }: Props) {
  const img = item.images[0];
  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-slate-500">
          {CATEGORY_LABEL[item.category]}{item.subcategory ? ` · ${item.subcategory}` : ""} · {DIFFICULTY_LABEL[item.difficulty]}
        </p>
        <h1 className="text-2xl font-bold">{item.title_vi}</h1>
        <p className="italic text-slate-500">{item.title_en}</p>
        <p className="mt-2 max-w-3xl">{item.summary}</p>
        {item.review.status !== "approved" && (
          <p className="mt-2 rounded bg-amber-100 p-2 text-sm text-amber-900">
            <strong>Chưa được duyệt chuyên môn.</strong> Nội dung đang ở trạng thái “{item.review.status}”, chưa được bác sĩ chuyên khoa xác nhận.
          </p>
        )}
      </header>

      {img && isPlaceholderImage(img.src) && (
        <p className="rounded-md border border-slate-300 bg-slate-100 p-2 text-sm text-slate-700">
          <strong>Ảnh minh họa</strong> chung, không phải ECG thật của mẫu này. Hãy đọc theo phần mô tả, thông số và dấu hiệu mấu chốt bên dưới.
        </p>
      )}
      {img && (
        <ImageViewer src={asset(img.src)} alt={img.alt} width={img.width} height={img.height} paperSpeed={img.paper_speed_mm_s} gain={img.gain_mm_mv} />
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Thông số</h2>
          <dl className="mt-2 grid grid-cols-2 gap-1 text-sm">
            <dt>Nhịp</dt><dd>{item.parameters.rhythm ?? "—"}</dd>
            <dt>Tần số</dt><dd>{fmt(item.parameters.rate_bpm, "l/ph")}</dd>
            <dt>PR</dt><dd>{fmt(item.parameters.pr_ms, "ms")}</dd>
            <dt>QRS</dt><dd>{fmt(item.parameters.qrs_ms, "ms")}</dd>
            <dt>QTc</dt><dd>{fmt(item.parameters.qtc_ms, "ms")}</dd>
            <dt>Trục</dt><dd>{fmt(item.parameters.axis_deg, "°")}</dd>
          </dl>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Dấu hiệu mấu chốt</h2>
          <ul className="mt-2 ml-5 list-disc text-sm">
            {item.key_features.map((f) => (
              <li key={f.feature}>
                {f.feature}
                {f.leads.length > 0 && <span className="text-slate-500"> ({f.leads.join(", ")})</span>}
                {!f.is_mandatory && <span className="ml-1 text-xs text-slate-500">[hỗ trợ]</span>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Chẩn đoán phân biệt</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {item.differentials.map((d) => (
            <li key={d.diagnosis}>
              <strong>{d.related_slug ? renderLink(d.related_slug, d.diagnosis) : d.diagnosis}:</strong> {d.how_to_distinguish}
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Điểm giảng dạy</h2>
          <ul className="mt-2 ml-5 list-disc text-sm">{item.teaching_points.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Bẫy thường gặp</h2>
          <ul className="mt-2 ml-5 list-disc text-sm">{item.pitfalls.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Tự luyện với mẫu này</h2>
        <ReadingChecklist key={item.slug} storageKey={`ecg-checklist-${item.slug}`} reference={item.reference_answers ?? undefined} />
      </section>

      {item.clinical_relevance && (
        <p className="rounded-xl border bg-white p-4 text-sm"><strong>Ý nghĩa lâm sàng: </strong>{item.clinical_relevance}</p>
      )}

      {item.tags.length > 0 && (
        <p className="flex flex-wrap gap-1 text-xs">
          {item.tags.map((t) => <span key={t} className="rounded bg-slate-200 px-2 py-0.5">{tagLabel(t)}</span>)}
        </p>
      )}

      {item.references && item.references.length > 0 && (
        <section className="rounded-xl border bg-white p-4 text-sm">
          <h2 className="font-semibold">Tài liệu tham khảo</h2>
          <ol className="mt-2 ml-5 list-decimal space-y-1 text-slate-700">{item.references.map((r) => <li key={r}>{r}</li>)}</ol>
        </section>
      )}

      <footer className="rounded-xl border bg-slate-100 p-4 text-xs text-slate-600">
        <h2 className="font-semibold">Nguồn ảnh & bản quyền</h2>
        {item.sources.map((s) => (
          <p key={s.name}>
            {s.attribution} Giấy phép: {s.license}.{" "}
            {s.url && <a className="text-sky-700 underline" href={s.url} target="_blank" rel="noreferrer">{s.name}</a>}
            {s.modifications && ` Chỉnh sửa: ${s.modifications}`}
          </p>
        ))}
      </footer>
    </div>
  );
}
