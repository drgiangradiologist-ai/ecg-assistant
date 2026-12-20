import type { AnalysisResult, ClinicalContext, ImageUploadResponse } from "./types";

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

export async function uploadImage(file: Blob, identifiersRemoved: boolean): Promise<ImageUploadResponse> {
  const form = new FormData();
  form.append("file", file, "ecg.png");
  form.append("identifiers_removed", String(identifiersRemoved));
  return handle(await fetch(`${API_URL}/api/v1/images`, { method: "POST", body: form }));
}

export async function createAnalysis(imageId: string, context: ClinicalContext): Promise<AnalysisResult> {
  return handle(
    await fetch(`${API_URL}/api/v1/analyses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_id: imageId, context }),
    }),
  );
}

export const imageUrl = (imageId: string) => `${API_URL}/api/v1/images/${imageId}`;
