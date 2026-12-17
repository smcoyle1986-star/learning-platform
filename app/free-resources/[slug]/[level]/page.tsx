import { notFound } from "next/navigation";
import { isLibraryCollection, parseLevel } from "@/lib/free-resources/resource-catalogue/browse";
import { collectionListingMetadata, LevelCatalogue } from "../../CatalogueView";

type Props = PageProps<"/free-resources/[slug]/[level]">;

export async function generateMetadata({ params, searchParams }: Props) {
  const { slug, level } = await params;
  const number = parseLevel(level);
  if (!isLibraryCollection(slug) || !number) return {};
  return collectionListingMetadata(slug, number, await searchParams);
}

export default async function Page({ params, searchParams }: Props) {
  const { slug, level } = await params;
  const number = parseLevel(level);
  if (!isLibraryCollection(slug) || !number) notFound();
  return <LevelCatalogue id={slug} level={number} params={await searchParams} />;
}
