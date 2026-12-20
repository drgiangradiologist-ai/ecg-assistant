"use client";

import { useEffect, useMemo, useState } from "react";
import { MIN_ANSWER_CHARS, MIN_DISTINCT_WORDS, READING_STEPS, SOURCES, STEPS_REVIEW, isMeaningfulAnswer } from "@/lib/reading-steps";
import type { ReferenceAnswers, StepId } from "@/lib/types";

export type SelfGrade = "correct" | "partial" | "wrong";

interface StepState {
  checked: boolean[];
  answer: string;
  revealed: boolean;
  /** Người học tự đánh giá sau khi mở gợi ý. */
  selfGrade: SelfGrade | null;
}

type State = Record<StepId, StepState>;

interface Props {
  /** Đáp án tham khảo theo bước (từ mẫu thư viện). Không truyền ở trang hướng dẫn chung. */
  reference?: ReferenceAnswers;
  /** localStorage key; pass a case/library id to keep separate sessions. */
  storageKey?: string;
}

const GRADES: { id: SelfGrade; label: string; on: string }[] = [
  { id: "correct", label: "Đúng", on: "bg-emerald-600 text-white border-emerald-600" },
  { id: "partial", label: "Gần đúng", on: "bg-amber-500 text-white border-amber-500" },
  { id: "wrong", label: "Sai", on: "bg-rose-600 text-white border-rose-600" },
];

const emptyStep = (n: number): StepState => ({ checked: Array(n).fill(false), answer: "", revealed: false, selfGrade: null });

function emptyState(): State {
  return Object.fromEntries(READING_STEPS.map((s) => [s.id, emptyStep(s.checklist.length)])) as State;
}

/** Merge saved progress with the current step definitions (checklists may have grown since it was saved). */
function restore(raw: unknown): State {
  const base = emptyState();
  if (!raw || typeof raw !== "object") return base;
  const saved = raw as Partial<Record<StepId, Partial<StepState>>>;
  for (const s of READING_STEPS) {
    const st = saved[s.id];
    if (!st || typeof st !== "object") continue;
    const n = s.checklist.length;
    base[s.id] = {
      checked: Array.from({ length: n }, (_, i) => (Array.isArray(st.checked) ? !!st.checked[i] : false)),
      answer: typeof st.answer === "string" ? st.answer : "",
      revealed: !!st.revealed,
      selfGrade: st.selfGrade === "correct" || st.selfGrade === "partial" || st.selfGrade === "wrong" ? st.selfGrade : null,
    };
  }
  return base;
}

export default function ReadingChecklist({ reference, storageKey = "ecg-checklist" }: Props) {
  const [state, setState] = useState<State>(emptyState);
  const [selfReadFirst, setSelfReadFirst] = useState(true);
  const [active, setActive] = useState<StepId>("rhythm");
  const [loaded, setLoaded] = useState(false);

  // Restore after mount (avoids SSR/client mismatch).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setState(raw ? restore(JSON.parse(raw)) : emptyState());
    } catch {
      /* storage unavailable (sandboxed frame) or corrupted state */
    }
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!loaded) return; // don't overwrite saved progress with the empty initial state
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* storage unavailable: progress is kept in memory only */
    }
  }, [state, storageKey, loaded]);

  const progress = useMemo(() => {
    const total = READING_STEPS.reduce((n, s) => n + s.checklist.length, 0);
    const done = READING_STEPS.reduce((n, s) => n + state[s.id].checked.filter(Boolean).length, 0);
    return Math.round((done / total) * 100);
  }, [state]);

  const grades = useMemo(() => {
    const g = { correct: 0, partial: 0, wrong: 0 };
    for (const s of READING_STEPS) {
      const v = state[s.id].selfGrade;
      if (v) g[v]++;
    }
    return g;
  }, [state]);

  const update = (id: StepId, patch: Partial<StepState>) =>
    setState((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const toggle = (id: StepId, i: number) =>
    update(id, { checked: state[id].checked.map((v, j) => (j === i ? !v : v)) });

  return (
    <section aria-label="Checklist đọc ECG" className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center gap-4 border-b border-slate-200 p-4">
        <div className="min-w-48 flex-1">
          <div className="flex justify-between text-sm text-slate-600">
            <span>Tiến độ checklist</span>
            <span>{progress}%</span>
          </div>
          <div className="mt-1 h-2 rounded bg-slate-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-2 rounded bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          {grades.correct + grades.partial + grades.wrong > 0 && (
            <p className="mt-1 text-xs text-slate-600">
              Tự đánh giá: {grades.correct} đúng · {grades.partial} gần đúng · {grades.wrong} sai
            </p>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={selfReadFirst} onChange={(e) => setSelfReadFirst(e.target.checked)} />
          Tự đọc trước khi mở gợi ý
        </label>
        <button
          type="button"
          className="rounded-md border px-3 py-1 text-sm hover:bg-slate-50"
          onClick={() => setState(emptyState())}
        >
          Làm lại
        </button>
      </header>

      <div className="grid md:grid-cols-[220px_1fr]">
        <nav className="border-b border-slate-200 p-2 md:border-b-0 md:border-r">
          <ol className="space-y-1">
            {READING_STEPS.map((s) => {
              const st = state[s.id];
              const complete = st.checked.every(Boolean) && (!selfReadFirst || isMeaningfulAnswer(st.answer));
              const grade = GRADES.find((g) => g.id === st.selfGrade);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setActive(s.id)}
                    aria-current={active === s.id ? "step" : undefined}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${
                      active === s.id ? "bg-sky-50 font-medium text-sky-800" : "hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${
                        complete ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {complete ? "✓" : s.order}
                    </span>
                    <span className="flex-1">{s.title}</span>
                    {grade && <span className={`rounded border px-1 text-[10px] ${grade.on}`}>{grade.label}</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {READING_STEPS.filter((s) => s.id === active).map((s) => {
          const st = state[s.id];
          const answerOk = isMeaningfulAnswer(st.answer);
          const canReveal = !selfReadFirst || answerOk;
          const idx = READING_STEPS.findIndex((x) => x.id === s.id);
          const ref = reference?.[s.id];
          return (
            <div key={s.id} className="min-w-0 space-y-4 p-4">
              <div>
                <h3 className="text-lg font-semibold">
                  Bước {s.order}. {s.title}
                </h3>
                <p className="text-sm text-slate-600">{s.goal}</p>
              </div>

              <ul className="space-y-2">
                {s.checklist.map((item, i) => (
                  <li key={item}>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-0.5" checked={st.checked[i]} onChange={() => toggle(s.id, i)} />
                      <span className={st.checked[i] ? "text-slate-500 line-through" : ""}>{item}</span>
                    </label>
                  </li>
                ))}
              </ul>

              {selfReadFirst && (
                <div>
                  <label htmlFor={`ans-${s.id}`} className="block text-sm font-medium">
                    {s.prompt}
                  </label>
                  <textarea
                    id={`ans-${s.id}`}
                    rows={3}
                    value={st.answer}
                    onChange={(e) => update(s.id, { answer: e.target.value })}
                    placeholder="Ghi nhận định của bạn trước…"
                    className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm focus:border-sky-500 focus:outline-none"
                  />
                  {st.answer.trim().length > 0 && !answerOk && (
                    <p className="mt-1 text-xs text-amber-800">
                      Hãy viết nhận định thật (≥ {MIN_ANSWER_CHARS} ký tự, ≥ {MIN_DISTINCT_WORDS} từ khác nhau).
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-lg bg-slate-50 p-3">
                {st.revealed && canReveal ? (
                  <div className="space-y-3 text-sm">
                    <p>
                      <span className="font-medium">Giá trị bình thường: </span>
                      {s.normal}
                    </p>
                    <div>
                      <span className="font-medium">Bẫy thường gặp:</span>
                      <ul className="ml-5 list-disc">
                        {s.pitfalls.map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </div>
                    {s.criteria.length > 0 && (
                      <details className="rounded border border-slate-200 bg-white p-2">
                        <summary className="cursor-pointer font-medium">
                          Tiêu chuẩn & ngưỡng (kèm nguồn)
                          {STEPS_REVIEW.status !== "approved" && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-normal text-amber-800">Chưa được duyệt chuyên môn</span>
                          )}
                        </summary>
                        <ul className="mt-2 space-y-2">
                          {s.criteria.map((c) => (
                            <li key={c.text}>
                              {c.text}
                              {c.needs_review && (
                                <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-800">cần người duyệt xác nhận</span>
                              )}
                              <span className="block text-xs text-slate-500">
                                Nguồn: {c.sources.map((id) => SOURCES[id]).join(" · ")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {ref && (
                      <p className="rounded border border-sky-200 bg-sky-50 p-2">
                        <span className="font-medium">Đáp án tham khảo: </span>
                        {ref}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tự đánh giá câu trả lời">
                      <span className="font-medium">Tự đánh giá:</span>
                      {GRADES.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          aria-pressed={st.selfGrade === g.id}
                          onClick={() => update(s.id, { selfGrade: st.selfGrade === g.id ? null : g.id })}
                          className={`rounded-md border px-3 py-1 text-sm ${st.selfGrade === g.id ? g.on : "bg-white hover:bg-slate-100"}`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canReveal}
                    onClick={() => update(s.id, { revealed: true })}
                    className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                    title={canReveal ? undefined : "Hãy ghi nhận định của bạn trước"}
                  >
                    {canReveal ? "Mở gợi ý" : `Ghi nhận định (≥ ${MIN_ANSWER_CHARS} ký tự, ≥ ${MIN_DISTINCT_WORDS} từ) để mở gợi ý`}
                  </button>
                )}
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => setActive(READING_STEPS[idx - 1].id)}
                  className="rounded-md border px-3 py-1 text-sm disabled:opacity-40"
                >
                  ← Bước trước
                </button>
                <button
                  type="button"
                  disabled={idx === READING_STEPS.length - 1}
                  onClick={() => setActive(READING_STEPS[idx + 1].id)}
                  className="rounded-md border px-3 py-1 text-sm disabled:opacity-40"
                >
                  Bước tiếp →
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
