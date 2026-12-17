"use client";

import { useClassAccess } from "./classes/ClassProgress";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function ResourceTabs() {
  const path = usePathname();
  const { premium, user, loading } = useClassAccess();
  return (
    <nav aria-label="Your teaching dashboard" className="mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pt-4 sm:px-6">
      {[["/dashboard", "My Lessons"], ["/dashboard/resources", "My Resources"], ["/dashboard/classes", "My Classes"]].map(([href, title]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className="rounded-full border border-[#c5d8c3] px-4 py-2 text-sm font-semibold text-[#36573b] hover:bg-[#eff6ed] aria-[current=page]:bg-[#e0eddd]">
          {title}{href === "/dashboard/classes" && user && !loading && !premium && <span className="ml-1.5 rounded-full bg-[#f8ebcc] px-1.5 py-0.5 text-[10px] text-[#624619]">Premium</span>}
        </Link>
      ))}
    </nav>
  );
}
