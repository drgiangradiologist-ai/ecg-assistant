import type { StepId } from "./types";

/** Learner progress, kept only in this browser (localStorage). */
export interface QuizProgress {
  version: 1;
  byStep: Partial<Record<StepId, { correct: number; total: number }>>;
  bySlug: Record<string, { correct: number; wrong: number; box: number; due: number }>;
  answered: number;
}

const KEY = "ecg-quiz-progress-v1";
const DAY = 24 * 60 * 60 * 1000;
/** Leitner boxes 1–5: days until the item is due again after a correct answer. */
export const BOX_INTERVAL_DAYS = [0, 1, 2, 4, 8, 16];
/** A wrong answer goes back to box 1 and is due again after 10 minutes. */
const RETRY_MS = 10 * 60 * 1000;

export const emptyProgress = (): QuizProgress => ({ version: 1, byStep: {}, bySlug: {}, answered: 0 });

export function loadProgress(): QuizProgress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw);
    if (p?.version !== 1 || typeof p.bySlug !== "object" || typeof p.byStep !== "object") return emptyProgress();
    return { ...emptyProgress(), ...p };
  } catch {
    return emptyProgress(); // storage unavailable or corrupted
  }
}

export function saveProgress(p: QuizProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable: progress lives in memory for this session */
  }
}

export function record(p: QuizProgress, slug: string, step: StepId, correct: boolean, now = Date.now()): QuizProgress {
  const s = p.byStep[step] ?? { correct: 0, total: 0 };
  const item = p.bySlug[slug] ?? { correct: 0, wrong: 0, box: 0, due: now };
  const box = correct ? Math.min(5, item.box + 1) : 1;
  return {
    ...p,
    answered: p.answered + 1,
    byStep: { ...p.byStep, [step]: { correct: s.correct + (correct ? 1 : 0), total: s.total + 1 } },
    bySlug: {
      ...p.bySlug,
      [slug]: {
        correct: item.correct + (correct ? 1 : 0),
        wrong: item.wrong + (correct ? 0 : 1),
        box,
        due: correct ? now + BOX_INTERVAL_DAYS[box] * DAY : now + RETRY_MS,
      },
    },
  };
}

export const dueSlugs = (p: QuizProgress, now = Date.now()) =>
  Object.entries(p.bySlug)
    .filter(([, v]) => v.due <= now)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([slug]) => slug);

export const mistakeSlugs = (p: QuizProgress) =>
  Object.entries(p.bySlug)
    .filter(([, v]) => v.wrong > 0)
    .sort((a, b) => b[1].wrong - a[1].wrong || a[1].correct - b[1].correct)
    .map(([slug]) => slug);
