"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronDown, FileText, FolderHeart, Gamepad2, Globe2, Layers3, LayoutDashboard, Library, Printer, Upload, Users } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const groups = [
  { label: "Teaching Tools", icon: Layers3, links: [{ label: "Classroom Mode", href: "/flashcards/classroom", icon: BookOpen }, { label: "Worksheets", href: "/worksheets", icon: FileText }, { label: "Printables", href: "/printables", icon: Printer }, { label: "Lesson Plans", href: "/lessons", icon: Library }] },
  { label: "Free Resources", icon: FolderHeart, links: [{ label: "Free Lesson Packs", href: "/free-resources", icon: Library }, { label: "ESL Topics", href: "/topics", icon: Globe2 }] },
  { label: "Your Workspace", icon: LayoutDashboard, links: [{ label: "My Uploads", href: "/creator", icon: Upload }, { label: "Community", href: "/teacher/community", icon: Users }] },
];

export default function SiteNavigation() {
  const { user } = useAuth();
  const pathname = usePathname();
  const matches = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const item = "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-sm font-semibold text-[#354d3b] transition-colors hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c]";
  const active = "bg-white/75 text-[#235333] shadow-sm";
  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-1 min-[1320px]:flex">
      <Link href="/flashcards" aria-current={pathname === "/flashcards" ? "page" : undefined} className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#285e3c] px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1e4c30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c] aria-[current=page]:ring-2 aria-[current=page]:ring-[#285e3c] aria-[current=page]:ring-offset-2 aria-[current=page]:ring-offset-[#e2eedc]"><BookOpen size={16} aria-hidden="true" />Build a Lesson</Link>
      <Link href="/games" aria-current={matches("/games") ? "page" : undefined} className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#adc7a7] bg-[#f7faf2] px-3 text-sm font-semibold text-[#285e3c] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285e3c] aria-[current=page]:ring-2 aria-[current=page]:ring-[#5b8650] aria-[current=page]:ring-offset-2 aria-[current=page]:ring-offset-[#e2eedc]"><Gamepad2 size={16} aria-hidden="true" />Free Games</Link>
      {groups.map((group) => {
        const selected = group.links.some(({ href }) => matches(href));
        return <details key={group.label} className="group relative">
          <summary className={`${item} ${selected ? active : ""} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}><group.icon aria-hidden="true" size={15} className="hidden 2xl:block" />{group.label}<ChevronDown aria-hidden="true" size={15} className="transition-transform group-open:rotate-180" /></summary>
          <div className="absolute left-0 top-full z-[70] w-60 pt-2">
            <div className="rounded-2xl border border-[#dbe7d7] bg-[#fffefa] p-2 shadow-[0_14px_35px_rgba(38,67,43,0.16)]">
              {group.links.map(({ label, href, icon: Icon }) => <Link key={href} href={href} aria-current={matches(href) ? "page" : undefined} onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#344735] transition-colors hover:bg-[#edf3e9] focus-visible:outline-2 focus-visible:outline-[#285e3c] ${matches(href) ? "bg-[#edf3e9] font-semibold" : ""}`}><Icon aria-hidden="true" size={17} className="shrink-0 text-[#67865f]" />{label}</Link>)}
            </div>
          </div>
        </details>;
      })}
      {user && <Link href="/dashboard" aria-current={matches("/dashboard") ? "page" : undefined} className={`${item} ${matches("/dashboard") ? active : ""}`}>My Lessons</Link>}
      <Link href="/upgrade" aria-current={matches("/upgrade") ? "page" : undefined} className={`${item} ${matches("/upgrade") ? active : ""}`}>Pricing</Link>
    </nav>
  );
}
