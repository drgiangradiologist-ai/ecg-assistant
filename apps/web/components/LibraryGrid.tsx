"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CATEGORY_LABEL } from "@/lib/labels";
import { LIBRARY } from "@/lib/library";
import type { Category, LibraryItem } from "@/lib/types";

interface Props {
  /** In the static demo, open items in-page instead of navigating. */
  onSelect?: (slug: string) => void;
}

const CARD = "block w-full rounded-xl border bg-white p-4 text-left shadow-sm hover:border-sky-400";

export default function LibraryGrid({ onSelect }: Props) {
  const renderCard = (item: LibraryItem, card: ReactNode) =>
    onSelect ? (
      <button type="button" className={CARD} onClick={() => onSelect(item.slug)}>{card}</button>
    ) : (
      <Link href={`/library/${item.slug}`} className={CARD}>{card}</Link>
    );
  const [active, setActive] = useState<Category | null>(null);
  const items = LIBRARY.filter((i) => !active || i.category === active);
  const chip = (on: boolean) => `rounded-full px-3 py-1 ${on ? "bg-sky-600 text-white" : "bg-slate-200 hover:bg-slate-300"}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm" role="group" aria-label="Lọc theo nhóm">
        <button type="button" className={chip(!active)} aria-pressed={!active} onClick={() => setActive(null)}>Tất cả</button>
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <button key={c} type="button" className={chip(active === c)} aria-pressed={active === c} onClick={() => setActive(c)}>
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <li key={i.id}>
            {renderCard(
              i,
              <>
                <p className="text-xs text-slate-500">{CATEGORY_LABEL[i.category]}</p>
                <h2 className="font-semibold">{i.title_vi}</h2>
                <p className="text-xs italic text-slate-500">{i.title_en}</p>
                <p className="mt-2 line-clamp-3 text-sm text-slate-700">{i.summary}</p>
                {i.review.status !== "approved" && (
                  <span className="mt-2 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Chưa được duyệt chuyên môn</span>
                )}
              </>,
            )}
          </li>
        ))}
        {items.length === 0 && <li className="text-sm text-slate-500">Chưa có mẫu trong nhóm này.</li>}
      </ul>
    </div>
  );
}
