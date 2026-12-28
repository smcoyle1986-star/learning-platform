"use client";

import { Eye, FileSpreadsheet, ExternalLink } from "lucide-react";
import ActionMenu from "@/components/dashboard/workspace/ActionMenu";
import type { SavedWorksheetRecord } from "@/lib/worksheets/types";

type Props = {
  worksheet: SavedWorksheetRecord;
  authorName?: string;
  isOwner: boolean;
  canAddToDashboard: boolean;
  onPreview: (worksheet: SavedWorksheetRecord) => void;
  onOpenWorksheet: (worksheet: SavedWorksheetRecord) => void;
  onAddToDashboard: (worksheet: SavedWorksheetRecord) => void;
};

export default function CommunityWorksheetCard({ worksheet, authorName, isOwner, canAddToDashboard, onPreview, onOpenWorksheet, onAddToDashboard }: Props) {
  const typeLabel = worksheet.worksheetType.replaceAll("-", " ");
  return <article className="flex min-w-0 flex-col rounded-xl border border-[#d7e2d2] bg-white p-3.5 shadow-sm">
    <button type="button" onClick={() => onPreview(worksheet)} aria-label={`Preview ${worksheet.name}`}
      className="relative mb-3 flex h-32 w-full items-center justify-center rounded-lg border border-[#dce6d8] bg-[#f8faf6]">
      <FileSpreadsheet size={32} className="text-[#50734e]" aria-hidden/>
      <span className="absolute bottom-2 right-2 text-xs text-[#5c6b5e]">{typeLabel}</span>
    </button>
    <div className="flex items-start gap-2">
      <button type="button" onClick={() => onPreview(worksheet)} className="min-w-0 flex-1 text-left text-base font-semibold text-[#304034] hover:underline">{worksheet.name}</button>
      <ActionMenu label={`More actions for ${worksheet.name}`} actions={[
        { label: "Preview worksheet", icon: Eye, onSelect: () => onPreview(worksheet) },
        { label: "Open worksheet", icon: ExternalLink, onSelect: () => onOpenWorksheet(worksheet) },
      ]}/>
    </div>
    <p className="mt-1 truncate text-xs text-[#5c6b5e]">By {authorName || worksheet.userId.slice(0, 8)}{isOwner ? " · Yours" : ""}</p>
    <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#5c6b5e]">{worksheet.draft.instructions || `${worksheet.cards.length}-card ${typeLabel} worksheet`}</p>
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
      <button type="button" disabled={!canAddToDashboard} onClick={() => onAddToDashboard(worksheet)}
        className="btn btn-primary px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-55">
        {!canAddToDashboard ? "Premium required" : isOwner ? "Open in My Page" : "Add to My Page"}
      </button>
      <span className="text-xs text-[#5c6b5e]">{(worksheet.downloadCount ?? 0).toLocaleString()} copies</span>
    </div>
  </article>;
}
