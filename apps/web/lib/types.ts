// Mirrors services/api/app/models/*.py (source of truth) and
// packages/schemas/*.schema.json. Keep in sync when the schema version changes.

export type Lead =
  | "I" | "II" | "III" | "aVR" | "aVL" | "aVF"
  | "V1" | "V2" | "V3" | "V4" | "V5" | "V6" | "rhythm_strip";

export type Confidence = "low" | "moderate" | "high";

export type StepId =
  | "rhythm" | "rate" | "axis" | "p_wave_pr" | "qrs" | "st_t" | "qtc" | "territory";

/** Đáp án tham khảo theo id bước của checklist 8 bước. */
export type ReferenceAnswers = Partial<Record<StepId, string>>;

export type MeasurementMethod = "measured_from_grid" | "estimated_visually" | "not_measurable";

export interface Measurement {
  name: string;
  value: number | null;
  unit: "ms" | "bpm" | "deg" | "mm" | "mV";
  method: MeasurementMethod;
  leads: Lead[];
}

export interface StepFinding {
  step: StepId;
  observation: string;
  measurements: Measurement[];
  interpretation: string;
  confidence: Confidence;
  uncertainty_reason: string | null;
}

export interface ImageAssessment {
  is_ecg: boolean;
  layout: "3x4" | "3x4+1" | "6x2" | "12x1" | "single_lead" | "other" | "unknown";
  leads_visible: Lead[];
  leads_missing_or_unreadable: Lead[];
  grid_visible: boolean;
  calibration_pulse_visible: boolean;
  paper_speed_mm_s: number | null;
  paper_speed_source: "printed_on_image" | "user_provided" | "unknown";
  gain_mm_mv: number | null;
  gain_source: "printed_on_image" | "calibration_pulse" | "user_provided" | "unknown";
  artifacts: string[];
  readable_enough: boolean;
}

export interface VLMAnalysis {
  image_assessment: ImageAssessment;
  analysis_performed: boolean;
  not_performed_reason: string | null;
  steps: StepFinding[];
  key_findings: { finding: string; leads: Lead[]; evidence: string }[];
  primary_impression: { label: string; confidence: Confidence; rationale: string } | null;
  differentials: { diagnosis: string; supporting: string[]; against: string[]; confidence: Confidence }[];
  must_verify_on_paper: { item: string; reason: string }[];
  red_flags: { flag: string; urgency: "routine" | "urgent" | "emergent"; advice: string }[];
  limitations: string[];
}

export interface QualityIssue {
  code: string;
  severity: "info" | "warning" | "block";
  message: string;
}

export interface QualityReport {
  status: "pass" | "warn" | "block";
  issues: QualityIssue[];
  metrics: {
    width: number;
    height: number;
    blur_score: number;
    brightness_mean: number;
    contrast_std: number;
    grid_score: number;
    red_grid_ratio: number;
  };
  requires_user_confirmation: string[];
}

export type Sex = "male" | "female" | "other" | "unknown";

export interface ClinicalContext {
  age_years: number | null;
  sex: Sex;
  chief_complaint: string | null;
  medications: string | null;
  paper_speed_mm_s: 25 | 50 | null;
  gain_mm_mv: 5 | 10 | 20 | null;
}

export interface PostCheck {
  code: string;
  severity: "info" | "warning" | "critical";
  message: string;
}

export type AnalysisStatus = "completed" | "blocked_by_quality_gate" | "not_performed" | "error";

export interface AnalysisResult {
  schema_version: string;
  case_id: string;
  image_id: string;
  created_at: string;
  status: AnalysisStatus;
  disclaimer: string;
  context: ClinicalContext;
  quality_gate: QualityReport;
  vlm: VLMAnalysis | null;
  post_checks: PostCheck[];
  digitization: { status: string; model: string | null; predictions: unknown[] };
  model_info: { provider: string; model: string; prompt_version: string; mode: "live" | "mock" } | null;
}

export interface ImageUploadResponse {
  image_id: string;
  width: number;
  height: number;
  sha256: string;
  original_format: string;
  metadata_removed: string[];
  quality: QualityReport;
}

// ---- Library -------------------------------------------------------------

export type Category =
  | "normal" | "arrhythmia" | "ischemia_infarction"
  | "conduction_block" | "chamber_enlargement" | "electrolyte_drug";

export interface Range { min?: number | null; max?: number | null; typical?: number | null }

export interface LibraryItem {
  schema_version: "1.0.0";
  id: string;
  slug: string;
  title_vi: string;
  title_en: string;
  category: Category;
  subcategory: string | null;
  difficulty: "basic" | "intermediate" | "advanced";
  summary: string;
  images: {
    src: string; alt: string; width: number; height: number;
    paper_speed_mm_s: 25 | 50; gain_mm_mv: 5 | 10 | 20;
    layout: "3x4" | "3x4+1" | "6x2" | "12x1" | "single_lead";
  }[];
  parameters: {
    rate_bpm?: Range | null; pr_ms?: Range | null; qrs_ms?: Range | null;
    qtc_ms?: Range | null; axis_deg?: Range | null; rhythm?: string | null;
  };
  key_features: { feature: string; leads: Lead[]; is_mandatory: boolean }[];
  differentials: { diagnosis: string; how_to_distinguish: string; related_slug: string | null }[];
  teaching_points: string[];
  pitfalls: string[];
  clinical_relevance: string | null;
  tags: string[];
  /** Đáp án tham khảo cho checklist 8 bước, hiện sau khi người học mở gợi ý từng bước. */
  reference_answers?: ReferenceAnswers | null;
  /** Tài liệu tham khảo lâm sàng (hướng dẫn, bài báo) cho nội dung của mẫu. */
  references?: string[];
  sources: {
    name: string; url: string | null; license: string; attribution: string;
    retrieved_at: string | null; modifications: string | null;
  }[];
  review: { status: "draft" | "in_review" | "approved" | "retired"; reviewed_by: string[]; reviewed_at: string | null; notes: string | null };
}
