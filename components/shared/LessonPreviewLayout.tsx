"use client";

import type { ReactNode } from "react";
import PreviewDialog from "@/components/shared/PreviewDialog";
import { ResponsiveStorageImage } from "@/components/images/ResponsiveStorageImage";
import { resolveLessonImageUrl } from "@/lib/lessons/image";

export function LessonPreviewLayout({ titleId, title, subtitle, onClose, action, footer, children }: {
  titleId: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return <PreviewDialog titleId={titleId} onClose={onClose} className="w-[calc(100vw-2rem)] max-w-4xl p-4 sm:p-6">
    <div className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 break-words">
        <h3 id={titleId} className="text-xl font-semibold">{title}</h3>
        {subtitle && <p className="mt-1 text-sm text-[var(--color-text-muted)]">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {action}
        <button type="button" data-preview-close onClick={onClose} className="btn btn-secondary px-4 py-2">Close</button>
      </div>
    </div>
    <div className="min-h-0 overflow-y-auto overscroll-contain">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
    </div>
    {footer && <div className="mt-4 shrink-0">{footer}</div>}
  </PreviewDialog>;
}

export function LessonPreviewCard({ word, image, detail }: { word: string; image?: string | null; detail?: string }) {
  return <div className="rounded-lg border bg-[var(--color-bg-soft)] p-3">
    {image && image !== "/placeholder.png" && <div className="mb-3 aspect-video overflow-hidden rounded-md border bg-white">
      <ResponsiveStorageImage sizes="(max-width: 639px) 160px, 240px" widths={[160, 480]} loading="lazy"
        src={resolveLessonImageUrl(image)} alt={word || "Card image"} className="h-full w-full bg-white object-contain p-1"/>
    </div>}
    <div className="mb-2 text-sm font-medium">{word || "Card"}</div>
    {detail && <div className="text-xs text-[var(--color-text-muted)]">{detail}</div>}
  </div>;
}
