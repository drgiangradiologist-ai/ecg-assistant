import { CONFIDENCE_LABEL } from "@/lib/labels";
import type { Confidence } from "@/lib/types";

const STYLE: Record<Confidence, string> = {
  low: "bg-rose-100 text-rose-800 border-rose-200",
  moderate: "bg-amber-100 text-amber-800 border-amber-200",
  high: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

export default function ConfidenceBadge({ value }: { value: Confidence }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${STYLE[value]}`}>
      Tin cậy: {CONFIDENCE_LABEL[value]}
    </span>
  );
}
