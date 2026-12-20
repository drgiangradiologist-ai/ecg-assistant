import Link from "next/link";
import { CATEGORY_LABEL } from "@/lib/labels";
import { LIBRARY } from "@/lib/library";
import type { Category } from "@/lib/types";

export const metadata = { title: "Thư viện mẫu ECG – ECG Assistant" };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const active = (category && category in CATEGORY_LABEL ? category : undefined) as Category | undefined;
  const items = LIBRARY.filter((i) => !active || i.category === active);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Thư viện sóng bình thường & bệnh lý</h1>
      <nav className="flex flex-wrap gap-2 text-sm">
        <Link href="/library" className={`rounded-full px-3 py-1 ${!active ? "bg-sky-600 text-white" : "bg-slate-200"}`}>
          Tất cả
        </Link>
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <Link
            key={c}
            href={`/library?category=${c}`}
            className={`rounded-full px-3 py-1 ${active === c ? "bg-sky-600 text-white" : "bg-slate-200"}`}
          >
            {CATEGORY_LABEL[c]}
          </Link>
        ))}
      </nav>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <li key={i.id}>
            <Link href={`/library/${i.slug}`} className="block rounded-xl border bg-white p-4 shadow-sm hover:border-sky-400">
              <p className="text-xs text-slate-500">{CATEGORY_LABEL[i.category]}</p>
              <h2 className="font-semibold">{i.title_vi}</h2>
              <p className="text-xs italic text-slate-500">{i.title_en}</p>
              <p className="mt-2 line-clamp-3 text-sm text-slate-700">{i.summary}</p>
              {i.review.status !== "approved" && (
                <span className="mt-2 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Chưa được duyệt chuyên môn</span>
              )}
            </Link>
          </li>
        ))}
        {items.length === 0 && <li className="text-sm text-slate-500">Chưa có mẫu trong nhóm này.</li>}
      </ul>
    </div>
  );
}
