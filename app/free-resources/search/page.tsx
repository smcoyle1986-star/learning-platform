import type { Metadata } from "next";
import { LibraryResults } from "../CatalogueView";

export const metadata: Metadata = {
  title: "Search the teaching library",
  description: "Find Classendo lesson packs, writing worksheets, spelling packs and reading templates.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/free-resources/search" },
};

export default async function Page({ searchParams }: PageProps<"/free-resources/search">) {
  return <LibraryResults params={await searchParams} />;
}
