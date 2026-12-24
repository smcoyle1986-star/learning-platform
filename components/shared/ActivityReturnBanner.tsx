"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { setGameSource } from "@/lib/games/session";
import { clearActivityReturn, readActivityReturn, type LessonActivityReturn } from "@/lib/lessons/activity-return";

export default function ActivityReturnBanner() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [target, setTarget] = useState<LessonActivityReturn | null>(null);
  useEffect(() => {
    if (loading) return;
    const frame = requestAnimationFrame(() => setTarget(readActivityReturn(user?.id ?? 'guest')));
    return () => cancelAnimationFrame(frame);
  }, [loading, user?.id]);
  if (!target) return null;
  return <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6" role="status">
    <p className="text-sm font-semibold text-[#40533b]">Edit this lesson, then return to {target.label}.</p>
    <button type="button" className="btn btn-primary px-4 py-2 text-sm" onClick={() => {
      const current = readActivityReturn(user?.id ?? 'guest');
      if (!current || current.path !== target.path) { setTarget(null); return; }
      if (user && /^\/games\/[^/?]+/.test(current.path) && !current.path.startsWith("/games/topics") && !current.path.startsWith("/games/custom")) setGameSource("tray");
      clearActivityReturn(); router.push(current.path);
    }}>Return to {target.label}</button>
  </div>;
}
