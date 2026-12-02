"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpenText, CircleDollarSign, LayoutDashboard, Library, Menu, Settings, Users, X } from "lucide-react";

const groups = [
  { title: "Business analytics", items: [
    { label: "Overview", href: "/admin", icon: LayoutDashboard },
    { label: "Acquisition", href: "/admin/acquisition", icon: BarChart3 },
    { label: "Product Use", href: "/admin/product-use", icon: BarChart3 },
    { label: "Resources", href: "/admin/resources", icon: Library },
    { label: "Revenue", href: "/admin/revenue", icon: CircleDollarSign },
  ] },
  { title: "Management", items: [
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Operations", href: "/admin/operations", icon: Settings },
  ] },
] as const;
const operationRoutes = ["/admin/feedback", "/admin/community", "/admin/content", "/admin/activity", "/admin/settings", "/admin/security"];
export function AdminNavigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return <nav aria-label="Administrator navigation">
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="admin-navigation-links" className="flex w-full items-center justify-between rounded-xl border border-[#dce4d7] px-4 py-3 text-sm font-semibold text-[#47633c] lg:hidden">
      <span>Administration menu</span>{open ? <X aria-hidden="true" size={18} /> : <Menu aria-hidden="true" size={18} />}
    </button>
    <div id="admin-navigation-links" className={`${open ? "block" : "hidden"} lg:block`}>
      {groups.map(group => <section key={group.title} className="mt-5 first:mt-4 lg:first:mt-0">
        <p className="px-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-[#899287]">{group.title}</p>
        <ul className="mt-2 space-y-1">{group.items.map(item => {
          const active = item.href === "/admin" ? pathname === item.href : pathname.startsWith(item.href) || (item.href === "/admin/operations" && operationRoutes.some(route => pathname.startsWith(route))) || (item.href === "/admin/revenue" && pathname.startsWith("/admin/subscriptions")) || (item.href === "/admin/product-use" && ["/admin/analytics", "/admin/free-analytics"].some(route => pathname.startsWith(route)));
          const Icon = item.icon;
          return <li key={item.href}><Link onClick={() => setOpen(false)} href={item.href} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-[#e7f0e0] text-[#47633c]" : "text-[#677167] hover:bg-[#f0f3ed]"}`}><Icon aria-hidden="true" size={18} />{item.label}</Link></li>;
        })}</ul>
      </section>)}
      <Link href="/" className="mt-5 flex items-center gap-3 border-t border-[#e2e6df] px-3 py-4 text-sm font-semibold text-[#677167]"><BookOpenText aria-hidden="true" size={18} />Back to Classendo</Link>
    </div>
  </nav>;
}
