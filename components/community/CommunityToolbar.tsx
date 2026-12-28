"use client";

import { Search } from "lucide-react";

type Props = {
  kind: "lesson_sets" | "worksheets";
  query: string;
  sort: "popular" | "newest";
  pageSize: number;
  totalCount: number | null;
  onQuery: (value: string) => void;
  onSort: (value: "popular" | "newest") => void;
  onPageSize: (value: number) => void;
};

export default function CommunityToolbar({ kind, query, sort, pageSize, totalCount, onQuery, onSort, onPageSize }: Props) {
  const field = "rounded-lg border border-[#d7e2d2] bg-white px-3 py-2 text-sm text-[#405342] focus-visible:outline-2 focus-visible:outline-[#628658]";
  return <div className="mb-3">
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative min-w-44 flex-1">
        <span className="sr-only">{kind === "lesson_sets" ? "Search lesson titles" : "Search worksheet titles"}</span>
        <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5c6b5e]"/>
        <input value={query} onChange={e => onQuery(e.target.value)} placeholder={kind === "lesson_sets" ? "Search lesson titles" : "Search worksheet titles"} className={field + " w-full pl-9"}/>
      </label>
      <label className="flex items-center gap-2 text-sm text-[#5c6b5e]">Sort
        <select value={sort} onChange={e => onSort(e.target.value as Props["sort"])} className={field}><option value="popular">Most popular</option><option value="newest">Newest</option></select>
      </label>
      <label className="flex items-center gap-2 text-sm text-[#5c6b5e]">Per page
        <select value={pageSize} onChange={e => onPageSize(Number(e.target.value))} className={field}>{[12,24,36].map(n => <option key={n} value={n}>{n}</option>)}</select>
      </label>
    </div>
    <div role="status" className="mt-3 text-sm text-[#5c6b5e]">{totalCount === null ? "Loading resource count…" : `${totalCount.toLocaleString()} ${kind === "lesson_sets" ? "card sets" : "worksheets"} available`}</div>
  </div>;
}
