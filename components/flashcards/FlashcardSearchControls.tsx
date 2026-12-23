"use client";

import { Images, Lock, Search, X } from "lucide-react";
import type { CSSProperties } from "react";

import {
  ADJECTIVE_THEME_GROUPS,
  FLASHCARD_THEMES,
  WordType,
} from "@/lib/flashcards/types";

type FlashcardSearchControlsProps = {
  openDropdown: string | null;
  activeWordType: WordType;
  searchAllTypes: boolean;
  onSearchAllTypes: () => void;
  activeTheme: string | null;
  query: string;
  searchInputRef: React.RefObject<HTMLTextAreaElement | null>;
  isMyCards: boolean;
  canUseCreator: boolean;
  onSetOpenDropdown: (value: string | null) => void;
  onSetActiveWordType: (value: WordType) => void;
  onSetActiveTheme: (value: string | null) => void;
  onSetQuery: (value: string) => void;
  onSearch: () => Promise<void> | void;
  onShowCatalog: () => void;
  onShowMyCards: () => Promise<void> | void;
  onClearGrid: () => void;
};

function wordTypeButton(active: boolean) {
  return `btn px-3 py-2 text-sm font-semibold transition-all sm:px-4 ${
    active ? "btn-primary" : "btn-secondary"
  }`;
}

function adjectiveThemeButton(
  themeValue: string,
  themeTone: "grammar" | "meaning",
  active: boolean
) {
  const grammarStyles: Record<
    string,
    { base: CSSProperties; active: CSSProperties }
  > = {
    comparative: {
      base: {
        backgroundColor: "#e0f2fe",
        borderColor: "#bae6fd",
        color: "#0369a1",
      },
      active: {
        backgroundColor: "#bae6fd",
        borderColor: "#7dd3fc",
        color: "#0c4a6e",
        boxShadow: "0 6px 14px rgba(15, 23, 42, 0.08)",
      },
    },
    superlative: {
      base: {
        backgroundColor: "#dbeafe",
        borderColor: "#bfdbfe",
        color: "#1d4ed8",
      },
      active: {
        backgroundColor: "#bfdbfe",
        borderColor: "#93c5fd",
        color: "#1e3a8a",
        boxShadow: "0 6px 14px rgba(15, 23, 42, 0.08)",
      },
    },
    adverb: {
      base: {
        backgroundColor: "#e0e7ff",
        borderColor: "#c7d2fe",
        color: "#4338ca",
      },
      active: {
        backgroundColor: "#c7d2fe",
        borderColor: "#a5b4fc",
        color: "#312e81",
        boxShadow: "0 6px 14px rgba(15, 23, 42, 0.08)",
      },
    },
  };

  const isGrammar = themeTone === "grammar";
  const grammarStyle = isGrammar
    ? active
      ? grammarStyles[themeValue]?.active
      : grammarStyles[themeValue]?.base
    : undefined;

  const className = `btn w-full px-3 py-2 text-left transition-all ${
    isGrammar ? "border" : active ? "btn-primary" : "btn-secondary"
  }`;

  return { className, style: grammarStyle };
}

export default function FlashcardSearchControls({
  openDropdown,
  activeWordType,
  searchAllTypes,
  onSearchAllTypes,
  activeTheme,
  query,
  searchInputRef,
  isMyCards,
  canUseCreator,
  onSetOpenDropdown,
  onSetActiveWordType,
  onSetActiveTheme,
  onSetQuery,
  onSearch,
  onShowCatalog,
  onShowMyCards,
  onClearGrid,
}: FlashcardSearchControlsProps) {
  const adjectiveThemeLabel =
    activeWordType === "adjective" && activeTheme
      ? ADJECTIVE_THEME_GROUPS.flatMap((group) => group.items).find(
          (item) => item.value === activeTheme
        )?.label ?? activeTheme
      : null;

  return (
    <>
      <section className="bg-[var(--color-bg-main)] border-b border-black/5">
        <div className="mx-auto max-w-7xl px-4 py-4 md:px-6">
          <div className="mx-auto flex max-w-4xl flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
              <textarea
                ref={searchInputRef}
                rows={2}
                aria-label="Search flashcards"
                value={query}
                onChange={(event) => onSetQuery(event.target.value)}
                onKeyDown={async (event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    await onSearch();
                  }
                }}
                placeholder={isMyCards ? "Search My Uploads" : "Search words, or paste a list"}
                className="w-full resize-y pl-12 pr-4 py-2.5 rounded-xl border border-black/10 focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] bg-white"
              />
            </div>

            <button onClick={onSearch} className="btn btn-primary px-5 py-2.5 whitespace-nowrap">
              Search
            </button>

            <button
              type="button"
              onClick={onClearGrid}
              className="btn btn-secondary px-4 py-2.5 flex items-center gap-2 whitespace-nowrap"
            >
              <X size={16} />
              Clear Grid
            </button>
          </div>

          <p className="mx-auto mt-2 max-w-4xl text-xs text-[var(--color-text-muted)]">Separate words with commas or paste a list. Use Shift+Enter for a new line.</p>

          <div className="relative mt-4 flex flex-wrap justify-center gap-2 sm:gap-3">
            <button type="button" className={wordTypeButton(searchAllTypes && !isMyCards)} onClick={onSearchAllTypes}>All words</button>
            {(["noun", "verb", "adjective", "phonics", "preposition"] as const).map((type) => {
              const isSelectedType = !isMyCards && !searchAllTypes && activeWordType === type;

              return (
                <div key={type} className="relative" data-dropdown-type={type}>
                  <button
                    className={wordTypeButton(isSelectedType)}
                    onClick={() => {
                      onShowCatalog();
                      onSetOpenDropdown(openDropdown === type ? null : type);
                      onSetActiveWordType(type);
                      onSetActiveTheme(null);
                    }}
                    data-dropdown-btn={type}
                  >
                    {activeWordType === type && adjectiveThemeLabel
                      ? adjectiveThemeLabel
                      : activeWordType === type && activeTheme
                        ? activeTheme
                        : type}
                  </button>

                  {openDropdown === type &&
                    (type === "adjective" ? (
                      <div
                        className="absolute left-1/2 z-50 mt-2 max-h-64 w-48 -translate-x-1/2 space-y-2 overflow-y-auto overscroll-contain rounded-2xl border bg-white p-2 shadow-lg sm:left-0 sm:translate-x-0"
                        data-dropdown-type={type}
                      >
                        {ADJECTIVE_THEME_GROUPS.flatMap((group) => group.items.map((theme) => ({
                          theme,
                          tone: group.tone ?? "meaning",
                        }))).map(({ theme, tone }, index, list) => {
                          const previousTone = list[index - 1]?.tone;
                          const showDivider = previousTone === "grammar" && tone === "meaning";

                          return (
                            <div key={theme.value}>
                              {showDivider && <div className="h-px bg-black/5 my-1" aria-hidden="true" />}
                              <button
                                onClick={() => {
                                onSetActiveTheme(theme.value);
                                  onSetActiveWordType(type);
                                  onSetOpenDropdown(null);
                                }}
                                {...adjectiveThemeButton(
                                  theme.value,
                                  tone,
                                  activeTheme === theme.value
                                )}
                              >
                                {theme.label}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div
                        className="absolute left-1/2 z-50 mt-2 max-h-64 w-48 -translate-x-1/2 space-y-2 overflow-y-auto overscroll-contain rounded-2xl border bg-white p-2 shadow-lg sm:left-0 sm:translate-x-0"
                        data-dropdown-type={type}
                      >
                        {FLASHCARD_THEMES[type].map((theme) => (
                          <button
                            key={theme}
                            onClick={() => {
                              onSetActiveTheme(theme);
                              onSetActiveWordType(type);
                              onSetOpenDropdown(null);
                            }}
                            className={`btn w-full px-3 py-2 text-left transition-all ${
                              activeTheme === theme ? "btn-primary" : "btn-secondary"
                            }`}
                          >
                            {theme}
                          </button>
                        ))}
                      </div>
                    ))}
                </div>
              );
            })}

            <button
              type="button"
              disabled={!canUseCreator}
              onClick={() => void onShowMyCards()}
              className={`${wordTypeButton(isMyCards)} flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-55`}
              title={canUseCreator ? "Show your uploaded cards" : "My Uploads is a premium feature"}
            >
              {canUseCreator ? <Images size={16} /> : <Lock size={15} />}
              My Uploads
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
