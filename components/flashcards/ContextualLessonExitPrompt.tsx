"use client";

import Link from "next/link";
import GoogleOAuthButton from "@/components/auth/GoogleOAuthButton";
import LessonCardPreview from "@/components/flashcards/LessonCardPreview";
import type { LessonCard } from "@/lib/lessons/types";

export default function ContextualLessonExitPrompt({
  open, cards, registered, onClose, onSave, onDecline, onPrepareSignup, saveName,
  title = "Take this lesson with you",
  description = "Keep these cards ready to teach again. Save your lesson to reuse it across Classendo.",
}: {
  open: boolean; cards: LessonCard[]; registered: boolean; onClose: () => void;
  onSave?: () => void; onDecline?: () => void; onPrepareSignup?: () => boolean | void | Promise<boolean | void>;
  saveName?: string;
  title?: string; description?: string;
}) {
  if (!open || !cards.length) return null;
  if (registered) return <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/45 px-4 py-5" role="dialog" aria-modal="true" aria-labelledby="lesson-exit-title">
    <div className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-[#d9e2d0] bg-white p-6 shadow-[0_24px_70px_rgba(15,23,42,0.22)] sm:p-7">
      <h2 id="lesson-exit-title" className="pr-9 text-2xl font-semibold text-[#2f3a2f]">{title}</h2><p className="mt-3 text-sm leading-7 text-[#5f695e]">{description}</p>
      <LessonCardPreview cards={cards} />
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={onDecline ?? onClose} className="btn btn-secondary px-5 py-3">Leave without saving</button><button type="button" onClick={onSave} className="btn btn-primary px-5 py-3">Save this lesson</button></div>
    </div>
  </div>;
  const nextPath = "/flashcards?save_exit=1" + (saveName ? "&save_exit_name=" + encodeURIComponent(saveName) : "");
  return <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/45 px-4 py-5" role="dialog" aria-modal="true" aria-labelledby="lesson-exit-title">
    <div className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-[#d9e2d0] bg-white p-6 shadow-[0_24px_70px_rgba(15,23,42,0.22)] sm:p-7">
      <button type="button" onClick={onClose} className="absolute right-5 top-5 rounded-full border border-[#dfe5da] p-1.5 text-[#758071] hover:bg-[#f4f7f1]" aria-label="Close signup prompt">×</button>
      <p className="text-[0.68rem] font-bold uppercase tracking-[0.22em] text-[#6f895f]">Free account</p><h2 id="lesson-exit-title" className="mt-3 pr-8 text-2xl font-semibold text-[#2f3a2f]">{title}</h2><p className="mt-3 text-sm leading-7 text-[#5f695e]">{description}</p>
      <LessonCardPreview cards={cards} />
      <p className="mt-4 rounded-xl bg-[#f3f7f0] px-4 py-3 text-xs leading-5 text-[#657362]">Your complete lesson will be ready to save after you sign up or log in.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2"><GoogleOAuthButton nextPath={nextPath} guestExitContext className="sm:col-span-2" onStart={onPrepareSignup} /><Link href={`/signup?next=${encodeURIComponent(nextPath)}&from=guest-exit`} onClick={() => void onPrepareSignup?.()} className="btn btn-primary px-4 py-3 text-center text-sm">Create free account</Link><Link href={`/login?next=${encodeURIComponent(nextPath)}&from=guest-exit`} onClick={() => void onPrepareSignup?.()} className="btn btn-secondary px-4 py-3 text-center text-sm">Log in</Link></div>
      <button type="button" onClick={onClose} className="mt-3 w-full px-4 py-2 text-sm font-semibold text-[#6d7869] hover:text-[#3f4c3d]">Leave without saving</button>
    </div>
  </div>;
}
