export const DISCLAIMER_TEXT =
  "Công cụ hỗ trợ HỌC TẬP và đối chiếu checklist. Không phải công cụ chẩn đoán, không thay thế đánh giá của bác sĩ và không dùng cho quyết định cấp cứu.";

export default function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      className={`border-amber-300 bg-amber-50 text-amber-900 ${compact ? "rounded-md border p-2 text-xs" : "border-b px-4 py-2 text-sm"}`}
    >
      <strong>Lưu ý:</strong> {DISCLAIMER_TEXT}
    </div>
  );
}
