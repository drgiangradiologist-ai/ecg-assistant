import Link from "next/link";
import DemoApp from "@/components/DemoApp";
import { DEMO } from "@/lib/demo";

const MODULES = [
  {
    href: "/guide",
    title: "1. Hướng dẫn đọc ECG từng bước",
    body: "Quy trình 8 bước chuẩn với checklist tương tác và chế độ tự đọc trước khi mở gợi ý.",
  },
  {
    href: "/library",
    title: "2. Thư viện sóng bình thường & bệnh lý",
    body: "Mẫu chuẩn theo nhóm, có thông số, dấu hiệu mấu chốt, chẩn đoán phân biệt và nguồn/bản quyền.",
  },
  {
    href: "/quiz",
    title: "3. Quiz luyện đọc",
    body: "Chọn chẩn đoán, tính giá trị đo, chọn dấu hiệu mấu chốt, cặp đối chiếu; lưu tiến bộ và lịch ôn lặp lại.",
  },
  {
    href: "/analyze",
    title: "4. Phân tích ảnh ECG tải lên",
    body: "Ẩn danh hóa, kiểm tra chất lượng ảnh, đọc theo cấu trúc kèm mức tin cậy và cảnh báo sai số.",
  },
];

export default function Home() {
  if (DEMO) return <DemoApp />;
  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold">Trợ lý học tập đọc điện tâm đồ 12 chuyển đạo</h1>
        <p className="mt-2 max-w-2xl text-slate-700">
          Dành cho sinh viên y và bác sĩ ôn luyện, giảng dạy và đối chiếu checklist. Mọi gợi ý đều cần được tự kiểm tra lại
          trên bản ECG gốc.
        </p>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MODULES.map((m) => (
          <Link key={m.href} href={m.href} className="rounded-xl border bg-white p-5 shadow-sm transition hover:border-sky-400 hover:shadow">
            <h2 className="font-semibold">{m.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{m.body}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
