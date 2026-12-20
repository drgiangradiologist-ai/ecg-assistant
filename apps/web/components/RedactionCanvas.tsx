"use client";

import { useEffect, useRef, useState } from "react";

interface Rect { x: number; y: number; w: number; h: number }

interface Props {
  file: File;
  /** Called with a PNG re-encoded in the browser: redaction boxes burned in, all metadata dropped. */
  onExport: (blob: Blob) => void;
}

/**
 * Client-side de-identification (defense in depth; the server strips metadata again).
 * - createImageBitmap(..., { imageOrientation: "from-image" }) applies EXIF rotation,
 * - drawing to a canvas and exporting PNG discards EXIF/GPS/XMP/ICC,
 * - black boxes drawn by the user are burned into the pixels.
 */
export default function RedactionCanvas({ file, onExport }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [rects, setRects] = useState<Rect[]>([]);
  const [draft, setDraft] = useState<Rect | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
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
    if (draft) {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(draft.x, draft.y, draft.w, draft.h);
    }
  }, [bitmap, rects, draft]);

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

  const exportPng = () => {
    const c = canvas.current;
    if (!c) return;
    setDraft(null);
    c.toBlob((blob) => blob && onExport(blob), "image/png");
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
      <div className="flex gap-2">
        <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setRects((p) => p.slice(0, -1))} disabled={!rects.length}>
          Hoàn tác
        </button>
        <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => setRects([])} disabled={!rects.length}>
          Xóa hết vùng che
        </button>
        <button type="button" className="ml-auto rounded-md bg-sky-600 px-3 py-1 text-sm text-white disabled:bg-slate-300" onClick={exportPng} disabled={!bitmap}>
          Dùng ảnh đã che ({rects.length} vùng)
        </button>
      </div>
    </div>
  );
}
