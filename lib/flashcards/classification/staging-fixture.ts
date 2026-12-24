import type { WordType } from "@/lib/flashcards/types";

// Existing staging-only transport records predate the reviewed classification.
// These mappings do not create duplicate vocabulary records or alter lesson IDs.
const stagingNounIds: Record<string, string> = {
  "52207826-34c9-4142-a6f9-aa25e8844a18": "a0000000-0000-4000-8000-000000000001", // car
  "51fe7d20-d72f-4c2d-8f56-68069106c92c": "a0000000-0000-4000-8000-000000000002", // bus
  "6ed4d6ee-ddb0-448c-86d5-497191ce28dd": "a0000000-0000-4000-8000-000000000003", // truck
  "1b97aaaf-bfcf-431f-a907-6881fe239d80": "a0000000-0000-4000-8000-000000000004", // scooter
};
const canonicalNounIds = Object.fromEntries(Object.entries(stagingNounIds).map(([canonical, staging]) => [staging, canonical]));

export function isApprovedStagingFixture(environment: string | undefined, supabaseUrl: string | undefined) {
  return environment === "staging" && supabaseUrl === "https://abtlfkrxdxbhgkjgqxiu.supabase.co";
}
export function stagingClassificationId(type: WordType, id: string, enabled: boolean) {
  return enabled && type === "noun" ? stagingNounIds[id] ?? id : id;
}
export function canonicalClassificationId(type: WordType, id: string, enabled: boolean) {
  return enabled && type === "noun" ? canonicalNounIds[id] ?? id : id;
}
