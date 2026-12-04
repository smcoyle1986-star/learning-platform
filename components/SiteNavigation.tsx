"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const groups = [
  { label: "Teaching Tools", links: [["Classroom Mode", "/flashcards/classroom"], ["Worksheets", "/worksheets"], ["Printables", "/printables"], ["Lesson Plans", "/lessons"]] },
  { label: "Free Resources", links: [["Free Lesson Packs", "/free-resources"], ["ESL Topics", "/topics"]] },
  { label: "Your Workspace", links: [["My Uploads", "/creator"], ["Community", "/teacher/community"]] },
];

export default function SiteNavigation() {
  const { user } = useAuth();
  const item = "rounded-lg px-2.5 py-2 text-sm font-semibold text-[#344735] hover:bg-[#edf3e9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c]";
  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-0.5 xl:flex">
      <Link href="/flashcards" className={item}>Build a Lesson</Link>
      <Link href="/games" className={item}>Free Games</Link>
      {groups.map((group) => (
        <details key={group.label} className="group relative">
          <summary className={`${item} flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}>{group.label}<ChevronDown aria-hidden="true" size={15} className="group-open:rotate-180" /></summary>
          <div className="absolute left-0 top-full z-[70] w-56 pt-2">
            <div className="rounded-2xl border border-[#e0e8dc] bg-white p-2 shadow-xl">
              {group.links.map(([label, href]) => <Link key={href} href={href} onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')} className="block rounded-xl px-3 py-3 text-sm font-medium text-[#344735] hover:bg-[#edf3e9] focus-visible:outline-2 focus-visible:outline-[#285e3c]">{label}</Link>)}
            </div>
          </div>
        </details>
      ))}
      {user && <Link href="/dashboard" className={item}>My Lessons</Link>}
      <Link href="/upgrade" className={item}>Pricing</Link>
    </nav>
  );
}
