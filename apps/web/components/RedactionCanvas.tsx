"use client";

import { useEffect, useRef, useState } from "react";
import type { TextRegion } from "@/lib/ocr";

interface Rect { x: number; y: number; w: number; h: number }
type Suggestion = TextRegion & { id: number };

interface Props {
  file: File;
  /** Called with a PNG re-encoded in the browser: redaction boxes burned in, all metadata dropped. */
  onExport: (blob: Blob) => void;
}

interface OcrState { busy: boolean; status: string; progress: number; error: string | null; done: boolean }
const OCR_IDLE: OcrState = { busy: false, status: "", progress: 0, error: null, done: false };

/**
 * Client-side de-identification (defense in depth; the server strips metadata again).
 * - createImageBitmap(..., { imageOrientation: "from-image" }) applies EXIF rotation,
 * - drawing to a canvas and exporting PNG discards EXIF/GPS/XMP/ICC,
 * - black boxes drawn by the user are burned into the pixels,
 * - optional local OCR (Tesseract.js in a Web Worker) only SUGGESTS text boxes; nothing is covered until the user accepts.
 */
export default function RedactionCanvas({ file, onExport }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [rects, setRects] = useState<Rect[]>([]);
  const [draft, setDraft] = useState<Rect | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [ocr, setOcr] = useState<OcrState>(OCR_IDLE);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSuggestions([]);
    setOcr(OCR_IDLE);
    createImageBitmap(file, { imageOrientation: "from-image" }).then((bmp) => {
      if (!cancelled) setBitmap(bmp);
    });
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !bitmap) return;
    c.width = bitmap.width;
    c.height = bitmap.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    ctx.fillStyle = "#000";
    for (const r of rects) ctx.fillRect(r.x, r.y, r.w, r.h);
    // Suggestions are drawn on the preview only; exportPng() never includes them.
    ctx.lineWidth = Math.max(2, c.width / 500);
    for (const s of suggestions) {
      ctx.setLineDash([ctx.lineWidth * 3, ctx.lineWidth * 2]);
      ctx.strokeStyle = s.keep ? "#16a34a" : "#ea580c";
      ctx.strokeRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = s.keep ? "rgba(22,163,74,0.08)" : "rgba(234,88,12,0.15)";
      ctx.fillRect(s.x, s.y, s.w, s.h);
    }
    ctx.setLineDash([]);
    if (draft) {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(draft.x, draft.y, draft.w, draft.h);
    }
  }, [bitmap, rects, draft, suggestions]);

  const toCanvas = (e: React.PointerEvent) => {
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  };

  const norm = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y),
  });

  const runOcr = async () => {
    if (!bitmap) return;
    setOcr({ ...OCR_IDLE, busy: true, status: "Đang tải bộ nhận dạng chữ…" });
    try {
      const src = document.createElement("canvas");
      src.width = bitmap.width;
      src.height = bitmap.height;
      src.getContext("2d")!.drawImage(bitmap, 0, 0);
      const { detectTextRegions } = await import("@/lib/ocr");
      const found = await detectTextRegions(src, (status, progress) =>
        setOcr((o) => ({ ...o, status: status === "recognizing text" ? "Đang nhận dạng chữ…" : "Đang tải bộ nhận dạng chữ…", progress })),
      );
      setSuggestions(found.map((f, i) => ({ ...f, id: i })));
      setOcr({ ...OCR_IDLE, progress: 1, done: true });
    } catch {
      setOcr({ ...OCR_IDLE, error: "Không chạy được nhận dạng chữ trên trình duyệt này. Hãy che thủ công." });
    }
  };

  const accept = (ids: number[]) => {
    const chosen = suggestions.filter((s) => ids.includes(s.id));
    setRects((p) => [...p, ...chosen.map(({ x, y, w, h }) => ({ x, y, w, h }))]);
    setSuggestions((p) => p.filter((s) => !ids.includes(s.id)));
  };
  const dismiss = (id: number) => setSuggestions((p) => p.filter((s) => s.id !== id));
  const toCover = suggestions.filter((s) => !s.keep);

  // Export from a fresh canvas: only the image and confirmed black boxes, never suggestion outlines or the drag preview.
  const exportPng = () => {
    if (!bitmap) return;
    const out = document.createElement("canvas");
    out.width = bitmap.width;
    out.height = bitmap.height;
    const ctx = out.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    ctx.fillStyle = "#000";
    for (const r of rects) ctx.fillRect(r.x, r.y, r.w, r.h);
    out.toBlob((blob) => blob && onExport(blob), "image/png");
  };

  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-700">
        Kéo chuột để <strong>tô đen</strong> tên, mã bệnh nhân, ngày sinh, tên cơ sở y tế và mọi thông tin định danh.
        Không che các chuyển đạo, thông số tốc độ giấy/biên độ.
      </p>
      <canvas
        ref={canvas}
        className="max-h-[60vh] w-full cursor-crosshair touch-none rounded-lg border object-contain"
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          start.current = toCanvas(e);
        }}
        onPointerMove={(e) => start.current && setDraft(norm(start.current, toCanvas(e)))}
        onPointerUp={(e) => {
          if (start.current) {
            const r = norm(start.current, toCanvas(e));
            if (r.w > 4 && r.h > 4) setRects((p) => [...p, r]);
          }
          start.current = null;
          setDraft(null);
        }}
      />

      <div className="space-y-2 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="rounded-md border border-orange-400 bg-white px-3 py-1 text-sm disabled:opacity-50"
            onClick={runOcr}
            disabled={!bitmap || ocr.busy}
          >
            {ocr.busy ? "Đang tìm chữ…" : "Gợi ý vùng có chữ (OCR)"}
          </button>
          <span className="text-xs text-slate-600">
            Chạy ngay trên trình duyệt, ảnh không được gửi đi. Gợi ý có thể sót hoặc sai: bạn vẫn phải tự kiểm tra và xác nhận từng vùng.
          </span>
        </div>
        {ocr.busy && (
          <div>
            <p className="text-xs">{ocr.status} {Math.round(ocr.progress * 100)}%</p>
            <div className="mt-1 h-1.5 rounded bg-orange-100">
              <div className="h-1.5 rounded bg-orange-500" style={{ width: `${Math.round(ocr.progress * 100)}%` }} />
            </div>
          </div>
        )}
        {ocr.error && <p role="alert" className="text-rose-700">{ocr.error}</p>}
        {ocr.done && suggestions.length === 0 && (
          <p className="text-xs">Không còn gợi ý nào. OCR không thấy chữ không có nghĩa là ảnh đã sạch thông tin: hãy tự kiểm tra lại.</p>
        )}
        {suggestions.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span>
                {toCover.length} vùng gợi ý che (khung cam)
                {suggestions.length > toCover.length && `, ${suggestions.length - toCover.length} nhãn chuyển đạo/thông số nên giữ (khung xanh)`}.
              </span>
              {toCover.length > 0 && (
                <button type="button" className="rounded-md bg-orange-600 px-3 py-1 text-white" onClick={() => accept(toCover.map((s) => s.id))}>
                  Che tất cả vùng cam
                </button>
              )}
            </div>
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {suggestions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 rounded border bg-white p-1.5">
                  <span className={`h-3 w-3 shrink-0 rounded-sm ${s.keep ? "bg-green-600" : "bg-orange-500"}`} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs" title={s.text}>{s.text}</span>
                  <span className="text-xs text-slate-500">{s.confidence}%</span>
                  <button type="button" className="rounded border px-2 py-0.5 text-xs hover:bg-slate-50" onClick={() => accept([s.id])}>Che</button>
                  <button type="button" className="rounded border px-2 py-0.5 text-xs hover:bg-slate-50" onClick={() => dismiss(s.id)}>Bỏ qua</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setRects((p) => p.slice(0, -1))} disabled={!rects.length}>
          Hoàn tác
        </button>
        <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setRects([])} disabled={!rects.length}>
          Xóa hết vùng che
        </button>
        <button type="button" className="ml-auto rounded-md bg-sky-600 px-3 py-1 text-sm text-white disabled:bg-slate-300" onClick={exportPng} disabled={!bitmap}>
          {toCover.length ? `Dùng ảnh (còn ${toCover.length} gợi ý chưa xử lý)` : `Dùng ảnh đã che (${rects.length} vùng)`}
        </button>
      </div>
    </div>
  );
}
