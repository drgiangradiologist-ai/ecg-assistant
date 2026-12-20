import ReadingChecklist from "@/components/ReadingChecklist";

export const metadata = { title: "Hướng dẫn đọc ECG – ECG Assistant" };

export default function GuidePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quy trình đọc ECG 8 bước</h1>
      <p className="max-w-3xl text-slate-700">
        Đi lần lượt từng bước. Ở chế độ <em>tự đọc trước</em>, bạn phải ghi nhận định của mình trước khi mở giá trị bình
        thường, bẫy thường gặp và tiêu chuẩn kèm nguồn. Đáp án tham khảo chỉ có khi luyện với một mẫu cụ thể trong thư viện.
      </p>
      <ReadingChecklist storageKey="ecg-checklist-guide" />
    </div>
  );
}
