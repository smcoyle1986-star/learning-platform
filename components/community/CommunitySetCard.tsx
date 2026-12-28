"use client";

import { Eye, Flag, Image as ImageIcon, Layers } from "lucide-react";
import ActionMenu from "@/components/dashboard/workspace/ActionMenu";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import type { CommunityLessonSet } from "@/lib/community/types";

type Props = {
  setItem: CommunityLessonSet;
  selected?: boolean;
  authorName?: string;
  previewImage?: string;
  isOwner: boolean;
  canAddToDashboard: boolean;
  onSelect: (setItem: CommunityLessonSet) => void;
  onPreview: (setItem: CommunityLessonSet) => void;
  onAddToDashboard: (setItem: CommunityLessonSet) => void;
  onReport: (setItem: CommunityLessonSet) => void;
};

export default function CommunitySetCard({ setItem, selected = false, authorName, previewImage, isOwner, canAddToDashboard, onSelect, onPreview, onAddToDashboard, onReport }: Props) {
  return <article className={`flex min-w-0 flex-col rounded-xl border bg-white p-3.5 shadow-sm ${selected ? "border-[#8eaf83]" : "border-[#d7e2d2]"}`}>
    <button type="button" onClick={() => onPreview(setItem)} aria-label={`Preview ${setItem.name}`}
      className="mb-3 flex h-32 w-full items-center justify-center overflow-hidden rounded-lg border border-[#dce6d8] bg-[#f8faf6] focus-visible:outline-2 focus-visible:outline-[#628658]">
      {previewImage ? <ResponsiveStorageImage src={previewImage} alt="" sizes="(min-width: 1500px) 290px, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 95vw" widths={[160, 320, 480]} loading="lazy" className="h-full w-full object-contain p-2"/> : <ImageIcon size={28} className="text-[#789173]" aria-hidden/>}
    </button>
    <div className="flex items-start gap-2">
      <button type="button" onClick={() => onPreview(setItem)} className="min-w-0 flex-1 text-left text-base font-semibold text-[#304034] hover:underline">{setItem.name}</button>
      <ActionMenu label={`More actions for ${setItem.name}`} actions={[
        { label: "Preview set", icon: Eye, onSelect: () => onPreview(setItem) },
        { label: "Use in Lesson Tray", icon: Layers, onSelect: () => onSelect(setItem) },
        ...(!isOwner ? [{ label: "Report set", icon: Flag, onSelect: () => onReport(setItem) }] : []),
      ]}/>
    </div>
    <p className="mt-1 truncate text-xs text-[#5c6b5e]">By {authorName || setItem.user_id?.slice(0, 8)}{isOwner ? " · Yours" : ""}</p>
    {Boolean(setItem.tags?.length) && <p className="mt-1 text-xs text-[#5c6b5e]">{(setItem.tags ?? []).slice(0, 2).join(" · ")}</p>}
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
      <button type="button" disabled={!canAddToDashboard} onClick={() => onAddToDashboard(setItem)}
        className="btn btn-primary px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-55">
        {!canAddToDashboard ? "Premium required" : isOwner ? "Open in My Page" : "Add to My Page"}
      </button>
      <span className="text-xs text-[#5c6b5e]">{(setItem.download_count ?? 0).toLocaleString()} copies</span>
    </div>
  </article>;
}
