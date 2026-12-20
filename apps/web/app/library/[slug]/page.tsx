import Link from "next/link";
import { notFound } from "next/navigation";
import LibraryDetail from "@/components/LibraryDetail";
import { LIBRARY, getItem } from "@/lib/library";

export function generateStaticParams() {
  return LIBRARY.map((i) => ({ slug: i.slug }));
}

export default async function LibraryItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = getItem(slug);
  if (!item) notFound();
  return (
    <div className="space-y-4">
      <Link href="/library" className="text-sm text-sky-700">← Thư viện</Link>
      <LibraryDetail
        item={item}
        renderLink={(s, children) => <Link className="text-sky-700" href={`/library/${s}`}>{children}</Link>}
      />
    </div>
  );
}
