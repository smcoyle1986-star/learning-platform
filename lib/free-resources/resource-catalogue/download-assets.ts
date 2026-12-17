import "server-only";

import catalogue from "./catalogue-downloads.json";

export const RESOURCE_DOWNLOAD_BUCKET = "resource-downloads";
export const DOWNLOAD_LINK_SECONDS = 60;

const assets: Readonly<Partial<Record<string, { objectKey: string; filename: string }>>> = catalogue;

export function getDownloadAsset(fileId: string) {
  // Keep catalogue delivery inactive outside the isolated staging environment.
  if (process.env.CLASSENDO_ENV !== "staging" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") !== "https://abtlfkrxdxbhgkjgqxiu.supabase.co") {
    return undefined;
  }

  return Object.hasOwn(assets, fileId) ? assets[fileId] : undefined;
}
