import type { AnalysisResult, ClinicalContext, ImageUploadResponse } from "./types";
import { DEMO } from "./demo";
import example from "@/data/analysis-result.example.json";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Lỗi ${res.status}`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

// ---- Demo mode: keep images in memory as blob URLs ------------------------
const demoImages = new Map<string, string>();

async function demoUpload(file: Blob): Promise<ImageUploadResponse> {
  const url = URL.createObjectURL(file);
  const bmp = await createImageBitmap(file);
  const id = `img_demo${demoImages.size + 1}`;
  demoImages.set(id, url);
  const portrait = bmp.height > bmp.width * 1.2;
  return {
    image_id: id,
    width: bmp.width,
    height: bmp.height,
    sha256: "demo",
    original_format: "PNG",
    metadata_removed: [],
    quality: {
      status: "warn",
      issues: [
        { code: "DEMO_MODE", severity: "warning", message: "Bản dùng thử: chưa chạy kiểm tra chất lượng ảnh trên máy chủ." },
        ...(portrait
          ? [{ code: "PORTRAIT_ORIENTATION", severity: "info" as const, message: "Ảnh dọc: ECG 12 chuyển đạo thường nằm ngang." }]
          : []),
      ],
      metrics: { width: bmp.width, height: bmp.height, blur_score: 0, brightness_mean: 0, contrast_std: 0, grid_score: 0, red_grid_ratio: 0 },
      requires_user_confirmation: ["paper_speed_mm_s", "gain_mm_mv", "patient_identifiers_removed"],
    },
  };
}

function demoAnalysis(imageId: string, context: ClinicalContext): AnalysisResult {
  const base = example as AnalysisResult;
  const checks = base.post_checks.filter((c) => !(context.paper_speed_mm_s && c.code === "PAPER_SPEED_UNKNOWN"));
  return { ...base, image_id: imageId, context, created_at: new Date().toISOString(), case_id: `case_demo_${Date.now()}`, post_checks: checks };
}

// ---- Public API -------------------------------------------------------------

export async function uploadImage(file: Blob, identifiersRemoved: boolean): Promise<ImageUploadResponse> {
  if (DEMO) return demoUpload(file);
  const form = new FormData();
  form.append("file", file, "ecg.png");
  form.append("identifiers_removed", String(identifiersRemoved));
  return handle(await fetch(`${API_URL}/api/v1/images`, { method: "POST", body: form }));
}

export async function createAnalysis(imageId: string, context: ClinicalContext): Promise<AnalysisResult> {
  if (DEMO) {
    await new Promise((r) => setTimeout(r, 800));
    return demoAnalysis(imageId, context);
  }
  return handle(
    await fetch(`${API_URL}/api/v1/analyses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_id: imageId, context }),
    }),
  );
}

export const imageUrl = (imageId: string) =>
  DEMO ? (demoImages.get(imageId) ?? "") : `${API_URL}/api/v1/images/${imageId}`;
