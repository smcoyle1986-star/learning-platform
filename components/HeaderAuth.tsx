"use client";

import Link from "next/link";
import { ChevronDown, LogOut, Settings, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { getProfileDisplayName } from "@/lib/auth/profile";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";

export default function HeaderAuth() {
  const { user, profile, loading } = useAuth();
  const { access } = useBillingAccess();
  if (loading) return <div className="w-32" />;
  if (!user) return <div className="flex items-center gap-2"><Link href="/login" className="rounded-xl px-2 py-2 text-sm font-semibold text-[#344735] transition-colors hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-[#285e3c]">Log in</Link><Link href="/signup" className="whitespace-nowrap rounded-xl border border-[#285e3c] bg-white px-3 py-2 text-sm font-bold text-[#285e3c] shadow-sm transition-colors hover:bg-[#f4f8ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c]">Sign up free</Link></div>;
  const plan = access?.accountPlan === "welcome_trial" ? `Premium trial · ${access.welcomeTrial.daysRemaining}d` : access?.isPremium ? "Premium" : "Free";
  const name = getProfileDisplayName(profile, user.email);
  const menuItem = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#344735] transition-colors hover:bg-[#edf3e9] focus-visible:outline-2 focus-visible:outline-[#285e3c]";
  return <div className="flex items-center gap-2">
    {access && !access.isPremium && <Link href="/upgrade" className="whitespace-nowrap rounded-xl border border-[#ddc994] bg-[#fff4db] px-3 py-2 text-sm font-bold text-[#704c16] transition-colors hover:bg-[#f8e9c4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c]">Upgrade</Link>}
    <details className="group relative"><summary className="flex max-w-40 cursor-pointer list-none items-center gap-2 rounded-full border border-[#c5d9bf] bg-white/80 py-1 pl-1 pr-2 text-sm font-semibold text-[#344735] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c] [&::-webkit-details-marker]:hidden"><span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#d9ead3] text-[#285e3c]">{name.trim().charAt(0).toUpperCase() || "?"}</span><span className="truncate">{name}</span><ChevronDown aria-hidden="true" size={15} className="shrink-0 transition-transform group-open:rotate-180" /></summary>
      <div className="absolute right-0 top-full z-[70] w-56 pt-2"><div className="rounded-2xl border border-[#dbe7d7] bg-[#fffefa] p-2 shadow-[0_14px_35px_rgba(38,67,43,0.16)]"><p className="px-3 py-2 text-xs font-semibold text-[#60725b]">{plan}</p><Link href="/profile" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className={menuItem}><Settings size={17} aria-hidden="true" />Account</Link>{access?.isAdministrator && <Link href="/admin" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className={menuItem}><ShieldCheck size={17} aria-hidden="true" />Administrator Dashboard</Link>}<button type="button" className={menuItem} onClick={async () => { await supabase.auth.signOut(); window.location.replace("/"); }}><LogOut size={17} aria-hidden="true" />Sign out</button></div></div>
    </details>
  </div>;
}
