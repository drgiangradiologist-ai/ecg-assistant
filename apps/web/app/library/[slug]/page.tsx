import Link from "next/link";
import { notFound } from "next/navigation";
import ImageViewer from "@/components/ImageViewer";
import ReadingChecklist from "@/components/ReadingChecklist";
import { CATEGORY_LABEL } from "@/lib/labels";
import { LIBRARY, getItem } from "@/lib/library";
import type { Range } from "@/lib/types";

export function generateStaticParams() {
  return LIBRARY.map((i) => ({ slug: i.slug }));
}

const fmt = (r: Range | null | undefined, unit: string) => {
  if (!r) return "—";
  const span = r.min != null || r.max != null ? `${r.min ?? "…"}–${r.max ?? "…"} ${unit}` : "";
  return [span, r.typical != null ? `(điển hình ${r.typical})` : ""].filter(Boolean).join(" ") || "—";
};

export default async function LibraryItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = getItem(slug);
  if (!item) notFound();
  const img = item.images[0];

  return (
    <div className="space-y-6">
      <Link href="/library" className="text-sm text-sky-700">← Thư viện</Link>
      <header>
        <p className="text-sm text-slate-500">{CATEGORY_LABEL[item.category]}{item.subcategory ? ` · ${item.subcategory}` : ""}</p>
        <h1 className="text-2xl font-bold">{item.title_vi}</h1>
        <p className="italic text-slate-500">{item.title_en}</p>
        <p className="mt-2 max-w-3xl">{item.summary}</p>
        {item.review.status !== "approved" && (
          <p className="mt-2 rounded bg-amber-100 p-2 text-sm text-amber-900">
            Nội dung đang ở trạng thái “{item.review.status}”, chưa được bác sĩ chuyên khoa duyệt.
          </p>
        )}
      </header>

      {img && (
        <ImageViewer src={img.src} alt={img.alt} width={img.width} height={img.height} paperSpeed={img.paper_speed_mm_s} gain={img.gain_mm_mv} />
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
              <strong>{d.related_slug ? <Link className="text-sky-700" href={`/library/${d.related_slug}`}>{d.diagnosis}</Link> : d.diagnosis}:</strong>{" "}
              {d.how_to_distinguish}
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
        <ReadingChecklist storageKey={`ecg-checklist-${item.slug}`} />
      </section>

      <footer className="rounded-xl border bg-slate-100 p-4 text-xs text-slate-600">
        <h2 className="font-semibold">Nguồn & bản quyền</h2>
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
