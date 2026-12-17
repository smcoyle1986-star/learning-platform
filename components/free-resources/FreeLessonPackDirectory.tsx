"use client";

import ActivityFilter from "@/app/free-resources/ActivityFilter";
import Link from "next/link";
import { ArrowRight, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { FREE_LESSON_PACKS, type FreeLessonPack } from "@/lib/free-resources/catalog";

type TypeFilter = "all" | FreeLessonPack["type"];
type FormatFilter = "all" | "six-card" | "twelve-card";

const filters: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All packs" },
  { value: "noun", label: "Nouns" },
  { value: "verb", label: "Verbs" },
  { value: "adjective", label: "Adjectives" },
  { value: "preposition", label: "Prepositions" },
];

const formatFilters: { value: FormatFilter; label: string }[] = [
  { value: "all", label: "All formats" },
  { value: "six-card", label: "6 Card Packs" },
  { value: "twelve-card", label: "12 Card Lesson Packs" },
];

const colours = {
  noun: "border-sky-200 bg-sky-50 text-sky-800",
  verb: "border-emerald-200 bg-emerald-50 text-emerald-800",
  adjective: "border-rose-200 bg-rose-50 text-rose-800",
  preposition: "border-amber-200 bg-amber-50 text-amber-800",
  mixed: "border-violet-200 bg-violet-50 text-violet-800",
};

function normalise(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}

function fuzzyMatch(term: string, target: string) {
  if (target.includes(term)) return true;

  let cursor = 0;
  for (const char of target) if (char === term[cursor]) cursor += 1;
  return cursor === term.length;
}

export default function FreeLessonPackDirectory({ headingLevel = 2, initialQuery = "", activity }: { headingLevel?: 1 | 2; initialQuery?: string; activity?: { saved: string[]; downloaded: string[] } }) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<TypeFilter>("all");
  const [format, setFormat] = useState<FormatFilter>("all");
  const [perPage, setPerPage] = useState(9);
  const [page, setPage] = useState(1);

  const results = useMemo(() => {
    const terms = query.split(/\s+/).map(normalise).filter(Boolean);

    const saved = new Set(activity?.saved);
    const downloaded = new Set(activity?.downloaded);
    return FREE_LESSON_PACKS.filter((pack) => {
      if (status === "favourites" && !saved.has(pack.slug)) return false;
      if (status === "downloaded" && !downloaded.has(pack.slug)) return false;
      if (status === "undownloaded" && downloaded.has(pack.slug)) return false;
      if (filter !== "all" && pack.type !== filter) return false;
      if (format !== "all" && pack.format !== format) return false;
      const searchText = normalise(`${pack.title} ${pack.topic} ${pack.type} ${pack.worksheet} ${pack.slug} ${pack.terms?.join(" ") ?? ""} ${pack.includes?.join(" ") ?? ""} ${pack.format ?? ""}`);
      return terms.every((term) => fuzzyMatch(term, searchText));
    });
  }, [query, filter, format, status, activity]);

  const totalPages = Math.max(1, Math.ceil(results.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const shown = results.slice((currentPage - 1) * perPage, currentPage * perPage);
  const setFilterAndReset = (value: TypeFilter) => {
    setFilter(value);
    setPage(1);
  };
  const setSizeAndReset = (value: number) => {
    setPerPage(value);
    setPage(1);
  };
  const setFormatAndReset = (value: FormatFilter) => {
    setFormat(value);
    setPage(1);
  };

  return (
    <section id="lesson-packs" aria-labelledby="lesson-packs-heading" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <Heading id="lesson-packs-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">Browse free lesson packs</Heading>
          <p className="mt-2 text-sm leading-6 text-[#536052] sm:text-base">Find a topic for your class in our 6-card and 12-card collections.</p>
        </div>
        <label className="flex w-full items-center gap-3 rounded-2xl border border-[#d8e6ce] bg-white px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-[#648057] lg:max-w-sm">
          <Search className="shrink-0 text-[#58724f]" size={21} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search packs, topics or vocabulary…"
            className="w-full bg-transparent text-base outline-none placeholder:text-[#879083]"
            aria-label="Search free lesson packs"
          />
        </label>
      </div>

      <div className="mt-6">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilterAndReset(item.value)}
                aria-pressed={filter === item.value}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${filter === item.value ? "border-[#46643b] bg-[#46643b] text-white hover:bg-[#385430]" : "border-[#d8e6ce] bg-[#fcfcf8] text-[#596456] hover:border-[#9fbc91] hover:bg-white"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-[#596456]">
            Show
            <select
              value={perPage}
              onChange={(event) => setSizeAndReset(Number(event.target.value))}
              className="rounded-full border border-[#d8e6ce] bg-[#fcfcf8] px-3 py-2 text-[#2f3a2f] outline-none"
            >
              <option value={6}>6 packs</option>
              <option value={9}>9 packs</option>
              <option value={12}>12 packs</option>
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" aria-label="Lesson pack format">
          {formatFilters.map((item) => (
            <button key={item.value} type="button" onClick={() => setFormatAndReset(item.value)} aria-pressed={format === item.value} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${format === item.value ? "border-violet-500 bg-violet-600 text-white" : "border-violet-200 bg-violet-50 text-violet-800 hover:border-violet-400 hover:bg-violet-100"}`}>
              {item.value === "twelve-card" && <Sparkles size={15} />}{item.label}
            </button>
          ))}
        </div>

        {activity && <div className="mt-4"><ActivityFilter onChange={value => { setStatus(value); setPage(1); }} /></div>}
        <p aria-live="polite" className="mt-7 text-sm font-medium text-[#596456]">
          {results.length} lesson pack{results.length === 1 ? "" : "s"} found
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((pack) => (
            <Link
              key={pack.slug}
              href={`/free-resources/${pack.slug}`}
              className="group rounded-3xl border border-[#d8e6ce] bg-[#fcfcf8] p-6 shadow-[0_10px_30px_rgba(54,64,46,.08)] transition hover:-translate-y-1 hover:border-[#9fbc91] hover:bg-white hover:shadow-[0_16px_34px_rgba(54,64,46,.14)]"
            >
              <div className="flex items-start justify-between gap-4">
                <span className={`rounded-full border px-3 py-1 text-xs font-bold capitalize ${pack.format === "twelve-card" ? "border-violet-200 bg-violet-50 text-violet-800" : colours[pack.type]}`}>{pack.format === "twelve-card" ? "12 Card Lesson Pack" : pack.type}</span>
                <ArrowRight className="text-[#6f9560] transition group-hover:translate-x-1" size={19} />
              </div>
              {activity?.downloaded.includes(pack.slug) && <p className="mt-2 text-sm font-semibold">Downloaded</p>}
              {activity?.saved.includes(pack.slug) && <p className="mt-2 text-sm font-semibold">Favourite</p>}
              <h3 className="mt-6 text-xl font-semibold leading-7">{pack.title}</h3>
              <p className="mt-2 text-sm text-[#6b756b]">{pack.topic} · {pack.worksheet}</p>
              <p className="mt-6 text-sm font-semibold text-[#5d854d]">{pack.format === "twelve-card" ? "View 12 card lesson pack" : "View free pack"}</p>
            </Link>
          ))}
        </div>

        {shown.length === 0 && (
          <div className="mt-5 rounded-3xl border border-dashed border-[#b8c9af] bg-[#fcfcf8] p-12 text-center text-[#6b756b]">
            <p className="text-lg font-semibold text-[#2f3a2f]">No packs found yet</p>
            <p className="mt-2">Try a broader term, such as “food”, “routine” or “movement”.</p>
          </div>
        )}

        {totalPages > 1 && (
          <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Free lesson pack pages">
            <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="btn btn-secondary disabled:pointer-events-none disabled:opacity-40">
              Previous
            </button>
            <span className="text-sm font-semibold text-[#596456]">Page {currentPage} of {totalPages}</span>
            <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="btn btn-secondary disabled:pointer-events-none disabled:opacity-40">
              Next
            </button>
          </nav>
        )}

        <details className="mt-8 rounded-2xl border border-[#dce5d7] bg-[#fcfcf8] px-4">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-[#405b35]">
            View all {FREE_LESSON_PACKS.length} pack links
          </summary>
          <nav className="grid gap-x-6 gap-y-1 pb-4 text-sm sm:grid-cols-2 lg:grid-cols-3" aria-label="All free lesson packs">
            {FREE_LESSON_PACKS.map((pack) => (
              <Link key={pack.slug} href={`/free-resources/${pack.slug}`} className="py-1 text-[#405b35] hover:underline">
                {pack.title}
              </Link>
            ))}
          </nav>
        </details>
      </div>
    </section>
  );
}
