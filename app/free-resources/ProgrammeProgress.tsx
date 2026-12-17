import Link from "next/link";
import { levelPath } from "@/lib/free-resources/resource-catalogue";
import { weeklyProgress } from "@/lib/free-resources/resource-catalogue/activity";

export default function ProgrammeProgress({ collection, level, downloaded }: {
  collection: "spelling" | "guided-writing"; level: number; downloaded: Set<string>;
}) {
  const { count, total, next } = weeklyProgress(collection, level, downloaded);
  const label = `${count} of ${total} weekly packs downloaded`;
  return <section className="my-4 rounded-2xl border border-[#d1e0cc] bg-[#f5f9f3] p-4 text-[#36573b]">
    <Link className="font-semibold underline-offset-2 hover:underline" href={levelPath(collection, level)}>
      {collection === "spelling" ? "Spelling & Vocabulary" : "Guided English Writing"} · Level {level}
    </Link>
    <p className="mt-2 text-sm">{label}</p>
    <progress className="block h-3 w-full accent-[#729764]" value={count} max={total} aria-label={label} />
    {next && <Link className="mt-2 inline-block text-sm font-semibold underline" href={next.path}>
      {count === 0 ? "Start with" : "Next undownloaded pack"} · Week {next.week}
    </Link>}
  </section>;
}
