"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronDown, Gamepad2, X } from "lucide-react";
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
  const pathname = usePathname();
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
      <div className="flex items-center justify-between border-b border-[#c8dbc2] bg-[#e2eedc] px-5 py-3"><Link href="/" onClick={close} className="text-2xl font-extrabold text-blue-700">Classendo</Link><button ref={closeRef} type="button" onClick={close} aria-label="Close menu" className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-[#285e3c]"><X size={20} /></button></div>
      <nav aria-label="Main navigation" className="space-y-1 px-5 py-5">
        {user && <><p className="px-3 pb-2 text-xs text-[#667663]">{getProfileDisplayName(profile, user.email)} · {access?.accountPlan === "welcome_trial" ? `Premium trial · ${access.welcomeTrial.daysRemaining}d left` : access?.isPremium ? "Premium" : "Free"}</p><Link href="/dashboard" onClick={close} aria-current={pathname === "/dashboard" ? "page" : undefined} className={`${linkClass} ${pathname === "/dashboard" ? "bg-[#edf3e9] text-[#285e3c]" : ""}`}>My Lessons</Link></>}
        <Link href="/flashcards" onClick={close} aria-current={pathname === "/flashcards" ? "page" : undefined} className="flex items-center gap-2 rounded-xl bg-[#285e3c] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1e4c30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c]"><BookOpen size={17} aria-hidden="true" />Build a Lesson</Link>
        <Link href="/games" onClick={close} aria-current={pathname === "/games" ? "page" : undefined} className="flex items-center gap-2 rounded-xl border border-[#c3d6bd] bg-[#f4f8f1] px-4 py-3 text-sm font-semibold text-[#285e3c] transition-colors hover:bg-[#e9f2e5] focus-visible:outline-2 focus-visible:outline-[#285e3c]"><Gamepad2 size={17} aria-hidden="true" />Free Games</Link>
        {groups.map(group => <details key={group.label} className="group border-t border-[#edf0ea]"><summary className={`${linkClass} flex cursor-pointer list-none justify-between [&::-webkit-details-marker]:hidden ${group.links.some(([, href]) => pathname === href || pathname.startsWith(`${href}/`)) ? "bg-[#edf3e9]" : ""}`}>{group.label}<ChevronDown size={17} aria-hidden="true" className="transition-transform group-open:rotate-180" /></summary><div className="pb-2 pl-3">{group.links.map(([label, href]) => <Link key={href} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined} className={`${linkClass} ${pathname === href ? "bg-[#edf3e9] text-[#285e3c]" : ""}`}>{label}</Link>)}</div></details>)}
        <div className="border-t border-[#edf0ea] pt-2"><Link href="/upgrade" onClick={close} aria-current={pathname === "/upgrade" ? "page" : undefined} className={`${user && access && !access.isPremium ? "block rounded-xl border border-[#ddc994] bg-[#fff4db] px-3 py-3 text-sm font-bold text-[#704c16] hover:bg-[#f8e9c4] focus-visible:outline-2 focus-visible:outline-[#285e3c]" : linkClass} ${pathname === "/upgrade" ? "ring-2 ring-inset ring-[#7fa36a]" : ""}`}>{user && access && !access.isPremium ? "Upgrade" : "Pricing"}</Link>
          {user ? <><Link href="/profile" onClick={close} className={linkClass}>Account</Link>{access?.isAdministrator && <Link href="/admin" onClick={close} className={linkClass}>Administrator Dashboard</Link>}<button type="button" className={linkClass} onClick={async () => { await supabase.auth.signOut(); close(); window.location.replace("/"); }}>Log out</button></> : <><Link href="/login" onClick={close} className={linkClass}>Log in</Link><Link href="/signup" onClick={close} className="mt-2 block rounded-full bg-[#285e3c] px-5 py-3 text-center text-sm font-semibold text-white">Sign up free</Link></>}
        </div>
      </nav>
    </aside>
  </>;
}
