import { BookOpen, ClipboardList, FileImage, GraduationCap, Images, MessagesSquare, PanelsTopLeft } from "lucide-react";

const icons = {
  "/flashcards/classroom": GraduationCap,
  "/worksheets": ClipboardList,
  "/printables": FileImage,
  "/lessons": BookOpen,
  "/creator": Images,
  "/teacher/community": MessagesSquare,
  "/topics": PanelsTopLeft,
};

export default function NavigationMoreIcon({ href }: { href: string }) {
  const Icon = icons[href as keyof typeof icons];
  if (!Icon) return null;
  return <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#d7e4d2] bg-[#edf5e9] text-[#42633a]"><Icon size={17} strokeWidth={1.9} /></span>;
}
