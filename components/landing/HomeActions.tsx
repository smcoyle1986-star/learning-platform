"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useBillingAccess } from "@/lib/billing/useBillingAccess";

export function HeroActions() {
  const { user, loading } = useAuth();
  return <><div className="flex flex-wrap gap-3">
    <Link href={user ? "/dashboard" : "/flashcards"} className="btn btn-primary min-h-12 px-7 py-3.5">{user ? "My Lessons" : "Build a Lesson"}</Link>
    <Link href={user ? "/flashcards" : "/games"} className="btn btn-secondary min-h-12 border border-[#c8d5c5] bg-white px-7 py-3.5">{user ? "Build a Lesson" : "Play Free Games"}</Link>
  </div><p className="mt-4 text-sm leading-6 text-[#506451]">{!loading && user ? "Pick up where you left off or start a new lesson." : "No signup needed to build a six-card lesson or play games with ready-made topics."}</p></>;
}

export function PlanAction({ plan }: { plan: "guest" | "free" | "premium" }) {
  const { user } = useAuth();
  const { access } = useBillingAccess();
  if (plan === "guest") return <Link href="/games" className="font-semibold text-[#285e3c] underline underline-offset-4">Play free games →</Link>;
  if (plan === "free") return <Link href={user ? "/dashboard" : "/signup"} className="font-semibold text-[#285e3c] underline underline-offset-4">{user ? "Open My Lessons →" : "Sign up free →"}</Link>;
  return <Link href={access?.isPremium ? "/profile" : "/upgrade"} className="font-semibold text-[#285e3c] underline underline-offset-4">{access?.isPremium ? "Manage your account →" : "View Premium pricing →"}</Link>;
}

export function ClosingAction() {
  const { user } = useAuth();
  return <Link href={user ? "/dashboard" : "/signup"} className="btn btn-primary px-7 py-4">{user ? "Open My Lessons" : "Sign up free"}</Link>;
}
