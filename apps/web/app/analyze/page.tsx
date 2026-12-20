import UploadFlow from "@/components/UploadFlow";

export const metadata = { title: "Phân tích ảnh ECG – ECG Assistant" };

export default function AnalyzePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Phân tích ảnh ECG</h1>
      <p className="max-w-3xl text-slate-700">
        Kết quả là gợi ý có cấu trúc để bạn đối chiếu với cách đọc của mình, kèm mức tin cậy và các điểm bắt buộc tự đo lại.
        Không dùng cho bệnh nhân đang cần xử trí cấp cứu.
      </p>
      <UploadFlow />
    </div>
  );
}
