import {
  catalogueResources, collectionPath, getCollectionResources, levelPath, plannedResourceMetadata,
  type CatalogueResource, type Collection,
} from "./index";

export type LibraryCollection = Exclude<Collection, "lesson-packs">;
export type LibraryQuery = Record<string, string | string[] | undefined>;

export function isLibraryCollection(slug: string): slug is LibraryCollection {
  return slug === "spelling" || slug === "guided-writing" || slug === "blank-writing" || slug === "reading";
}

export function parseLevel(segment: string) {
  return /^level-[1-6]$/.test(segment) ? Number(segment.at(-1)) : null;
}

export function resourceLabel(resource: CatalogueResource) {
  const genre = resource.details.textType;
  return genre ? `${resource.title} (${genre === "Nonfiction" ? "Non-fiction" : genre.toLowerCase()})` : resource.title;
}

export function previewUrl(resource: CatalogueResource, width: 320 | 864) {
  if (resource.collection === "lesson-packs") return undefined;
  return `/resources/catalogue-preview/v1/${resource.id.toLowerCase()}-${width}.webp`;
}

export function listingResources(collection: LibraryCollection, level: number) {
  return getCollectionResources(collection, level).filter((resource) =>
    resource.kind !== "answer-key" && resource.kind !== "level-collection"
  );
}

const normalize = (value: string) => value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
  .replace(/non[- ]fiction/g, "nonfiction").replace(/[^a-z0-9]+/g, " ").trim();

const index = new Map(catalogueResources.map((resource) => {
  const title = normalize(resource.title);
  const details = resource.details;
  const search = normalize([
    resourceLabel(resource), resource.collection, resource.level && `level ${resource.level}`,
    resource.week && `week ${resource.week}`, details.category, details.pattern, details.words?.join(" "),
    details.skill, details.phase, details.grammar, details.topicVocabulary, details.suitableReading,
    plannedResourceMetadata(resource)?.description,
  ].filter(Boolean).join(" "));
  return [resource.id, { title, search }];
}));

export function searchResources(resources: readonly CatalogueResource[], query: string) {
  const tokens = normalize(query).split(" ").filter(Boolean);
  if (!tokens.length) return [...resources];
  const phrase = tokens.join(" ");
  return resources.flatMap((resource) => {
    const entry = index.get(resource.id);
    if (!entry || !tokens.every((token) => entry.search.includes(token))) return [];
    const score = entry.title === phrase ? 4 : entry.title.startsWith(phrase) ? 3 :
      entry.title.includes(phrase) ? 2 : entry.search.includes(phrase) ? 1 : 0;
    return [{ resource, score }];
  }).sort((a, b) => b.score - a.score).map(({ resource }) => resource);
}

export function field(params: LibraryQuery, key: string) {
  const value = params[key];
  return (typeof value === "string" ? value : value?.[0] ?? "").trim().slice(0, 120);
}

export function levelQuery(params: LibraryQuery, weekly: boolean) {
  const week = weekly ? field(params, "week") : "";
  const genre = field(params, "genre");
  return {
    q: field(params, "q"),
    week: /^(?:[1-9]|[1-3][0-9]|4[0-2])$/.test(week) ? week : "",
    genre: genre === "Fiction" || genre === "Nonfiction" || genre === "Any" ? genre : "",
    size: field(params, "size"),
    page: field(params, "page"),
  };
}

export function pageOf<T>(items: T[], filters: { size: string; page: string }, allowAll: boolean) {
  const size: 12 | 24 | "all" = filters.size === "24" ? 24 : filters.size === "all" && allowAll ? "all" : 12;
  const pages = size === "all" ? 1 : Math.max(1, Math.ceil(items.length / size));
  const page = /^[1-9][0-9]*$/.test(filters.page) ? Math.min(Number(filters.page), pages) : 1;
  return { size, page, pages, items: size === "all" ? items : items.slice((page - 1) * size, page * size) };
}

export function listUrl(path: string, values: Record<string, string | number>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value && !(key === "page" && Number(value) === 1) && !(key === "size" && Number(value) === 12)) {
      query.set(key, String(value));
    }
  }
  return query.size ? `${path}?${query}` : path;
}

export const libraryCollections = (["spelling", "guided-writing", "blank-writing", "reading"] as const);
export const collectionLevels = libraryCollections.flatMap((slug) =>
  Array.from({ length: 6 }, (_, i) => ({ slug, level: `level-${i + 1}`, path: levelPath(slug, i + 1) }))
);

export const libraryPagePaths = [
  ...libraryCollections.map(collectionPath),
  ...collectionLevels.map(({ path }) => path),
  ...catalogueResources.filter(({ collection }) => collection !== "lesson-packs").map(({ path }) => path),
];
