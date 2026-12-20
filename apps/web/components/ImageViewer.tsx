"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Mode = "pan" | "calibrate" | "interval" | "st";
type IntervalKind = "RR" | "PR" | "QRS" | "QT" | "Khác";
interface Pt { x: number; y: number }

interface Saved {
  id: number;
  lead: string;
  kind: IntervalKind | "ST";
  a: Pt; // interval: start; ST: point on the baseline (PR/TP segment)
  b: Pt; // interval: end; ST: J point
  mm: number; // interval: horizontal mm; ST: deviation in mm (positive = elevation)
  ms: number | null;
  mv: number | null;
}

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
const MAX_ROTATION = 15;
const LEADS = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6", "DII dài"];
const KINDS: IntervalKind[] = ["RR", "PR", "QRS", "QT", "Khác"];
const AVG_BEATS = 3;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const fmt = (x: number | null | undefined, d = 0) => (x == null || !Number.isFinite(x) ? "" : x.toFixed(d));

function download(blob: Blob, name: string) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    /* downloads may be blocked in sandboxed frames: copy/preview fallbacks are offered */
  }
}

/**
 * Zoom/pan viewer with measuring tools (learning aid, always confirm on paper):
 * 1. Deskew: rotate the image ±15° so the grid is level.
 * 2. Calibrate: click two points N large boxes apart (N × 5 mm); repeat to average px/mm.
 * 3. Interval caliper (RR, PR, QRS, QT…): two clicks → horizontal ms.
 * 4. ST tool: click the baseline (PR/TP segment), then the J point → deviation in mm and mV.
 * Measurements are logged per lead; the last 3 beats per lead/type are averaged; export CSV or a PNG snapshot.
 */
export default function ImageViewer({ src, alt, width, height, paperSpeed, gain }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Pt>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [mode, setMode] = useState<Mode>("pan");
  const [points, setPoints] = useState<Pt[]>([]);
  const [calibs, setCalibs] = useState<number[]>([]);
  const [calibBoxes, setCalibBoxes] = useState(5);
  const [speed, setSpeed] = useState<25 | 50 | null>(paperSpeed ?? null);
  const [gainV, setGainV] = useState<5 | 10 | 20 | null>(gain ?? null);
  const [lead, setLead] = useState("II");
  const [kind, setKind] = useState<IntervalKind>("RR");
  const [saved, setSaved] = useState<Saved[]>([]);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const drag = useRef<{ start: Pt; origin: Pt } | null>(null);
  const nextId = useRef(1);

  useEffect(() => setSpeed(paperSpeed ?? null), [paperSpeed]);
  useEffect(() => setGainV(gain ?? null), [gain]);

  const pxPerMm = calibs.length ? mean(calibs) : null;

  const toImage = useCallback(
    (clientX: number, clientY: number): Pt => {
      const r = box.current!.getBoundingClientRect();
      return { x: (clientX - r.left - offset.x) / scale, y: (clientY - r.top - offset.y) / scale };
    },
    [offset, scale],
  );

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const r = box.current!.getBoundingClientRect();
      const cx = (clientX ?? r.left + r.width / 2) - r.left;
      const cy = (clientY ?? r.top + r.height / 2) - r.top;
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * factor));
      const k = next / scale;
      setOffset({ x: cx - (cx - offset.x) * k, y: cy - (cy - offset.y) * k });
      setScale(next);
    },
    [scale, offset],
  );

  const fit = useCallback(() => {
    const r = box.current!.getBoundingClientRect();
    const s = Math.min(r.width / width, r.height / height);
    setScale(s);
    setOffset({ x: (r.width - width * s) / 2, y: (r.height - height * s) / 2 });
  }, [width, height]);

  // Start fitted to the frame (re-fit when a different image is shown).
  useEffect(() => {
    fit();
    setSaved([]);
    setCalibs([]);
    setRotation(0);
    setSnapshot(null);
  }, [src, fit]);

  const switchMode = useCallback((m: Mode) => {
    setMode(m);
    setPoints([]);
  }, []);

  const rotate = useCallback((deg: number) => {
    setRotation((r) => Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, Math.round((r + deg) * 2) / 2)));
    setPoints([]);
  }, []);

  const undo = useCallback(() => setSaved((s) => s.slice(0, -1)), []);

  // ms and mV are derived from mm at render time so changing paper speed or gain updates every measurement.
  const view = useMemo(
    () =>
      saved.map((s) => ({
        ...s,
        ms: s.kind !== "ST" && speed ? (s.mm / speed) * 1000 : null,
        mv: s.kind === "ST" && gainV ? s.mm / gainV : null,
      })),
    [saved, speed, gainV],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    if (mode === "pan") {
      (e.target as Element).setPointerCapture(e.pointerId);
      drag.current = { start: { x: e.clientX, y: e.clientY }, origin: offset };
      return;
    }
    const p = toImage(e.clientX, e.clientY);
    const next = [...points, p];
    if (next.length < 2) {
      setPoints(next);
      return;
    }
    const [a, b] = next;
    setPoints([]);
    if (mode === "calibrate") {
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d > 4 && calibBoxes > 0) setCalibs((c) => [...c, d / (calibBoxes * 5)]);
      return;
    }
    if (!pxPerMm) return;
    if (mode === "interval") {
      const mm = Math.abs(b.x - a.x) / pxPerMm;
      setSaved((s) => [...s, { id: nextId.current++, lead, kind, a, b, mm, ms: null, mv: null }]);
    } else {
      const mm = (a.y - b.y) / pxPerMm; // screen y grows downward: J above baseline = elevation
      setSaved((s) => [...s, { id: nextId.current++, lead, kind: "ST", a, b, mm, ms: null, mv: null }]);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setOffset({
      x: drag.current.origin.x + e.clientX - drag.current.start.x,
      y: drag.current.origin.y + e.clientY - drag.current.start.y,
    });
  };

  // Keyboard shortcuts (ignored while typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const map: Record<string, () => void> = {
        k: () => switchMode("pan"),
        c: () => switchMode("calibrate"),
        m: () => pxPerMm && switchMode("interval"),
        s: () => pxPerMm && switchMode("st"),
        "+": () => zoomAt(1.25),
        "=": () => zoomAt(1.25),
        "-": () => zoomAt(0.8),
        "0": () => fit(),
        "[": () => rotate(-0.5),
        "]": () => rotate(0.5),
        z: () => undo(),
        escape: () => setPoints([]),
      };
      if (map[k]) {
        e.preventDefault();
        map[k]();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [switchMode, zoomAt, fit, rotate, undo, pxPerMm]);

  /** Per lead/type: average of the last 3 measurements, plus HR and QTc when RR and QT exist for the lead. */
  const summary = useMemo(() => {
    const groups = new Map<string, Saved[]>();
    for (const s of view) {
      const key = `${s.lead}|${s.kind}`;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    const rows = [...groups.entries()].map(([key, list]) => {
      const [lead, kind] = key.split("|");
      const last = list.slice(-AVG_BEATS);
      return {
        lead,
        kind,
        n: list.length,
        used: last.length,
        mm: mean(last.map((s) => s.mm)),
        ms: last.every((s) => s.ms != null) ? mean(last.map((s) => s.ms!)) : null,
        mv: last.every((s) => s.mv != null) ? mean(last.map((s) => s.mv!)) : null,
      };
    });
    const derived = [...new Set(rows.map((r) => r.lead))].flatMap((l) => {
      const rr = rows.find((r) => r.lead === l && r.kind === "RR")?.ms;
      const qt = rows.find((r) => r.lead === l && r.kind === "QT")?.ms;
      if (!rr) return [];
      const s = rr / 1000;
      return [{ lead: l, hr: 60000 / rr, bazett: qt ? qt / Math.sqrt(s) : null, fridericia: qt ? qt / Math.cbrt(s) : null }];
    });
    return { rows, derived };
  }, [view]);

  const csv = () => {
    const lines = [
      "stt,chuyen_dao,loai,mm,ms,mV,toc_do_giay_mm_s,bien_do_mm_mV,px_per_mm,goc_xoay_do",
      ...view.map((s, i) =>
        [i + 1, s.lead, s.kind, fmt(s.mm, 2), fmt(s.ms), fmt(s.mv, 2), speed ?? "", gainV ?? "", fmt(pxPerMm, 3), rotation].join(","),
      ),
      "",
      `trung_binh_${AVG_BEATS}_nhip_gan_nhat`,
      "chuyen_dao,loai,so_lan_do,so_nhip_tinh_tb,mm_tb,ms_tb,mV_tb",
      ...summary.rows.map((r) => [r.lead, r.kind, r.n, r.used, fmt(r.mm, 2), fmt(r.ms), fmt(r.mv, 2)].join(",")),
      "",
      "chuyen_dao,tan_so_l_ph,QTc_Bazett_ms,QTc_Fridericia_ms",
      ...summary.derived.map((d) => [d.lead, fmt(d.hr), fmt(d.bazett), fmt(d.fridericia)].join(",")),
      "",
      "Ước lượng trên ảnh phục vụ học tập; đối chiếu bản in. Không dùng để chẩn đoán.",
    ];
    return "\uFEFF" + lines.join("\n");
  };

  const exportCsv = () => download(new Blob([csv()], { type: "text/csv;charset=utf-8" }), "do-ecg.csv");

  const copyCsv = async () => {
    try {
      await navigator.clipboard.writeText(csv().slice(1));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const exportImage = () => {
    const img = imgRef.current;
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -width / 2, -height / 2, width, height);
    ctx.restore();
    const lw = Math.max(2, width / 600);
    ctx.lineWidth = lw;
    ctx.font = `${Math.round(lw * 7)}px sans-serif`;
    for (const s of view) drawSaved(ctx, s, lw);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(0, height - lw * 12, width, lw * 12);
    ctx.fillStyle = "#b45309";
    ctx.fillText("Ước lượng trên ảnh phục vụ học tập – đối chiếu bản in, không dùng để chẩn đoán.", lw * 4, height - lw * 4);
    try {
      const url = c.toDataURL("image/png");
      setSnapshot(url);
      c.toBlob((b) => b && download(b, "do-ecg.png"), "image/png");
    } catch {
      setSnapshot(null);
    }
  };

  const btn = (active: boolean) =>
    `rounded-md border px-2 py-1 text-sm disabled:opacity-40 ${active ? "border-sky-600 bg-sky-600 text-white" : "bg-white hover:bg-slate-50"}`;
  const sel = "rounded-md border border-slate-300 bg-white px-1 py-1 text-sm";
  const sw = 2 / scale;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn(false)} onClick={() => zoomAt(1.25)} aria-label="Phóng to" title="Phóng to (+)">＋</button>
        <button type="button" className={btn(false)} onClick={() => zoomAt(0.8)} aria-label="Thu nhỏ" title="Thu nhỏ (−)">－</button>
        <button type="button" className={btn(false)} onClick={fit} title="Vừa khung (0)">Vừa khung</button>
        <span className="mx-1 h-5 w-px bg-slate-300" />
        <button type="button" className={btn(mode === "pan")} onClick={() => switchMode("pan")} title="Phím K">Kéo</button>
        <button type="button" className={btn(mode === "calibrate")} onClick={() => switchMode("calibrate")} title="Phím C">Hiệu chuẩn</button>
        <button type="button" className={btn(mode === "interval")} disabled={!pxPerMm} onClick={() => switchMode("interval")} title={pxPerMm ? "Phím M" : "Hiệu chuẩn trước"}>
          Đo khoảng (ms)
        </button>
        <button type="button" className={btn(mode === "st")} disabled={!pxPerMm} onClick={() => switchMode("st")} title={pxPerMm ? "Phím S" : "Hiệu chuẩn trước"}>
          Đo ST
        </button>
        <span className="text-xs text-slate-500">
          {Math.round(scale * 100)}% {pxPerMm ? `· ${pxPerMm.toFixed(2)} px/mm (${calibs.length} lần)` : "· chưa hiệu chuẩn"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-white p-2 text-sm">
        <label className="flex items-center gap-2">
          Chỉnh nghiêng
          <input
            type="range" min={-MAX_ROTATION} max={MAX_ROTATION} step={0.5} value={rotation}
            onChange={(e) => { setRotation(Number(e.target.value)); setPoints([]); }}
            className="w-32" aria-label="Góc xoay ảnh (độ)"
          />
          <span className="w-12 tabular-nums">{rotation > 0 ? "+" : ""}{rotation}°</span>
        </label>
        <label className="flex items-center gap-1">
          Hiệu chuẩn qua
          <input
            type="number" min={1} max={20} value={calibBoxes}
            onChange={(e) => setCalibBoxes(Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 1))))}
            className="w-14 rounded-md border border-slate-300 px-1 py-0.5 text-base"
            aria-label="Số ô lớn giữa hai điểm hiệu chuẩn"
          />
          ô lớn
        </label>
        {calibs.length > 0 && (
          <button type="button" className="text-xs text-sky-700 underline" onClick={() => setCalibs([])}>Xóa hiệu chuẩn</button>
        )}
        <label className="flex items-center gap-1">
          Tốc độ giấy
          <select className={sel} value={speed ?? ""} onChange={(e) => setSpeed(e.target.value ? (Number(e.target.value) as 25 | 50) : null)}>
            <option value="">chưa rõ</option><option value="25">25 mm/s</option><option value="50">50 mm/s</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          Biên độ
          <select className={sel} value={gainV ?? ""} onChange={(e) => setGainV(e.target.value ? (Number(e.target.value) as 5 | 10 | 20) : null)}>
            <option value="">chưa rõ</option><option value="5">5 mm/mV</option><option value="10">10 mm/mV</option><option value="20">20 mm/mV</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          Chuyển đạo
          <select className={sel} value={lead} onChange={(e) => setLead(e.target.value)}>
            {LEADS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        {mode === "interval" && (
          <label className="flex items-center gap-1">
            Loại
            <select className={sel} value={kind} onChange={(e) => setKind(e.target.value as IntervalKind)}>
              {KINDS.map((k) => <option key={k}>{k}</option>)}
            </select>
          </label>
        )}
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
          <div style={{ transform: `rotate(${rotation}deg)`, transformOrigin: "50% 50%", width, height }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- blob/API URLs, not optimizable */}
            <img ref={imgRef} src={src} alt={alt} width={width} height={height} draggable={false} className="select-none" />
          </div>
          {/* Overlay is NOT rotated: horizontal on screen = along the deskewed grid. */}
          <svg className="pointer-events-none absolute inset-0 overflow-visible" viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
            {view.map((s) => <SavedShape key={s.id} s={s} sw={sw} scale={scale} />)}
            {points.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={4 / scale} fill={mode === "calibrate" ? "#0284c7" : "#dc2626"} />
            ))}
            {mode === "st" && points.length === 1 && (
              <line x1={points[0].x - 200} y1={points[0].y} x2={points[0].x + 400} y2={points[0].y} stroke="#7c3aed" strokeWidth={sw} strokeDasharray={`${6 / scale}`} />
            )}
          </svg>
        </div>
      </div>

      <div className="min-h-6 text-sm" aria-live="polite">
        {mode === "pan" && <span className="text-slate-600">Kéo để di chuyển, cuộn để phóng to. Chỉnh nghiêng cho lưới nằm ngang trước khi hiệu chuẩn.</span>}
        {mode === "calibrate" && `Bấm hai điểm trên lưới cách nhau đúng ${calibBoxes} ô lớn (${calibBoxes * 5} mm). Lặp lại vài lần ở các vùng khác nhau để lấy trung bình.`}
        {mode === "interval" && (points.length === 0 ? `Bấm điểm đầu của khoảng ${kind} ở chuyển đạo ${lead}.` : "Bấm điểm cuối.")}
        {mode === "st" && (points.length === 0 ? `Bấm một điểm trên đường đẳng điện (đoạn PR hoặc TP) ở chuyển đạo ${lead}.` : "Bấm điểm J (cuối QRS, đầu đoạn ST).")}
        {(mode === "interval" || mode === "st") && <span className="ml-2 text-xs text-slate-500">Nên đo {AVG_BEATS} nhịp liên tiếp; bảng bên dưới lấy trung bình {AVG_BEATS} lần đo gần nhất.</span>}
      </div>

      {saved.length > 0 && (
        <section className="space-y-3 rounded-lg border bg-white p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">Các phép đo</h3>
            <span className="text-xs text-amber-700">Ước lượng trên ảnh – đối chiếu bản in.</span>
            <span className="ml-auto flex flex-wrap gap-2">
              <button type="button" className={btn(false)} onClick={undo} title="Phím Z">Hoàn tác</button>
              <button type="button" className={btn(false)} onClick={() => setSaved([])}>Xóa hết</button>
              <button type="button" className={btn(false)} onClick={exportCsv}>Xuất CSV</button>
              <button type="button" className={btn(false)} onClick={copyCsv}>{copied ? "Đã sao chép" : "Sao chép CSV"}</button>
              <button type="button" className={btn(false)} onClick={exportImage}>Xuất ảnh</button>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border p-1">Chuyển đạo</th><th className="border p-1">Loại</th><th className="border p-1">Số lần</th>
                  <th className="border p-1">TB {AVG_BEATS} nhịp gần nhất</th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((r) => (
                  <tr key={r.lead + r.kind}>
                    <td className="border p-1">{r.lead}</td>
                    <td className="border p-1">{r.kind}</td>
                    <td className="border p-1">{r.n}{r.n < AVG_BEATS && <span className="text-amber-700"> (cần {AVG_BEATS})</span>}</td>
                    <td className="border p-1">
                      {r.kind === "ST"
                        ? <>{r.mm >= 0 ? "+" : ""}{r.mm.toFixed(1)} mm{r.mv != null && ` (${r.mv >= 0 ? "+" : ""}${r.mv.toFixed(2)} mV)`} · {r.mm >= 0 ? "chênh lên" : "chênh xuống"}</>
                        : <>{r.ms != null ? `${Math.round(r.ms)} ms` : "chưa có tốc độ giấy"} ({r.mm.toFixed(1)} mm)</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {summary.derived.length > 0 && (
            <ul className="space-y-1">
              {summary.derived.map((d) => (
                <li key={d.lead}>
                  <strong>{d.lead}:</strong> tần số ≈ {Math.round(d.hr)} l/ph
                  {d.bazett != null && <> · QTc Bazett ≈ {Math.round(d.bazett)} ms · Fridericia ≈ {Math.round(d.fridericia!)} ms</>}
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary className="cursor-pointer text-xs text-slate-600">Chi tiết từng lần đo ({saved.length})</summary>
            <ol className="mt-1 ml-5 list-decimal text-xs">
              {view.map((s) => (
                <li key={s.id}>
                  {s.lead} · {s.kind}:{" "}
                  {s.kind === "ST" ? `${s.mm >= 0 ? "+" : ""}${s.mm.toFixed(1)} mm${s.mv != null ? ` (${s.mv.toFixed(2)} mV)` : ""}` : `${s.mm.toFixed(1)} mm${s.ms != null ? ` ≈ ${Math.round(s.ms)} ms` : ""}`}
                </li>
              ))}
            </ol>
          </details>
          {snapshot && (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
              <img src={snapshot} alt="Ảnh chụp kết quả đo" className="max-h-64 rounded border" />
              <figcaption className="text-xs text-slate-500">Nếu trình duyệt chặn tải xuống, nhấn giữ hoặc chuột phải vào ảnh để lưu.</figcaption>
            </figure>
          )}
        </section>
      )}
      <p className="text-xs text-slate-500">
        Phím tắt: K kéo · C hiệu chuẩn · M đo khoảng · S đo ST · + / − phóng to/thu nhỏ · 0 vừa khung · [ ] xoay ±0,5° · Z hoàn tác · Esc bỏ điểm đang chọn.
      </p>
    </div>
  );
}

function SavedShape({ s, sw, scale }: { s: Saved; sw: number; scale: number }) {
  const fs = 12 / scale;
  if (s.kind === "ST") {
    const color = "#7c3aed";
    return (
      <g>
        <line x1={s.a.x} y1={s.a.y} x2={s.b.x + 30 / scale} y2={s.a.y} stroke={color} strokeWidth={sw} strokeDasharray={`${5 / scale}`} />
        <line x1={s.b.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} stroke={color} strokeWidth={sw} />
        <circle cx={s.b.x} cy={s.b.y} r={3 / scale} fill={color} />
        <text x={s.b.x + 4 / scale} y={Math.min(s.a.y, s.b.y) - 4 / scale} fontSize={fs} fill={color}>
          {s.lead} ST {s.mm >= 0 ? "+" : ""}{s.mm.toFixed(1)} mm
        </text>
      </g>
    );
  }
  const color = "#dc2626";
  const y = s.a.y;
  const t = 6 / scale;
  return (
    <g>
      <line x1={s.a.x} y1={y} x2={s.b.x} y2={y} stroke={color} strokeWidth={sw} />
      <line x1={s.a.x} y1={y - t} x2={s.a.x} y2={y + t} stroke={color} strokeWidth={sw} />
      <line x1={s.b.x} y1={y - t} x2={s.b.x} y2={y + t} stroke={color} strokeWidth={sw} />
      <text x={Math.min(s.a.x, s.b.x)} y={y - t - 2 / scale} fontSize={fs} fill={color}>
        {s.lead} {s.kind} {s.ms != null ? `${Math.round(s.ms)} ms` : `${s.mm.toFixed(1)} mm`}
      </text>
    </g>
  );
}

function drawSaved(ctx: CanvasRenderingContext2D, s: Saved, lw: number) {
  ctx.beginPath();
  if (s.kind === "ST") {
    ctx.strokeStyle = ctx.fillStyle = "#7c3aed";
    ctx.setLineDash([lw * 3, lw * 2]);
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x + lw * 15, s.a.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(s.b.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
    ctx.stroke();
    ctx.fillText(`${s.lead} ST ${s.mm >= 0 ? "+" : ""}${s.mm.toFixed(1)} mm${s.mv != null ? ` (${s.mv.toFixed(2)} mV)` : ""}`, s.b.x + lw * 2, Math.min(s.a.y, s.b.y) - lw * 2);
    return;
  }
  ctx.strokeStyle = ctx.fillStyle = "#dc2626";
  const t = lw * 3;
  ctx.moveTo(s.a.x, s.a.y);
  ctx.lineTo(s.b.x, s.a.y);
  ctx.moveTo(s.a.x, s.a.y - t);
  ctx.lineTo(s.a.x, s.a.y + t);
  ctx.moveTo(s.b.x, s.a.y - t);
  ctx.lineTo(s.b.x, s.a.y + t);
  ctx.stroke();
  ctx.fillText(`${s.lead} ${s.kind} ${s.ms != null ? `${Math.round(s.ms)} ms` : `${s.mm.toFixed(1)} mm`}`, Math.min(s.a.x, s.b.x), s.a.y - t - lw);
}
