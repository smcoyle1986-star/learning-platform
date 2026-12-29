"use client";

import { useId } from "react";

type LessonPlanSectionProps = {
  label: string;
  value: string;
  placeholder: string;
  rows?: number;
  onChange: (value: string) => void;
};

export default function LessonPlanSection({
  label,
  value,
  placeholder,
  rows = 4,
  onChange,
}: LessonPlanSectionProps) {
  const id = useId();
  return (
    <div className="bg-white rounded-2xl border shadow-sm p-4">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--color-text-main)] mb-2">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full rounded-xl border border-black/10 bg-[var(--color-bg-main)] px-4 py-3 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
      />
    </div>
  );
}
