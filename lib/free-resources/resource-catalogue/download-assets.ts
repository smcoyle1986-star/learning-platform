import "server-only";

import catalogue from "./catalogue-downloads.json";
import { resourceLibraryEnabledOnServer } from "./library-feature-server";

export const RESOURCE_DOWNLOAD_BUCKET = "resource-downloads";
export const DOWNLOAD_LINK_SECONDS = 60;

const assets: Readonly<Partial<Record<string, { objectKey: string; filename: string }>>> = catalogue;

export function getDownloadAsset(fileId: string) {
  if (!resourceLibraryEnabledOnServer()) return undefined;

  return Object.hasOwn(assets, fileId) ? assets[fileId] : undefined;
}
