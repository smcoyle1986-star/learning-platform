"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import ResourceFavourite from "./ResourceFavourite";
import { resourceLibraryEnabled } from "@/lib/free-resources/resource-catalogue/library-feature";

export default function LessonPackActivity({ resourceId, pdf }: { resourceId: string; pdf?: string | null }) {
  const { user } = useAuth();
  const enabled = resourceLibraryEnabled();
  useEffect(() => {
    if (!enabled || !user?.id || !pdf) return;
    const target = new URL(pdf, window.location.origin).href;
    function record(event: MouseEvent) {
      if (event.defaultPrevented || !(event.target instanceof Element) ||
          event.target.closest<HTMLAnchorElement>("a[download]")?.href !== target) return;
      void fetch("/api/resource-library/lesson-download", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resourceId }), keepalive: true,
      }).then(response => {
        if (response.ok) window.dispatchEvent(new CustomEvent("classendo-resource-download", { detail: resourceId }));
      }).catch(() => {});
    }
    document.addEventListener("click", record);
    return () => document.removeEventListener("click", record);
  }, [enabled, user?.id, pdf, resourceId]);
  return enabled ? <div className="mt-4"><ResourceFavourite resourceId={resourceId} /></div> : null;
}
