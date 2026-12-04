"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useBrandMenu } from "@/components/BrandMenuContext";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";
import { supabase } from "@/lib/supabase/client";
import { getProfileDisplayName } from "@/lib/auth/profile";

const groups = [
  { label: "Teaching Tools", links: [["Classroom Mode", "/flashcards/classroom"], ["Worksheets", "/worksheets"], ["Printables", "/printables"], ["Lesson Plans", "/lessons"]] },
  { label: "Free Resources", links: [["Free Lesson Packs", "/free-resources"], ["ESL Topics", "/topics"]] },
  { label: "Your workspace", links: [["My Uploads", "/creator"], ["Community", "/teacher/community"]] },
];

export default function BrandMenuDrawer() {
  const { isOpen, close } = useBrandMenu();
  const { user, profile } = useAuth();
  const { access } = useBillingAccess();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener("keydown", onKey); previousFocus?.focus(); };
  }, [isOpen, close]);
  const linkClass = "block rounded-xl px-3 py-3 text-sm font-semibold text-[#344735] hover:bg-[#edf3e9] focus-visible:outline-2 focus-visible:outline-[#285e3c]";
  return <>
    <div onClick={close} className={`fixed inset-0 z-[120] bg-black/40 ${isOpen ? "" : "pointer-events-none opacity-0"}`} />
    <aside ref={panelRef} id="brand-menu-drawer" role="dialog" aria-modal="true" aria-label="Classendo navigation" aria-hidden={!isOpen} inert={!isOpen} className={`fixed inset-y-0 left-0 z-[130] w-[min(88vw,400px)] overflow-y-auto bg-white shadow-xl transition-transform ${isOpen ? "translate-x-0" : "-translate-x-full"}`} onKeyDown={(event) => {
      if (event.key !== "Tab") return;
      const controls = panelRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary');
      if (!controls?.length) return;
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }}>
      <div className="flex items-center justify-between border-b border-[#e4e9df] px-5 py-3"><Link href="/" onClick={close} className="text-2xl font-extrabold text-blue-700">Classendo</Link><button ref={closeRef} type="button" onClick={close} aria-label="Close menu" className="grid h-11 w-11 place-items-center rounded-full hover:bg-[#edf3e9]"><X size={20} /></button></div>
      <nav aria-label="Main navigation" className="space-y-1 px-5 py-5">
        {user && <><p className="px-3 pb-2 text-xs text-[#667663]">{getProfileDisplayName(profile, user.email)} · {access?.accountPlan === "welcome_trial" ? `Premium trial · ${access.welcomeTrial.daysRemaining}d left` : access?.isPremium ? "Premium" : "Free"}</p><Link href="/dashboard" onClick={close} className={linkClass}>My Lessons</Link></>}
        <Link href="/flashcards" onClick={close} className={linkClass}>Build a Lesson</Link>
        <Link href="/games" onClick={close} className={linkClass}>Free Games</Link>
        {groups.map(group => <details key={group.label} className="group border-t border-[#edf0ea]"><summary className={`${linkClass} flex cursor-pointer justify-between`}>{group.label}<span aria-hidden="true">⌄</span></summary><div className="pb-2 pl-3">{group.links.map(([label, href]) => <Link key={href} href={href} onClick={close} className={linkClass}>{label}</Link>)}</div></details>)}
        <div className="border-t border-[#edf0ea] pt-2"><Link href="/upgrade" onClick={close} className={linkClass}>{user && access && !access.isPremium ? "Upgrade" : "Pricing"}</Link>
          {user ? <><Link href="/profile" onClick={close} className={linkClass}>Account</Link>{access?.isAdministrator && <Link href="/admin" onClick={close} className={linkClass}>Administrator Dashboard</Link>}<button type="button" className={linkClass} onClick={async () => { await supabase.auth.signOut(); close(); window.location.replace("/"); }}>Log out</button></> : <><Link href="/login" onClick={close} className={linkClass}>Log in</Link><Link href="/signup" onClick={close} className="mt-2 block rounded-full bg-[#285e3c] px-5 py-3 text-center text-sm font-semibold text-white">Sign up free</Link></>}
        </div>
      </nav>
    </aside>
  </>;
}
