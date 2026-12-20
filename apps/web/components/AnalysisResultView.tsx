"use client";

import { useState } from "react";
import ConfidenceBadge from "./ConfidenceBadge";
import { READING_STEPS } from "@/lib/reading-steps";
import { METHOD_LABEL } from "@/lib/labels";
import type { AnalysisResult, Measurement, PostCheck, QualityIssue } from "@/lib/types";

const SEVERITY_STYLE: Record<PostCheck["severity"] | QualityIssue["severity"], string> = {
  critical: "border-rose-300 bg-rose-50 text-rose-900",
  block: "border-rose-300 bg-rose-50 text-rose-900",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-sky-200 bg-sky-50 text-sky-900",
};

const SOURCE_LABEL: Record<string, string> = {
  printed_on_image: "in trên ảnh",
  calibration_pulse: "xung chuẩn",
  user_provided: "người dùng nhập",
  unknown: "không rõ",
};

const SEVERITY_ICON: Record<string, string> = { critical: "⛔", block: "⛔", warning: "⚠️", info: "ℹ️" };

function Alert({ severity, children }: { severity: keyof typeof SEVERITY_STYLE; children: React.ReactNode }) {
  return (
    <div
      role={severity === "critical" || severity === "block" ? "alert" : "status"}
      className={`flex gap-2 rounded-md border p-3 text-sm ${SEVERITY_STYLE[severity]}`}
    >
      <span aria-hidden>{SEVERITY_ICON[severity]}</span>
      <div>{children}</div>
    </div>
  );
}

function MeasurementChip({ m }: { m: Measurement }) {
  const approx = m.method !== "measured_from_grid";
  return (
    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs">
      <span className="font-medium">{m.name}</span>
      <span>{m.value === null ? "—" : `${approx ? "≈" : ""}${m.value} ${m.unit}`}</span>
      <span className={`rounded px-1 ${approx ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
        {METHOD_LABEL[m.method]}
      </span>
      {m.leads.length > 0 && <span className="text-slate-500">({m.leads.join(", ")})</span>}
    </span>
  );
}

// Tiled "MÔ PHỎNG" watermark covering the whole result area (mock/simulated results only).
const WATERMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="320"><text x="260" y="175" text-anchor="middle" transform="rotate(-28 260 160)" font-family="Arial, sans-serif" font-size="76" font-weight="700" fill="rgb(225,29,72)" fill-opacity="0.13">MÔ PHỎNG</text></svg>`;
const WATERMARK_BG = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(WATERMARK_SVG)}")`;

export default function AnalysisResultView({ result }: { result: AnalysisResult }) {
  const [showImpression, setShowImpression] = useState(false);
  const [verified, setVerified] = useState<Record<number, boolean>>({});
  const vlm = result.vlm;
  const critical = result.post_checks.filter((c) => c.severity === "critical");
  const others = result.post_checks.filter((c) => c.severity !== "critical");
  const stepTitle = (id: string) => READING_STEPS.find((s) => s.id === id);
  // Printed-on-image wins; otherwise fall back to what the user entered (conflicts are flagged by post-checks).
  const ia = vlm?.image_assessment;
  const speed = ia?.paper_speed_mm_s ?? result.context.paper_speed_mm_s;
  const speedSource = ia?.paper_speed_mm_s ? SOURCE_LABEL[ia.paper_speed_source] : speed ? SOURCE_LABEL.user_provided : SOURCE_LABEL.unknown;
  const gain = ia?.gain_mm_mv ?? result.context.gain_mm_mv;
  const gainSource = ia?.gain_mm_mv ? SOURCE_LABEL[ia.gain_source] : gain ? SOURCE_LABEL.user_provided : SOURCE_LABEL.unknown;

  const simulated = result.model_info?.mode === "mock";

  return (
    <article className="relative space-y-6" aria-label={simulated ? "Kết quả phân tích ECG mô phỏng" : "Kết quả phân tích ECG"}>
      {simulated && (
        <div
          aria-hidden
          data-testid="simulated-watermark"
          className="pointer-events-none absolute inset-0 z-20 select-none rounded-lg"
          style={{ backgroundImage: WATERMARK_BG, backgroundRepeat: "repeat" }}
        />
      )}
      {/* Disclaimer is part of the result itself, not only the page chrome. */}
      <div className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
        <strong>Chỉ dùng cho học tập.</strong> {result.disclaimer}
        {result.model_info?.mode === "mock" && (
          <p className="mt-1 font-semibold text-rose-700">Đây là kết quả MÔ PHỎNG (mock), không phải phân tích ảnh thật.</p>
        )}
      </div>

      {critical.map((c) => (
        <Alert key={c.code} severity="critical">
          {c.message}
        </Alert>
      ))}

      {result.status === "blocked_by_quality_gate" && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Ảnh bị chặn ở bước kiểm tra chất lượng</h2>
          {result.quality_gate.issues.map((i) => (
            <Alert key={i.code} severity={i.severity}>
              {i.message}
            </Alert>
          ))}
        </section>
      )}

      {result.status === "not_performed" && vlm && (
        <Alert severity="warning">Không phân tích được: {vlm.not_performed_reason}</Alert>
      )}

      {vlm && vlm.analysis_performed && (
        <>
          {/* Quality + calibration */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Chất lượng ảnh & hiệu chuẩn</h2>
            <div className="grid gap-2 text-sm sm:grid-cols-3">
              <div className="rounded border bg-white p-2">
                Tốc độ giấy:{" "}
                <strong>{speed ? `${speed} mm/s` : "Chưa rõ"}</strong>
                <span className="block text-xs text-slate-500">Nguồn: {speedSource}</span>
              </div>
              <div className="rounded border bg-white p-2">
                Biên độ: <strong>{gain ? `${gain} mm/mV` : "Chưa rõ"}</strong>
                <span className="block text-xs text-slate-500">Nguồn: {gainSource}</span>
              </div>
              <div className="rounded border bg-white p-2">
                Chuyển đạo thiếu:{" "}
                <strong>
                  {vlm.image_assessment.leads_missing_or_unreadable.length
                    ? vlm.image_assessment.leads_missing_or_unreadable.join(", ")
                    : "Không"}
                </strong>
              </div>
            </div>
            {result.quality_gate.issues.map((i) => (
              <Alert key={i.code} severity={i.severity}>
                {i.message}
              </Alert>
            ))}
            {others.map((c) => (
              <Alert key={c.code + c.message} severity={c.severity}>
                {c.message}
              </Alert>
            ))}
          </section>

          {/* Step by step */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Đọc theo 8 bước</h2>
            <ol className="space-y-2">
              {vlm.steps.map((s) => {
                const meta = stepTitle(s.step);
                return (
                  <li key={s.step} className="rounded-lg border bg-white">
                    <details open={s.confidence !== "high"}>
                      <summary className="flex cursor-pointer items-center justify-between gap-2 p-3">
                        <span className="font-medium">
                          {meta?.order}. {meta?.title}
                        </span>
                        <ConfidenceBadge value={s.confidence} />
                      </summary>
                      <div className="space-y-2 border-t p-3 text-sm">
                        <p>
                          <span className="font-medium">Quan sát: </span>
                          {s.observation}
                        </p>
                        {s.measurements.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {s.measurements.map((m) => (
                              <MeasurementChip key={m.name} m={m} />
                            ))}
                          </div>
                        )}
                        <p>
                          <span className="font-medium">Nhận định: </span>
                          {s.interpretation}
                        </p>
                        {s.uncertainty_reason && (
                          <p className="text-amber-800">
                            <span className="font-medium">Vì sao chưa chắc: </span>
                            {s.uncertainty_reason}
                          </p>
                        )}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Must verify */}
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Bắt buộc tự đo lại trên bản in</h2>
            <ul className="space-y-1">
              {vlm.must_verify_on_paper.map((v, i) => (
                <li key={v.item} className="rounded border bg-white p-2 text-sm">
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={!!verified[i]}
                      onChange={() => setVerified((p) => ({ ...p, [i]: !p[i] }))}
                    />
                    <span>
                      <span className="font-medium">{v.item}</span>
                      <span className="block text-slate-600">{v.reason}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          {/* Impression, gated */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Gợi ý & chẩn đoán phân biệt</h2>
            {!showImpression ? (
              <div className="rounded-lg border border-dashed bg-white p-4 text-sm">
                <p>Hãy tự đưa ra kết luận của bạn trước khi xem gợi ý để tránh bị neo theo máy.</p>
                <button
                  type="button"
                  onClick={() => setShowImpression(true)}
                  className="mt-2 rounded-md bg-sky-600 px-3 py-1.5 text-white"
                >
                  Tôi đã tự đọc xong – hiện gợi ý
                </button>
              </div>
            ) : (
              <>
                {vlm.red_flags.map((r) => (
                  <Alert key={r.flag} severity={r.urgency === "emergent" ? "critical" : r.urgency === "urgent" ? "warning" : "info"}>
                    <strong>{r.flag}.</strong> {r.advice}
                  </Alert>
                ))}
                {vlm.primary_impression && (
                  <div className="rounded-lg border bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{vlm.primary_impression.label}</p>
                      <ConfidenceBadge value={vlm.primary_impression.confidence} />
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{vlm.primary_impression.rationale}</p>
                  </div>
                )}
                {vlm.key_findings.length > 0 && (
                  <ul className="ml-5 list-disc text-sm">
                    {vlm.key_findings.map((k) => (
                      <li key={k.finding}>
                        <strong>{k.finding}</strong> ({k.leads.join(", ")}): {k.evidence}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="border p-2">Chẩn đoán phân biệt</th>
                        <th className="border p-2">Ủng hộ</th>
                        <th className="border p-2">Chống lại</th>
                        <th className="border p-2">Tin cậy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vlm.differentials.map((d) => (
                        <tr key={d.diagnosis} className="bg-white align-top">
                          <td className="border p-2 font-medium">{d.diagnosis}</td>
                          <td className="border p-2">{d.supporting.join("; ")}</td>
                          <td className="border p-2">{d.against.join("; ")}</td>
                          <td className="border p-2">
                            <ConfidenceBadge value={d.confidence} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section>
            <h2 className="text-lg font-semibold">Giới hạn của lần đọc này</h2>
            <ul className="ml-5 list-disc text-sm text-slate-700">
              {vlm.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </section>
        </>
      )}

      <footer className="text-xs text-slate-500">
        Mã ca: {result.case_id} · Schema {result.schema_version}
        {result.model_info && ` · ${result.model_info.provider}/${result.model_info.model} · prompt ${result.model_info.prompt_version}`}
      </footer>
    </article>
  );
}
