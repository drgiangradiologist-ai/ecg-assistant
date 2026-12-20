"use client";

import Link from "next/link";
import Quiz from "@/components/Quiz";

export default function QuizPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quiz luyện đọc ECG</h1>
      <Quiz renderLink={(s, children) => <Link className="text-sky-700 underline" href={`/library/${s}`}>{children}</Link>} />
    </div>
  );
}
