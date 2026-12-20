"use client";

import { useEffect, useMemo, useState } from "react";
import { READING_STEPS } from "@/lib/reading-steps";
import type { StepId } from "@/lib/types";

interface StepState {
  checked: boolean[];
  answer: string;
  revealed: boolean;
}

type State = Record<StepId, StepState>;

interface Props {
  /** Optional reference answers (e.g. from a library item or an AI result) unlocked per step. */
  reference?: Partial<Record<StepId, string>>;
  /** localStorage key; pass a case/library id to keep separate sessions. */
  storageKey?: string;
}

const MIN_ANSWER_CHARS = 8;

function emptyState(): State {
  return Object.fromEntries(
    READING_STEPS.map((s) => [s.id, { checked: s.checklist.map(() => false), answer: "", revealed: false }]),
  ) as State;
}

export default function ReadingChecklist({ reference, storageKey = "ecg-checklist" }: Props) {
  const [state, setState] = useState<State>(emptyState);
  const [selfReadFirst, setSelfReadFirst] = useState(true);
  const [active, setActive] = useState<StepId>("rhythm");

  // Restore after mount (avoids SSR/client mismatch).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setState({ ...emptyState(), ...JSON.parse(raw) });
    } catch {
      /* storage unavailable (sandboxed frame) or corrupted state */
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* storage unavailable: progress is kept in memory only */
    }
  }, [state, storageKey]);

  const progress = useMemo(() => {
    const total = READING_STEPS.reduce((n, s) => n + s.checklist.length, 0);
    const done = READING_STEPS.reduce((n, s) => n + state[s.id].checked.filter(Boolean).length, 0);
    return Math.round((done / total) * 100);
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
              const complete = st.checked.every(Boolean) && (!selfReadFirst || st.answer.trim().length >= MIN_ANSWER_CHARS);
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
                    {s.title}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {READING_STEPS.filter((s) => s.id === active).map((s) => {
          const st = state[s.id];
          const canReveal = !selfReadFirst || st.answer.trim().length >= MIN_ANSWER_CHARS;
          const idx = READING_STEPS.findIndex((x) => x.id === s.id);
          return (
            <div key={s.id} className="space-y-4 p-4">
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
                </div>
              )}

              <div className="rounded-lg bg-slate-50 p-3">
                {st.revealed && canReveal ? (
                  <div className="space-y-2 text-sm">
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
                    {reference?.[s.id] && (
                      <p className="rounded border border-sky-200 bg-sky-50 p-2">
                        <span className="font-medium">Đáp án tham khảo: </span>
                        {reference[s.id]}
                      </p>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canReveal}
                    onClick={() => update(s.id, { revealed: true })}
                    className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                    title={canReveal ? undefined : "Hãy ghi nhận định của bạn trước"}
                  >
                    {canReveal ? "Mở gợi ý" : `Ghi nhận định (≥ ${MIN_ANSWER_CHARS} ký tự) để mở gợi ý`}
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
