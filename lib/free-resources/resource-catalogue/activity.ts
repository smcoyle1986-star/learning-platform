import { getCollectionResources, getResource, type CatalogueResource } from "./index";

export type Download = { resource_id: string; file_id: string; requested_at: string };
export type ResourceActivity = { saved: Set<string>; downloaded: Set<string>; history: Download[] };

export function wholeResourceDownloaded(row: Download) {
  const resource = getResource(row.resource_id);
  return resource?.kind !== "weekly-pack" || row.file_id.split("/")[1] === "complete";
}

export function weeklyProgress(collection: "spelling" | "guided-writing", level: number, downloaded: Set<string>) {
  const packs = getCollectionResources(collection, level)
    .filter(resource => resource.kind === "weekly-pack")
    .sort((a, b) => Number(a.week) - Number(b.week));
  return {
    total: packs.length,
    count: packs.filter(resource => downloaded.has(resource.id)).length,
    next: packs.find(resource => !downloaded.has(resource.id)),
  };
}

export function matchesActivity(resource: CatalogueResource, activity: ResourceActivity | null, filter: string) {
  if (!activity) return true;
  if (filter === "favourites") return activity.saved.has(resource.id);
  if (filter === "downloaded") return activity.downloaded.has(resource.id);
  if (filter === "undownloaded") return !activity.downloaded.has(resource.id);
  return true;
}
