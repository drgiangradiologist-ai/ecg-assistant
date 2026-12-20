import LibraryGrid from "@/components/LibraryGrid";

export const metadata = { title: "Thư viện mẫu ECG – ECG Assistant" };

export default function LibraryPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Thư viện sóng bình thường & bệnh lý</h1>
      <LibraryGrid />
    </div>
  );
}
