import type { Metadata } from "next";
import Link from "next/link";
import DisclaimerBanner from "@/components/DisclaimerBanner";
import { DEMO } from "@/lib/demo";
import "./globals.css";

export const metadata: Metadata = {
  title: "ECG Assistant – Trợ lý học đọc điện tâm đồ",
  description: "Hỗ trợ học tập và đối chiếu đọc ECG 12 chuyển đạo. Không dùng để chẩn đoán.",
  robots: { index: false },
  other: {
    "claude:search":
      "Ứng dụng học đọc điện tâm đồ 12 chuyển đạo: checklist 8 bước có chế độ tự đọc trước, thư viện mẫu ECG bình thường và bệnh lý, và luồng tải ảnh ECG để che thông tin, đo trên ảnh và xem kết quả phân tích mô phỏng. Giao diện tiếng Việt, nền sáng, thẻ trắng, điểm nhấn xanh dương. ECG trainer, EKG reading tutor.",
  },
};

const NAV = [
  { href: "/guide", label: "Hướng dẫn đọc" },
  { href: "/library", label: "Thư viện mẫu" },
  { href: "/quiz", label: "Quiz" },
  { href: "/analyze", label: "Phân tích ảnh" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen">
        <header className="sticky top-0 z-10 bg-white/95 shadow-sm backdrop-blur">
          <DisclaimerBanner />
          {!DEMO && <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
            <Link href="/" className="font-semibold text-sky-700">
              ECG Assistant
            </Link>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-sm hover:text-sky-700">
                {n.label}
              </Link>
            ))}
          </nav>}
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500">
          Công cụ giáo dục. Trong tình huống cấp cứu, hãy liên hệ bác sĩ hoặc gọi cấp cứu 115.
        </footer>
      </body>
    </html>
  );
}
