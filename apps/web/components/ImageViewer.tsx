"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Mode = "pan" | "calibrate" | "measure";
interface Pt { x: number; y: number }

interface Props {
  src: string;
  alt: string;
  width: number; // natural image size, px
  height: number;
  paperSpeed?: 25 | 50 | null; // mm/s
  gain?: 5 | 10 | 20 | null; // mm/mV
}

const MIN_SCALE = 0.2;
const MAX_SCALE = 8;

/**
 * Zoom/pan viewer with basic calipers.
 * 1. "Hiệu chuẩn": click both ends of ONE large box (5 mm) → px/mm.
 * 2. "Đo": click two points → Δt (ms) and Δ amplitude (mV) from paper speed and gain.
 * Measurements are approximations for learning; always confirm on paper.
 */
export default function ImageViewer({ src, alt, width, height, paperSpeed, gain }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Pt>({ x: 0, y: 0 });
  const [mode, setMode] = useState<Mode>("pan");
  const [points, setPoints] = useState<Pt[]>([]);
  const [pxPerMm, setPxPerMm] = useState<number | null>(null);
  const drag = useRef<{ start: Pt; origin: Pt } | null>(null);

  const toImage = useCallback(
    (clientX: number, clientY: number): Pt => {
      const r = box.current!.getBoundingClientRect();
      return { x: (clientX - r.left - offset.x) / scale, y: (clientY - r.top - offset.y) / scale };
    },
    [offset, scale],
  );

  const zoomAt = (factor: number, clientX?: number, clientY?: number) => {
    const r = box.current!.getBoundingClientRect();
    const cx = (clientX ?? r.left + r.width / 2) - r.left;
    const cy = (clientY ?? r.top + r.height / 2) - r.top;
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * factor));
    const k = next / scale;
    setOffset({ x: cx - (cx - offset.x) * k, y: cy - (cy - offset.y) * k });
    setScale(next);
  };

  const fit = () => {
    const r = box.current!.getBoundingClientRect();
    const s = Math.min(r.width / width, r.height / height);
    setScale(s);
    setOffset({ x: (r.width - width * s) / 2, y: (r.height - height * s) / 2 });
  };

  // Start fitted to the frame (re-fit when a different image is shown).
  useEffect(() => {
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, width, height]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (mode === "pan") {
      (e.target as Element).setPointerCapture(e.pointerId);
      drag.current = { start: { x: e.clientX, y: e.clientY }, origin: offset };
      return;
    }
    const p = toImage(e.clientX, e.clientY);
    const next = points.length >= 2 ? [p] : [...points, p];
    setPoints(next);
    if (mode === "calibrate" && next.length === 2) {
      const d = Math.hypot(next[1].x - next[0].x, next[1].y - next[0].y);
      if (d > 2) setPxPerMm(d / 5);
      setMode("measure");
      setPoints([]);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setOffset({
      x: drag.current.origin.x + e.clientX - drag.current.start.x,
      y: drag.current.origin.y + e.clientY - drag.current.start.y,
    });
  };

  const measurement = (() => {
    if (mode !== "measure" || points.length !== 2 || !pxPerMm) return null;
    const dxMm = Math.abs(points[1].x - points[0].x) / pxPerMm;
    const dyMm = Math.abs(points[1].y - points[0].y) / pxPerMm;
    return {
      dxMm,
      dyMm,
      ms: paperSpeed ? (dxMm / paperSpeed) * 1000 : null,
      mv: gain ? dyMm / gain : null,
    };
  })();

  const btn = (active: boolean) =>
    `rounded-md border px-2 py-1 text-sm ${active ? "border-sky-600 bg-sky-600 text-white" : "bg-white hover:bg-slate-50"}`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn(false)} onClick={() => zoomAt(1.25)} aria-label="Phóng to">＋</button>
        <button type="button" className={btn(false)} onClick={() => zoomAt(0.8)} aria-label="Thu nhỏ">－</button>
        <button type="button" className={btn(false)} onClick={fit}>Vừa khung</button>
        <span className="mx-1 h-5 w-px bg-slate-300" />
        <button type="button" className={btn(mode === "pan")} onClick={() => { setMode("pan"); setPoints([]); }}>Kéo</button>
        <button type="button" className={btn(mode === "calibrate")} onClick={() => { setMode("calibrate"); setPoints([]); }}>
          Hiệu chuẩn (1 ô lớn)
        </button>
        <button
          type="button"
          className={btn(mode === "measure")}
          disabled={!pxPerMm}
          onClick={() => { setMode("measure"); setPoints([]); }}
          title={pxPerMm ? undefined : "Hiệu chuẩn trước"}
        >
          Đo
        </button>
        <span className="text-xs text-slate-500">
          {Math.round(scale * 100)}% {pxPerMm ? `· ${pxPerMm.toFixed(1)} px/mm` : "· chưa hiệu chuẩn"}
        </span>
      </div>

      <div
        ref={box}
        className={`relative h-[60vh] min-h-80 touch-none overflow-hidden rounded-lg border bg-slate-200 ${
          mode === "pan" ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair"
        }`}
        onWheel={(e) => zoomAt(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, width, height }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- blob/API URLs, not optimizable */}
          <img src={src} alt={alt} width={width} height={height} draggable={false} className="select-none" />
          <svg className="pointer-events-none absolute inset-0" viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
            {points.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={4 / scale} fill={mode === "calibrate" ? "#0284c7" : "#dc2626"} />
            ))}
            {points.length === 2 && (
              <>
                <line x1={points[0].x} y1={points[0].y} x2={points[1].x} y2={points[0].y} stroke="#dc2626" strokeWidth={2 / scale} />
                <line x1={points[1].x} y1={points[0].y} x2={points[1].x} y2={points[1].y} stroke="#dc2626" strokeWidth={2 / scale} strokeDasharray={`${4 / scale}`} />
              </>
            )}
          </svg>
        </div>
      </div>

      <div className="min-h-6 text-sm" aria-live="polite">
        {mode === "calibrate" && "Bấm vào hai cạnh của MỘT ô lớn (5 mm) theo chiều ngang."}
        {mode === "measure" && points.length < 2 && "Bấm điểm đầu và điểm cuối cần đo (ví dụ đầu P → đầu QRS)."}
        {measurement && (
          <span>
            Ngang: <strong>{measurement.dxMm.toFixed(1)} mm</strong>
            {measurement.ms !== null ? <> ≈ <strong>{Math.round(measurement.ms)} ms</strong></> : " (chưa có tốc độ giấy)"}
            {" · "}Dọc: <strong>{measurement.dyMm.toFixed(1)} mm</strong>
            {measurement.mv !== null ? <> ≈ <strong>{measurement.mv.toFixed(2)} mV</strong></> : " (chưa có biên độ)"}
            <span className="ml-2 text-xs text-amber-700">Ước lượng trên ảnh – đối chiếu bản in.</span>
          </span>
        )}
      </div>
    </div>
  );
}
