import { FREE_LESSON_PACKS } from "../catalog";
import production from "./production.json";
import { resourceCopy } from "./resource-copy";

const root = "/free-resources";

export const resourceCollections = [
  { id: "lesson-packs", title: "ESL Lesson Packs", hasLevels: false },
  { id: "spelling", title: "Spelling & Vocabulary", hasLevels: true },
  { id: "guided-writing", title: "Guided English Writing", hasLevels: true },
  { id: "blank-writing", title: "Blank Writing Templates", hasLevels: true },
  { id: "reading", title: "Reading Comprehension", hasLevels: true },
] as const;

export type Collection = (typeof resourceCollections)[number]["id"];
export type DownloadFormat = "pdf" | "docx";

type DownloadVariant = {
  id: string;
  title: string;
  pages?: number;
  formats: readonly DownloadFormat[];
};

type CollectionResource = {
  id: string;
  collection: Collection;
  slug: string;
  title: string;
  kind: "lesson-pack" | "weekly-pack" | "template" | "answer-key" | "level-collection";
  level?: number;
  week?: number;
  sourceTemplateId?: string;
  details: {
    category?: string;
    pattern?: string | null;
    words?: readonly string[];
    phase?: string;
    grammar?: string;
    target?: string;
    topicVocabulary?: string;
    skill?: string;
    textType?: string | null;
    suitableReading?: string;
    instructions?: string;
    cardCount?: number;
  };
  variants: readonly DownloadVariant[];
};

export type CatalogueResource = CollectionResource & { path: string };

const lessonPacks: CollectionResource[] = FREE_LESSON_PACKS.map((pack) => ({
  id: pack.slug,
  collection: "lesson-packs",
  slug: pack.slug,
  title: pack.title,
  kind: "lesson-pack",
  details: { category: pack.type, cardCount: pack.cardCount, words: pack.terms },
  variants: [{ id: "complete", title: "Lesson pack", formats: ["pdf"] }],
}));

export function collectionPath(collection: Collection) {
  return `${root}/${collection}`;
}

export function levelPath(collection: Exclude<Collection, "lesson-packs">, level: number) {
  return `${collectionPath(collection)}/level-${level}`;
}

function resourcePath(resource: CollectionResource) {
  if (resource.collection === "lesson-packs") return `${root}/${resource.slug}`;
  if (resource.level === undefined) return `${collectionPath(resource.collection)}/${resource.slug}`;
  return `${levelPath(resource.collection, resource.level)}/${resource.slug}`;
}

// The importer verifies the JSON against the approved files and source metadata.
const productionResources = production.resources as CollectionResource[];
export const catalogueResources: readonly CatalogueResource[] = [...lessonPacks, ...productionResources]
  .map((resource) => ({ ...resource, path: resourcePath(resource) }));

const byId = new Map(catalogueResources.map((resource) => [resource.id, resource]));

export function getResource(id: string) {
  return byId.get(id);
}

export function getCollectionResources(collection: Collection, level?: number) {
  return catalogueResources.filter((resource) =>
    resource.collection === collection && (level === undefined || resource.level === level)
  );
}

export function downloadId(resource: CatalogueResource, variant: DownloadVariant, format: DownloadFormat) {
  return `${resource.id}/${variant.id}/${format}`;
}

export function getCollectionLevels(collection: Collection) {
  const levels = getCollectionResources(collection).flatMap((item) =>
    item.level === undefined ? [] : [item.level]
  );
  return [...new Set(levels)].sort((a, b) => a - b);
}

export function getResourceByPath(path: string) {
  return catalogueResources.find((resource) => resource.path === path);
}

export function existingLessonPackDownload(resource: CatalogueResource) {
  if (resource.collection === "lesson-packs") return `${root}/${resource.slug}.pdf`;
}

export function plannedResourceMetadata(resource: CatalogueResource) {
  const collection = resourceCollections.find((item) => item.id === resource.collection);
  const level = `Level ${resource.level}`;
  const week = resource.week === undefined ? "" : `, Week ${resource.week}`;
  const textType = resource.details.textType;
  const edition = textType ? ` (${textType === "Nonfiction" ? "Non-fiction" : textType})` : "";
  const copy = resourceCopy(resource);
  if (!copy) return undefined;
  const description = resource.collection === "guided-writing" && resource.week
    ? `${copy.paragraphs[0].split(/(?<=\.) /)[0]} Level ${resource.level} guided writing worksheets.`
    : copy.paragraphs[0];
  return {
    title: `${resource.title}${edition} | ${collection?.title} ${level}${week}`,
    description,
    canonicalPath: resource.path,
  };
}
