"use client";

import { PrintableContentOption } from "@/lib/printables/types";
import { resourceEditorStyles as editor } from "@/components/resources/ResourceEditor";

type PrintablesOptionsPanelProps = {
  selectedCardsPerPage: number | null;
  contentOption: PrintableContentOption;
  inkSaving: boolean;
  onToggleCardsPerPage: (value: number) => void;
  onSetContentOption: (value: PrintableContentOption) => void;
  onSetInkSaving: (value: boolean) => void;
};

function CardsPerPageOption({
  n,
  active,
  onClick,
}: {
  n: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      type="button"
      className={editor.pill}
      aria-pressed={active}
    >
      {n} card{n > 1 ? "s" : ""}
    </button>
  );
}

export default function PrintablesOptionsPanel({
  selectedCardsPerPage,
  contentOption,
  inkSaving,
  onToggleCardsPerPage,
  onSetContentOption,
  onSetInkSaving,
}: PrintablesOptionsPanelProps) {
  return (
    <div className={`bg-white rounded-2xl p-4 shadow-sm border ${editor.printOptions}`}>
      <div><h3 className="font-bold text-sm mb-2">Cards per page</h3>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 4, 8].map((n) => (
          <CardsPerPageOption
            key={n}
            n={n}
            active={selectedCardsPerPage === n}
            onClick={() => onToggleCardsPerPage(n)}
          />
        ))}
      </div>

      </div>
      <div><h3 className="font-bold text-sm mb-2">Content</h3>
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="content"
            checked={contentOption === "picture+word"}
            onChange={() => onSetContentOption("picture+word")}
          />
          <span className="text-sm">Picture + word</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="content"
            checked={contentOption === "picture-only"}
            onChange={() => onSetContentOption("picture-only")}
          />
          <span className="text-sm">Picture only</span>
        </label>
      </div>

      </div>
      <div><h3 className="font-bold text-sm mb-2">Ink-saving</h3>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={inkSaving}
          onChange={(event) => onSetInkSaving(event.target.checked)}
        />
        <span className="text-sm">Grayscale / low-ink mode</span>
      </label></div>
    </div>
  );
}
