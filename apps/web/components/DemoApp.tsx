"use client";

import { useEffect, useState } from "react";
import LibraryDetail from "./LibraryDetail";
import LibraryGrid from "./LibraryGrid";
import Quiz from "./Quiz";
import ReadingChecklist from "./ReadingChecklist";
import UploadFlow from "./UploadFlow";
import { getItem } from "@/lib/library";

// Single-page shell for the static try-out build: views are routed on location.hash
// (#guide, #library, #lib-<slug>, #quiz, #analyze) so it works inside any host/base path.
const TABS = [
  { id: "guide", label: "Hướng dẫn đọc" },
  { id: "library", label: "Thư viện mẫu" },
  { id: "quiz", label: "Quiz" },
  { id: "analyze", label: "Phân tích ảnh" },
];

const readHash = () => (typeof window === "undefined" ? "" : window.location.hash.slice(1));

export default function DemoApp() {
  const [view, setView] = useState("");

  useEffect(() => {
    const sync = () => {
      setView(readHash());
      window.scrollTo(0, 0);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const go = (v: string) => {
    window.location.hash = v;
  };
  const item = view.startsWith("lib-") ? getItem(view.slice(4)) : undefined;
  const tab = item ? "library" : view;

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label="Phân hệ">
        <button type="button" onClick={() => go("")} className="mr-2 font-semibold text-sky-700">ECG Assistant</button>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => go(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm ${tab === t.id ? "bg-sky-600 text-white" : "bg-white hover:bg-slate-100 border"}`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <p className="rounded-md bg-sky-50 p-2 text-xs text-sky-900">
        Bản dùng thử chạy hoàn toàn trên trình duyệt: ảnh không rời khỏi máy bạn, kết quả phân tích là dữ liệu mô phỏng.
      </p>

      {tab === "" && (
        <div className="space-y-6">
          <section>
            <h1 className="text-2xl font-bold">Trợ lý học tập đọc điện tâm đồ 12 chuyển đạo</h1>
            <p className="mt-2 max-w-2xl text-slate-700">
              Dành cho sinh viên y và bác sĩ ôn luyện, giảng dạy và đối chiếu checklist. Mọi gợi ý đều cần được tự kiểm tra lại trên bản ECG gốc.
            </p>
          </section>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["guide", "1. Hướng dẫn đọc ECG từng bước", "Quy trình 8 bước với checklist tương tác và chế độ tự đọc trước khi mở gợi ý."],
              ["library", "2. Thư viện sóng bình thường & bệnh lý", "Mẫu theo nhóm, thông số, dấu hiệu mấu chốt, chẩn đoán phân biệt, nguồn/bản quyền."],
              ["quiz", "3. Quiz luyện đọc", "Chọn chẩn đoán, tính giá trị đo, chọn dấu hiệu mấu chốt, cặp đối chiếu; lưu tiến bộ và lịch ôn lặp lại."],
              ["analyze", "4. Phân tích ảnh ECG tải lên", "Ẩn danh hóa, che thông tin, thước đo trên ảnh; bản dùng thử chưa phân tích thật."],
            ].map(([id, title, body]) => (
              <button key={id} type="button" onClick={() => go(id)} className="rounded-xl border bg-white p-5 text-left shadow-sm hover:border-sky-400">
                <h2 className="font-semibold">{title}</h2>
                <p className="mt-2 text-sm text-slate-600">{body}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "guide" && (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold">Quy trình đọc ECG 8 bước</h1>
          <ReadingChecklist storageKey="ecg-checklist-guide" />
        </div>
      )}

      {tab === "library" && !item && (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold">Thư viện sóng bình thường & bệnh lý</h1>
          <LibraryGrid onSelect={(slug) => go(`lib-${slug}`)} />
        </div>
      )}

      {item && (
        <div className="space-y-4">
          <button type="button" onClick={() => go("library")} className="text-sm text-sky-700">← Thư viện</button>
          <LibraryDetail
            item={item}
            renderLink={(s, children) => (
              <button type="button" className="text-sky-700 underline" onClick={() => go(`lib-${s}`)}>{children}</button>
            )}
          />
        </div>
      )}

      {tab === "quiz" && (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold">Quiz luyện đọc ECG</h1>
          <Quiz
            renderLink={(s, children) => (
              <button type="button" className="text-sky-700 underline" onClick={() => go(`lib-${s}`)}>{children}</button>
            )}
          />
        </div>
      )}

      {tab === "analyze" && (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold">Phân tích ảnh ECG</h1>
          <UploadFlow />
        </div>
      )}
    </div>
  );
}
