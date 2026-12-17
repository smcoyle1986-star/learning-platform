import { notFound } from "next/navigation";
import { catalogueResources, getResourceByPath, plannedResourceMetadata } from "@/lib/free-resources/resource-catalogue";
import { isLibraryCollection, previewUrl } from "@/lib/free-resources/resource-catalogue/browse";
import ResourcePage from "../../../ResourcePage";

type Props = PageProps<"/free-resources/[slug]/[level]/[resource]">;

export function generateStaticParams() {
  return catalogueResources.flatMap((item) => isLibraryCollection(item.collection) && item.level
    ? [{ slug: item.collection, level: `level-${item.level}`, resource: item.slug }] : []);
}

async function findResource(params: Props["params"]) {
  const { slug, level, resource } = await params;
  return getResourceByPath(`/free-resources/${slug}/${level}/${resource}`);
}

export async function generateMetadata({ params }: Props) {
  const resource = await findResource(params);
  if (!resource) return {};
  const metadata = plannedResourceMetadata(resource);
  if (!metadata) return {};
  const { title, description, canonicalPath } = metadata;
  const image = previewUrl(resource, 864);
  return {
    title, description,
    alternates: { canonical: canonicalPath },
    openGraph: { title, description, url: canonicalPath, images: image ? [image] : [] },
  };
}

export default async function Page({ params }: Props) {
  const resource = await findResource(params);
  if (!resource) notFound();
  return <ResourcePage resource={resource} />;
}
