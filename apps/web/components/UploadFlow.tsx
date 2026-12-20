"use client";

import { useEffect, useState } from "react";
import AnalysisResultView from "./AnalysisResultView";
import ClinicalContextForm, { EMPTY_CONTEXT } from "./ClinicalContextForm";
import ImageViewer from "./ImageViewer";
import RedactionCanvas from "./RedactionCanvas";
import { ApiError, createAnalysis, imageUrl, uploadImage } from "@/lib/api";
import type { AnalysisResult, ClinicalContext, ImageUploadResponse } from "@/lib/types";
import example from "@/data/analysis-result.example.json";

type Stage = "consent" | "redact" | "review" | "result";

const CONSENT_ITEMS = [
  "Tôi đã che hoặc cắt bỏ họ tên, mã bệnh nhân, ngày sinh, số giường, tên cơ sở y tế trên ảnh.",
  "Ảnh không chứa khuôn mặt hay thông tin cá nhân nào khác.",
  "Tôi hiểu kết quả chỉ phục vụ học tập, không dùng để chẩn đoán hay quyết định cấp cứu.",
];

export default function UploadFlow() {
  const [stage, setStage] = useState<Stage>("consent");
  const [consent, setConsent] = useState(CONSENT_ITEMS.map(() => false));
  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<ImageUploadResponse | null>(null);
  const [context, setContext] = useState<ClinicalContext>(EMPTY_CONTEXT);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allConsented = consent.every(Boolean);

  // Warn before leaving with an un-anonymized file loaded in memory.
  useEffect(() => {
    if (stage !== "redact") return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [stage]);

  const run = async <T,>(fn: () => Promise<T>) => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không kết nối được máy chủ phân tích.");
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  const onRedacted = async (blob: Blob) => {
    const res = await run(() => uploadImage(blob, allConsented));
    if (res) {
      setUpload(res);
      setStage("review");
    }
  };

  const onAnalyze = async () => {
    if (!upload) return;
    const res = await run(() => createAnalysis(upload.image_id, context));
    if (res) {
      setResult(res);
      setStage("result");
    }
  };

  const reset = () => {
    setStage("consent");
    setFile(null);
    setUpload(null);
    setResult(null);
    setContext(EMPTY_CONTEXT);
    setConsent(CONSENT_ITEMS.map(() => false));
  };

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-2 text-sm">
        {(["consent", "redact", "review", "result"] as Stage[]).map((s, i) => (
          <li key={s} className={`rounded-full px-3 py-1 ${stage === s ? "bg-sky-600 text-white" : "bg-slate-200"}`}>
            {i + 1}. {{ consent: "Ẩn danh & chọn ảnh", redact: "Che thông tin", review: "Chất lượng & ngữ cảnh", result: "Kết quả" }[s]}
          </li>
        ))}
      </ol>

      {error && (
        <div role="alert" className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
          {error}
        </div>
      )}

      {stage === "consent" && (
        <section className="space-y-4 rounded-xl border bg-white p-4">
          <h2 className="text-lg font-semibold">Bước 1. Ẩn danh hóa trước khi tải ảnh</h2>
          <ul className="space-y-2">
            {CONSENT_ITEMS.map((c, i) => (
              <li key={c}>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox" className="mt-0.5" checked={consent[i]}
                    onChange={() => setConsent((p) => p.map((v, j) => (j === i ? !v : v)))}
                  />
                  {c}
                </label>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">
            Ảnh được mã hóa lại ngay trên trình duyệt (xóa EXIF/GPS/thông tin thiết bị) và máy chủ xóa metadata thêm một lần nữa.
            Ảnh gốc không bao giờ được lưu.
          </p>
          <input
            type="file" accept="image/jpeg,image/png,image/webp" disabled={!allConsented}
            className="block text-sm file:mr-3 file:rounded-md file:border-0 file:bg-sky-600 file:px-3 file:py-1.5 file:text-white disabled:opacity-50"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFile(f);
                setStage("redact");
              }
            }}
          />
          <button
            type="button" className="text-sm text-sky-700 underline"
            onClick={() => { setResult(example as AnalysisResult); setStage("result"); }}
          >
            Xem kết quả mẫu (không cần máy chủ)
          </button>
        </section>
      )}

      {stage === "redact" && file && (
        <section className="space-y-3 rounded-xl border bg-white p-4">
          <h2 className="text-lg font-semibold">Bước 2. Che thông tin hành chính</h2>
          <RedactionCanvas file={file} onExport={onRedacted} />
          {busy && <p className="text-sm">Đang tải lên và kiểm tra chất lượng…</p>}
        </section>
      )}

      {stage === "review" && upload && (
        <section className="space-y-4 rounded-xl border bg-white p-4">
          <h2 className="text-lg font-semibold">Bước 3. Kiểm tra chất lượng & ngữ cảnh</h2>
          <div
            className={`rounded-md border p-3 text-sm ${
              upload.quality.status === "block"
                ? "border-rose-300 bg-rose-50"
                : upload.quality.status === "warn"
                  ? "border-amber-300 bg-amber-50"
                  : "border-emerald-300 bg-emerald-50"
            }`}
          >
            <p className="font-medium">
              Chất lượng ảnh: {{ pass: "Đạt", warn: "Có cảnh báo", block: "Không đạt – cần chụp lại" }[upload.quality.status]}
            </p>
            <ul className="ml-5 list-disc">
              {upload.quality.issues.map((i) => (
                <li key={i.code}>{i.message}</li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-slate-600">
              Đã xóa metadata: {upload.metadata_removed.length ? upload.metadata_removed.join(", ") : "không có"}.
            </p>
          </div>

          <ImageViewer
            src={imageUrl(upload.image_id)} alt="Ảnh ECG đã ẩn danh"
            width={upload.width} height={upload.height}
            paperSpeed={context.paper_speed_mm_s} gain={context.gain_mm_mv}
          />

          <ClinicalContextForm value={context} onChange={setContext} />

          <div className="flex gap-2">
            <button type="button" className="rounded-md border px-3 py-1.5 text-sm" onClick={reset}>
              Chọn ảnh khác
            </button>
            <button
              type="button"
              disabled={busy || upload.quality.status === "block"}
              onClick={onAnalyze}
              className="ml-auto rounded-md bg-sky-600 px-4 py-1.5 text-sm text-white disabled:bg-slate-300"
            >
              {busy ? "Đang phân tích…" : "Phân tích"}
            </button>
          </div>
        </section>
      )}

      {stage === "result" && result && (
        <section className="space-y-4">
          <AnalysisResultView result={result} />
          <button type="button" className="rounded-md border px-3 py-1.5 text-sm" onClick={reset}>
            Phân tích ảnh khác
          </button>
        </section>
      )}
    </div>
  );
}
