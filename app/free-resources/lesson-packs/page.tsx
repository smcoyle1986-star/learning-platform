import { currentResourceActivity } from "@/lib/free-resources/resource-catalogue/activity-server";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import FreeLessonPackDirectory from "@/components/free-resources/FreeLessonPackDirectory";

export const metadata: Metadata = {
  title: "Free ESL Lesson Packs",
  description: "Find a free beginner ESL lesson pack by topic, vocabulary type or card format. Download 73 printable lesson packs without registering.",
  alternates: { canonical: "/free-resources/lesson-packs" },
};

export default async function LessonPacksPage({ searchParams }: PageProps<"/free-resources/lesson-packs">) {
  const activity = await currentResourceActivity();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 120) : "";
  return (
    <main className="min-h-screen bg-[#f7f6f2]">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <Link href="/free-resources" className="inline-flex items-center gap-2 font-semibold text-blue-800 hover:underline">
          <ArrowLeft size={17} aria-hidden="true" /> Free Resources
        </Link>
      </div>
      <FreeLessonPackDirectory key={query} headingLevel={1} initialQuery={query} activity={activity ? { saved: [...activity.saved], downloaded: [...activity.downloaded] } : undefined} />
    </main>
  );
}
