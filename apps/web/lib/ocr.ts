import { DEMO } from "./demo";

export interface TextRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  confidence: number;
  /** Lead labels and calibration text (25 mm/s, 10 mm/mV…) should stay visible: not suggested for redaction. */
  keep: boolean;
}

const LEAD_RE = /^(I|II|III|aVR|aVL|aVF|V[1-9]R?|DI{1,3})$/i;
const UNIT_RE = /^(\d+([.,]\d+)?)?(mm\/s|mm\/mv|hz|mv)$/i;

/** Keep a line only if EVERY token is a lead label or a value with a unit, so a name next to "25 mm/s" is still suggested. */
export function isLabelOnly(text: string): boolean {
  const tokens = text.replace(/(\d)\s+(mm\/s|mm\/mv|hz|mv)\b/gi, "$1$2").split(/[\s,;]+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((t) => LEAD_RE.test(t) || UNIT_RE.test(t));
}

const MIN_CONFIDENCE = 45;

/** OCR runtime is self-hosted (public/ocr, copied by scripts/copy-ocr-assets.mjs): nothing is sent over the network. */
function ocrBase(): string {
  return DEMO ? new URL("./ocr/", window.location.href).href : new URL("/ocr/", window.location.origin).href;
}

/**
 * Finds text lines in the image with Tesseract.js running locally in a Web Worker.
 * Returns suggested boxes only; the user must confirm each one before it is burned in.
 */
export async function detectTextRegions(
  image: HTMLCanvasElement,
  onProgress?: (status: string, progress: number) => void,
): Promise<TextRegion[]> {
  const { createWorker } = await import("tesseract.js");
  const base = ocrBase();
  const worker = await createWorker(["vie", "eng"], 1, {
    workerPath: `${base}worker.js`, // wrapper around worker.min.js (see scripts/copy-ocr-assets.mjs)
    corePath: `${base}core`,
    langPath: `${base}lang`,
    workerBlobURL: false,
    gzip: true,
    cacheMethod: "none", // do not persist anything in IndexedDB
    logger: (m: { status: string; progress: number }) => onProgress?.(m.status, m.progress),
  });
  try {
    const { data } = await worker.recognize(image, {}, { blocks: true });
    const pad = Math.max(4, Math.round(Math.min(image.width, image.height) * 0.004));
    const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
    return lines
      .map((l) => ({ text: l.text.trim(), confidence: l.confidence, bbox: l.bbox }))
      .filter((l) => l.confidence >= MIN_CONFIDENCE && /[\p{L}\p{N}]{2,}/u.test(l.text))
      .map((l) => ({
        x: Math.max(0, l.bbox.x0 - pad),
        y: Math.max(0, l.bbox.y0 - pad),
        w: Math.min(image.width, l.bbox.x1 + pad) - Math.max(0, l.bbox.x0 - pad),
        h: Math.min(image.height, l.bbox.y1 + pad) - Math.max(0, l.bbox.y0 - pad),
        text: l.text,
        confidence: Math.round(l.confidence),
        keep: isLabelOnly(l.text),
      }));
  } finally {
    await worker.terminate();
  }
}
