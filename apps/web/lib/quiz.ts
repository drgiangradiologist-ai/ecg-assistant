import { LIBRARY, getItem } from "./library";
import type { Category, LibraryItem, StepId } from "./types";

export type QuestionKind = "diagnosis" | "measure" | "features" | "pair";

export interface Option {
  id: string;
  label: string;
}

interface Base {
  id: string;
  kind: QuestionKind;
  slug: string; // the library item the question is about
  step: StepId; // reading step the question trains (for per-step stats)
  prompt: string;
  stem: string[];
  explanation: string;
  related: string[]; // slugs to link to after answering
}

export interface ChoiceQuestion extends Base {
  kind: "diagnosis" | "pair" | "features";
  options: Option[];
  correct: string[]; // option ids; features questions can have several
  multi: boolean;
}

export interface MeasureQuestion extends Base {
  kind: "measure";
  unit: string;
  answer: number;
  tolerance: number;
}

export type Question = ChoiceQuestion | MeasureQuestion;

/** Contrast pairs shown together (look-alikes learners often confuse). */
export const PAIRS: [string, string][] = [
  ["viem-mang-ngoai-tim", "stemi-thanh-duoi"],
  ["tang-kali-mau", "t-toi-cap"],
  ["tai-cuc-som", "stemi-thanh-truoc"],
  ["de-winter", "t-toi-cap"],
  ["wellens", "t-dao-v1-v3-nguoi-tre"],
  ["phinh-that", "stemi-thanh-truoc"],
  ["takotsubo", "stemi-thanh-truoc"],
  ["stemi-thanh-sau", "day-that-phai"],
  ["hoi-chung-brugada", "block-nhanh-phai"],
  ["block-nhanh-trai", "nhip-may-tao-nhip"],
  ["block-av-mobitz-1", "block-av-mobitz-2"],
  ["rung-nhi", "nhip-nhanh-nhi-da-o"],
  ["nhip-nhanh-that", "rung-nhi-tren-wpw"],
  ["avnrt", "cuong-nhi"],
  ["tang-canxi-mau", "ha-canxi-mau"],
  ["ha-kali-mau", "qt-dai-do-thuoc"],
].filter(([a, b]) => getItem(a) && getItem(b)) as [string, string][];

const FEATURE_STEP: Record<Category, StepId> = {
  normal: "territory",
  arrhythmia: "rhythm",
  conduction_block: "qrs",
  chamber_enlargement: "qrs",
  ischemia_infarction: "st_t",
  electrolyte_drug: "st_t",
};

type Rand = () => number;

export function shuffle<T>(arr: T[], rand: Rand = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = <T,>(arr: T[], rand: Rand) => arr[Math.floor(rand() * arr.length)];

/** A text description of the tracing, used instead of an image while the library only has illustrative placeholders. */
export function vignette(item: LibraryItem): string[] {
  const p = item.parameters;
  const lines: string[] = [];
  const num = (label: string, r: typeof p.rate_bpm, unit: string) => {
    if (r?.typical != null) lines.push(`${label}: khoảng ${r.typical} ${unit}`);
  };
  if (p.rhythm) lines.push(`Nhịp: ${p.rhythm}`);
  num("Tần số", p.rate_bpm, "l/ph");
  num("PR", p.pr_ms, "ms");
  num("QRS", p.qrs_ms, "ms");
  num("QTc", p.qtc_ms, "ms");
  num("Trục", p.axis_deg, "°");
  for (const f of item.key_features) {
    lines.push(f.leads.length ? `${f.feature} (${f.leads.map((l) => (l === "rhythm_strip" ? "dải nhịp" : l)).join(", ")})` : f.feature);
  }
  return lines;
}

function diagnosisOptions(item: LibraryItem, rand: Rand): Option[] {
  const pool: string[] = [];
  for (const d of item.differentials) if (d.related_slug && !pool.includes(d.related_slug)) pool.push(d.related_slug);
  const sameCat = shuffle(LIBRARY.filter((i) => i.category === item.category && i.slug !== item.slug), rand).map((i) => i.slug);
  const others = shuffle(LIBRARY.filter((i) => i.slug !== item.slug), rand).map((i) => i.slug);
  const distractors: string[] = [];
  for (const s of [...shuffle(pool, rand), ...sameCat, ...others]) {
    if (s !== item.slug && !distractors.includes(s)) distractors.push(s);
    if (distractors.length === 3) break;
  }
  return shuffle([item.slug, ...distractors], rand).map((s) => ({ id: s, label: getItem(s)!.title_vi }));
}

function diagnosisQuestion(item: LibraryItem, rand: Rand): ChoiceQuestion {
  const options = diagnosisOptions(item, rand);
  return {
    id: `dx-${item.slug}`,
    kind: "diagnosis",
    slug: item.slug,
    step: "territory",
    prompt: "Đọc mô tả ECG và chọn chẩn đoán phù hợp nhất.",
    stem: vignette(item),
    options,
    correct: [item.slug],
    multi: false,
    explanation: `${item.title_vi}: ${item.summary}`,
    related: options.map((o) => o.id),
  };
}

function pairQuestion([a, b]: [string, string], rand: Rand): ChoiceQuestion {
  const [target, other] = rand() < 0.5 ? [a, b] : [b, a];
  const t = getItem(target)!;
  const o = getItem(other)!;
  const how = t.differentials.find((d) => d.related_slug === other)?.how_to_distinguish
    ?? o.differentials.find((d) => d.related_slug === target)?.how_to_distinguish;
  return {
    id: `pair-${a}-${b}`,
    kind: "pair",
    slug: target,
    step: FEATURE_STEP[t.category],
    prompt: `Cặp đối chiếu: ${getItem(a)!.title_vi} hay ${getItem(b)!.title_vi}?`,
    stem: vignette(t),
    options: shuffle([target, other], rand).map((s) => ({ id: s, label: getItem(s)!.title_vi })),
    correct: [target],
    multi: false,
    explanation: `Đáp án: ${t.title_vi}.${how ? ` Cách phân biệt: ${how}` : ""}`,
    related: [a, b],
  };
}

function featuresQuestion(item: LibraryItem, rand: Rand): ChoiceQuestion {
  const own = item.key_features.map((f, i) => ({ id: `${item.slug}#${i}`, label: f.feature, mandatory: f.is_mandatory }));
  const foreign = shuffle(
    LIBRARY.filter((i) => i.category !== item.category).flatMap((i) =>
      i.key_features.filter((f) => f.is_mandatory).map((f, k) => ({ id: `${i.slug}#m${k}`, label: f.feature, mandatory: false })),
    ),
    rand,
  ).slice(0, Math.max(2, 6 - own.length));
  const options = shuffle([...own, ...foreign], rand);
  return {
    id: `kf-${item.slug}`,
    kind: "features",
    slug: item.slug,
    step: FEATURE_STEP[item.category],
    prompt: `Chọn TẤT CẢ dấu hiệu mấu chốt bắt buộc để gọi tên “${item.title_vi}”.`,
    stem: [],
    options: options.map(({ id, label }) => ({ id, label })),
    correct: own.filter((o) => o.mandatory).map((o) => o.id),
    multi: true,
    explanation: `Dấu hiệu bắt buộc: ${item.key_features.filter((f) => f.is_mandatory).map((f) => f.feature).join("; ")}.${
      item.key_features.some((f) => !f.is_mandatory)
        ? ` Dấu hiệu hỗ trợ (không bắt buộc): ${item.key_features.filter((f) => !f.is_mandatory).map((f) => f.feature).join("; ")}.`
        : ""
    }`,
    related: [item.slug],
  };
}

const round = (x: number, step: number) => Math.round(x / step) * step;

function measureQuestions(item: LibraryItem): MeasureQuestion[] {
  const p = item.parameters;
  const out: MeasureQuestion[] = [];
  const base = { slug: item.slug, related: [item.slug], stem: [`Mẫu: ${item.title_vi}`, "Giấy chạy 25 mm/s: 1 ô nhỏ = 40 ms, 1 ô lớn = 200 ms."] };
  const rate = p.rate_bpm?.typical;
  if (rate && rate >= 30 && rate <= 250) {
    const boxes = Math.max(6, Math.round(1500 / rate));
    const ans = Math.round(1500 / boxes);
    out.push({
      ...base, id: `rate-${item.slug}`, kind: "measure", step: "rate",
      prompt: `Nhịp đều, khoảng RR = ${boxes} ô nhỏ. Tần số thất bao nhiêu l/ph?`,
      unit: "l/ph", answer: ans, tolerance: Math.max(3, Math.round(ans * 0.05)),
      explanation: `1500 / ${boxes} ≈ ${ans} l/ph (chấp nhận ± ${Math.max(3, Math.round(ans * 0.05))}).`,
    });
  }
  const pr = p.pr_ms?.typical;
  if (pr) {
    const boxes = round(pr / 40, 0.5);
    out.push({
      ...base, id: `pr-${item.slug}`, kind: "measure", step: "p_wave_pr",
      prompt: `Khoảng PR dài ${boxes.toLocaleString("vi")} ô nhỏ. PR bằng bao nhiêu ms?`,
      unit: "ms", answer: boxes * 40, tolerance: 10,
      explanation: `${boxes.toLocaleString("vi")} × 40 ms = ${boxes * 40} ms (chấp nhận ± 10 ms). PR bình thường 120–200 ms.`,
    });
  }
  const qrs = p.qrs_ms?.typical;
  if (qrs) {
    const boxes = round(qrs / 40, 0.5);
    out.push({
      ...base, id: `qrs-${item.slug}`, kind: "measure", step: "qrs",
      prompt: `Phức bộ QRS rộng ${boxes.toLocaleString("vi")} ô nhỏ. QRS bằng bao nhiêu ms?`,
      unit: "ms", answer: boxes * 40, tolerance: 10,
      explanation: `${boxes.toLocaleString("vi")} × 40 ms = ${boxes * 40} ms (chấp nhận ± 10 ms). < 110 ms hẹp; 110 đến < 120 ms không hoàn toàn; ≥ 120 ms rộng.`,
    });
  }
  const qtc = p.qtc_ms?.typical;
  if (qtc) {
    const rr = rate ? round(60000 / rate, 20) : 800;
    const qt = round(qtc * Math.sqrt(rr / 1000), 10);
    const ans = Math.round(qt / Math.sqrt(rr / 1000));
    out.push({
      ...base, id: `qtc-${item.slug}`, kind: "measure", step: "qtc",
      prompt: `QT = ${qt} ms, RR = ${rr} ms. Tính QTc theo Bazett (ms).`,
      unit: "ms", answer: ans, tolerance: 15,
      explanation: `QTc = QT / √RR(giây) = ${qt} / √${(rr / 1000).toLocaleString("vi")} ≈ ${ans} ms (chấp nhận ± 15 ms). Ngưỡng dài: ≥ 450 ms (nam), ≥ 460 ms (nữ).`,
    });
  }
  return out;
}

export type QuizMode = "mixed" | "due" | "pairs" | "mistakes";

/** Builds a session. `prioritySlugs` (due items or frequent mistakes) are asked first. */
export function buildSession(mode: QuizMode, prioritySlugs: string[] = [], size = 10, rand: Rand = Math.random): Question[] {
  if (mode === "pairs") return shuffle(PAIRS, rand).slice(0, size).map((p) => pairQuestion(p, rand));
  const slugs = mode === "mixed" ? shuffle(LIBRARY.map((i) => i.slug), rand) : prioritySlugs.filter((s) => getItem(s));
  const out: Question[] = [];
  for (const slug of slugs) {
    const item = getItem(slug)!;
    const kinds = ["diagnosis", "features", "measure"] as const;
    const kind = pick([...kinds], rand);
    let q: Question | undefined;
    if (kind === "measure") q = pick(measureQuestions(item), rand);
    if (kind === "features") q = featuresQuestion(item, rand);
    out.push(q ?? diagnosisQuestion(item, rand));
    if (out.length >= size) break;
  }
  return out;
}

export function isCorrect(q: Question, answer: string[] | number | null): boolean {
  if (q.kind === "measure") return typeof answer === "number" && Math.abs(answer - q.answer) <= q.tolerance;
  if (!Array.isArray(answer)) return false;
  const a = [...answer].sort();
  const c = [...q.correct].sort();
  return a.length === c.length && a.every((v, i) => v === c[i]);
}

export const KIND_LABEL: Record<QuestionKind, string> = {
  diagnosis: "Chọn chẩn đoán",
  measure: "Điền giá trị đo",
  features: "Dấu hiệu mấu chốt (nhiều đáp án)",
  pair: "Cặp đối chiếu",
};
