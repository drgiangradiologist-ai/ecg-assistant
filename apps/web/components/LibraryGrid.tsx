"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { CATEGORY_LABEL, DIFFICULTY_LABEL, tagLabel } from "@/lib/labels";
import { LIBRARY } from "@/lib/library";
import type { Category, LibraryItem } from "@/lib/types";

interface Props {
  /** In the static demo, open items in-page instead of navigating. */
  onSelect?: (slug: string) => void;
}

type Difficulty = LibraryItem["difficulty"];

const CARD = "block w-full rounded-xl border bg-white p-4 text-left shadow-sm hover:border-sky-400";

/** Lowercase and strip Vietnamese diacritics so "nhoi mau" matches "Nhồi máu". */
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase();

const ALL_TAGS = [...new Set(LIBRARY.flatMap((i) => i.tags))].sort((a, b) => tagLabel(a).localeCompare(tagLabel(b), "vi"));
const INDEX = new Map(LIBRARY.map((i) => [i.slug, fold([i.title_vi, i.title_en, i.subcategory ?? "", i.summary, ...i.tags.map(tagLabel)].join(" "))]));

export default function LibraryGrid({ onSelect }: Props) {
  const renderCard = (item: LibraryItem, card: ReactNode) =>
    onSelect ? (
      <button type="button" className={CARD} onClick={() => onSelect(item.slug)}>{card}</button>
    ) : (
      <Link href={`/library/${item.slug}`} className={CARD}>{card}</Link>
    );
  const [active, setActive] = useState<Category | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty | "">("");
  const [tag, setTag] = useState("");
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    return LIBRARY.filter(
      (i) =>
        (!active || i.category === active) &&
        (!difficulty || i.difficulty === difficulty) &&
        (!tag || i.tags.includes(tag)) &&
        words.every((w) => INDEX.get(i.slug)!.includes(w)),
    );
  }, [active, difficulty, tag, query]);

  const chip = (on: boolean) => `rounded-full px-3 py-1 ${on ? "bg-sky-600 text-white" : "bg-slate-200 hover:bg-slate-300"}`;
  const filtered = active || difficulty || tag || query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-3">
        <label className="flex min-w-0 flex-1 basis-56 flex-col text-sm">
          <span className="text-slate-600">Tìm kiếm</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ví dụ: nhồi máu, QT dài, Wellens…"
            className="mt-1 rounded-md border border-slate-300 px-2 py-1.5 text-base focus:border-sky-500 focus:outline-none"
          />
        </label>
        <label className="flex flex-col text-sm">
          <span className="text-slate-600">Độ khó</span>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | "")} className="mt-1 rounded-md border border-slate-300 px-2 py-1.5 text-base">
            <option value="">Tất cả</option>
            {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
              <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm">
          <span className="text-slate-600">Thẻ</span>
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="mt-1 max-w-[12rem] rounded-md border border-slate-300 px-2 py-1.5 text-base">
            <option value="">Tất cả</option>
            {ALL_TAGS.map((t) => (
              <option key={t} value={t}>{tagLabel(t)}</option>
            ))}
          </select>
        </label>
        {filtered && (
          <button
            type="button"
            className="rounded-md border px-3 py-1.5 text-sm hover:bg-slate-50"
            onClick={() => { setActive(null); setDifficulty(""); setTag(""); setQuery(""); }}
          >
            Xóa bộ lọc
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2 text-sm" role="group" aria-label="Lọc theo nhóm">
        <button type="button" className={chip(!active)} aria-pressed={!active} onClick={() => setActive(null)}>Tất cả</button>
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <button key={c} type="button" className={chip(active === c)} aria-pressed={active === c} onClick={() => setActive(c)}>
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-600" aria-live="polite">{items.length} / {LIBRARY.length} mẫu</p>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <li key={i.id}>
            {renderCard(
              i,
              <>
                <p className="text-xs text-slate-500">
                  {CATEGORY_LABEL[i.category]} · {DIFFICULTY_LABEL[i.difficulty]}
                </p>
                <h2 className="font-semibold">{i.title_vi}</h2>
                <p className="text-xs italic text-slate-500">{i.title_en}</p>
                <p className="mt-2 line-clamp-3 text-sm text-slate-700">{i.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {i.review.status !== "approved" && (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Chưa được duyệt chuyên môn</span>
                  )}
                  {i.tags.includes("cap-cuu") && <span className="rounded bg-rose-100 px-2 py-0.5 text-xs text-rose-800">Cấp cứu</span>}
                </div>
              </>,
            )}
          </li>
        ))}
        {items.length === 0 && <li className="text-sm text-slate-500">Không có mẫu phù hợp bộ lọc.</li>}
      </ul>
    </div>
  );
}
