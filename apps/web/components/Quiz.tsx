"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getItem } from "@/lib/library";
import { KIND_LABEL, PAIRS, buildSession, isCorrect, type Question, type QuizMode } from "@/lib/quiz";
import { dueSlugs, emptyProgress, loadProgress, mistakeSlugs, record, saveProgress, type QuizProgress } from "@/lib/quiz-progress";
import { READING_STEPS } from "@/lib/reading-steps";

interface Props {
  /** Renders a link to a library item (Next <Link> in the app, a button in the demo). */
  renderLink: (slug: string, children: ReactNode) => ReactNode;
}

const MODES: { id: QuizMode; label: string; hint: string }[] = [
  { id: "mixed", label: "Ngẫu nhiên", hint: "10 câu trộn từ toàn bộ thư viện" },
  { id: "due", label: "Ôn tập đến hạn", hint: "Các mẫu đến lịch ôn lặp lại ngắt quãng" },
  { id: "mistakes", label: "Mẫu hay sai", hint: "Ưu tiên mẫu bạn trả lời sai nhiều nhất" },
  { id: "pairs", label: "Cặp đối chiếu", hint: "Phân biệt các hình ảnh dễ nhầm" },
];

export default function Quiz({ renderLink }: Props) {
  const [progress, setProgress] = useState<QuizProgress>(emptyProgress);
  const [mode, setMode] = useState<QuizMode | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    setProgress(loadProgress());
    setNow(Date.now());
  }, []);

  const due = useMemo(() => (now ? dueSlugs(progress, now) : []), [progress, now]);
  const mistakes = useMemo(() => mistakeSlugs(progress), [progress]);

  const start = (m: QuizMode) => {
    const priority = m === "due" ? due : m === "mistakes" ? mistakes : [];
    const qs = buildSession(m, priority);
    setMode(m);
    setQuestions(qs);
    setIdx(0);
    setScore(0);
    resetAnswer();
  };

  const resetAnswer = () => {
    setSelected([]);
    setValue("");
    setChecked(null);
  };

  const q = questions[idx];
  const finished = mode !== null && (questions.length === 0 || idx >= questions.length);

  const answer = (): string[] | number | null => {
    if (!q) return null;
    if (q.kind === "measure") {
      const n = Number(value.replace(",", "."));
      return value.trim() && Number.isFinite(n) ? n : null;
    }
    return selected;
  };

  const check = () => {
    if (!q) return;
    const ok = isCorrect(q, answer());
    setChecked(ok);
    if (ok) setScore((s) => s + 1);
    const next = record(progress, q.slug, q.step, ok);
    setProgress(next);
    saveProgress(next);
  };

  const toggle = (id: string) => {
    if (checked !== null || !q || q.kind === "measure") return;
    setSelected((prev) => (q.multi ? (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]) : [id]));
  };

  const canCheck = q && checked === null && (q.kind === "measure" ? answer() !== null : selected.length > 0);

  return (
    <div className="space-y-6">
      <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
        Câu hỏi dựng từ nội dung thư viện <strong>chưa được duyệt chuyên môn</strong>. Thư viện chưa có ảnh ECG thật nên câu hỏi dùng mô tả ECG thay cho ảnh.
      </p>

      <section className="rounded-xl border bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Chọn chế độ</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {MODES.map((m) => {
            const count = m.id === "due" ? due.length : m.id === "mistakes" ? mistakes.length : m.id === "pairs" ? PAIRS.length : null;
            const disabled = (m.id === "due" || m.id === "mistakes") && !count;
            return (
              <button
                key={m.id}
                type="button"
                disabled={disabled}
                onClick={() => start(m.id)}
                className={`rounded-lg border p-3 text-left text-sm hover:border-sky-400 disabled:cursor-not-allowed disabled:opacity-50 ${mode === m.id ? "border-sky-500 bg-sky-50" : "bg-white"}`}
              >
                <span className="font-medium">{m.label}</span>
                {count !== null && <span className="ml-1 text-slate-500">({count})</span>}
                <span className="block text-xs text-slate-600">{m.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      {q && !finished && (
        <section className="space-y-4 rounded-xl border bg-white p-4 shadow-sm" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
            <span>
              Câu {idx + 1}/{questions.length} · {KIND_LABEL[q.kind]}
            </span>
            <span>Điểm: {score}</span>
          </div>
          <h3 className="font-semibold">{q.prompt}</h3>
          {q.stem.length > 0 && (
            <ul className="ml-5 list-disc rounded-lg bg-slate-50 p-3 pl-6 text-sm">
              {q.stem.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}

          {q.kind === "measure" ? (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              Đáp án:
              <input
                type="text"
                inputMode="decimal"
                value={value}
                disabled={checked !== null}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && canCheck && check()}
                className="w-28 rounded-md border border-slate-300 p-2 text-base focus:border-sky-500 focus:outline-none"
                aria-label={`Giá trị (${q.unit})`}
              />
              <span>{q.unit}</span>
            </label>
          ) : (
            <ul className="space-y-2" role={q.multi ? "group" : "radiogroup"}>
              {q.options.map((o) => {
                const isSel = selected.includes(o.id);
                const isRight = q.correct.includes(o.id);
                const style =
                  checked === null
                    ? isSel
                      ? "border-sky-500 bg-sky-50"
                      : "hover:bg-slate-50"
                    : isRight
                      ? "border-emerald-500 bg-emerald-50"
                      : isSel
                        ? "border-rose-500 bg-rose-50"
                        : "opacity-70";
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      role={q.multi ? "checkbox" : "radio"}
                      aria-checked={isSel}
                      onClick={() => toggle(o.id)}
                      className={`flex w-full items-start gap-2 rounded-md border p-2 text-left text-sm ${style}`}
                    >
                      <span aria-hidden className="mt-0.5 w-4 shrink-0 text-center">
                        {q.multi ? (isSel ? "☑" : "☐") : isSel ? "●" : "○"}
                      </span>
                      <span>{o.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {checked === null ? (
            <button
              type="button"
              disabled={!canCheck}
              onClick={check}
              className="rounded-md bg-sky-600 px-4 py-1.5 text-sm text-white disabled:bg-slate-300"
            >
              Kiểm tra
            </button>
          ) : (
            <div className={`space-y-2 rounded-lg border p-3 text-sm ${checked ? "border-emerald-300 bg-emerald-50" : "border-rose-300 bg-rose-50"}`}>
              <p className="font-semibold">
                {checked ? "Đúng." : q.kind === "measure" ? `Chưa đúng. Đáp án: ${q.answer} ${q.unit}.` : "Chưa đúng."}
              </p>
              <p>{q.explanation}</p>
              <p className="flex flex-wrap gap-x-3 gap-y-1">
                Xem mẫu:{" "}
                {q.related.map((s) => (
                  <span key={s}>{renderLink(s, getItem(s)?.title_vi ?? s)}</span>
                ))}
              </p>
              <button
                type="button"
                onClick={() => {
                  setIdx((i) => i + 1);
                  resetAnswer();
                }}
                className="rounded-md bg-sky-600 px-4 py-1.5 text-white"
              >
                {idx + 1 < questions.length ? "Câu tiếp →" : "Xem kết quả"}
              </button>
            </div>
          )}
        </section>
      )}

      {finished && (
        <section className="rounded-xl border bg-white p-4 shadow-sm">
          {questions.length === 0 ? (
            <p className="text-sm">Không có câu hỏi cho chế độ này.</p>
          ) : (
            <p className="text-lg font-semibold">
              Kết quả: {score}/{questions.length} câu đúng
            </p>
          )}
          <button type="button" onClick={() => mode && start(mode)} className="mt-2 rounded-md bg-sky-600 px-4 py-1.5 text-sm text-white">
            Làm lượt mới
          </button>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Điểm theo bước đọc</h2>
          <p className="text-xs text-slate-500">Đã trả lời {progress.answered} câu (lưu trên trình duyệt này).</p>
          <ul className="mt-2 space-y-1 text-sm">
            {READING_STEPS.map((s) => {
              const st = progress.byStep[s.id];
              const pct = st && st.total ? Math.round((st.correct / st.total) * 100) : null;
              return (
                <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_96px_56px] items-center gap-2">
                  <span className="truncate">{s.order}. {s.title}</span>
                  <span className="h-2 rounded bg-slate-100">
                    <span className="block h-2 rounded bg-sky-500" style={{ width: `${pct ?? 0}%` }} />
                  </span>
                  <span className="text-right text-xs text-slate-600">{st ? `${st.correct}/${st.total}` : "—"}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Mẫu hay sai</h2>
          {mistakes.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">Chưa có.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {mistakes.slice(0, 8).map((s) => (
                <li key={s}>
                  {renderLink(s, getItem(s)?.title_vi ?? s)}{" "}
                  <span className="text-xs text-slate-500">({progress.bySlug[s].wrong} lần sai)</span>
                </li>
              ))}
            </ul>
          )}
          <h2 className="mt-4 font-semibold">Cặp đối chiếu</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {PAIRS.map(([a, b]) => (
              <li key={a + b}>
                {renderLink(a, getItem(a)!.title_vi)} <span className="text-slate-400">↔</span> {renderLink(b, getItem(b)!.title_vi)}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="mt-4 rounded-md border px-3 py-1 text-xs hover:bg-slate-50"
            onClick={() => {
              const p = emptyProgress();
              setProgress(p);
              saveProgress(p);
            }}
          >
            Xóa tiến bộ
          </button>
        </div>
      </section>
    </div>
  );
}
