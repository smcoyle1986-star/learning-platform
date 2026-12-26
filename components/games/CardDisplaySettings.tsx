"use client";

export type CardDisplayMode = "image" | "image+text" | "text";

export function CardDisplaySettings({ value, onChange }: {
  value: CardDisplayMode;
  onChange: (value: CardDisplayMode) => void;
}) {
  const options: [CardDisplayMode, string][] = [["image", "Image only"], ["image+text", "Image + text"], ["text", "Text only"]];
  return (
    <fieldset className="mb-4">
      <legend className="mb-2 font-semibold text-[var(--color-text-main)]">Card display</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([mode, label]) => (
          <button key={mode} type="button" aria-pressed={value === mode} onClick={() => onChange(mode)}
            className={`min-h-10 rounded-full border px-3 py-2 text-sm font-semibold ${value === mode ? "border-transparent bg-[var(--color-accent)] text-white" : "border-[#dce5d8] bg-white text-[var(--color-text-main)]"}`}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
