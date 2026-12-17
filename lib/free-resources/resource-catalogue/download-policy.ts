import { downloadId, type CatalogueResource, type DownloadFormat } from "./index";

export type DownloadAudience = "guest" | "registered" | "premium";

export type DownloadPolicy = {
  freeWordThroughWeek: number;
  guestDailyLimit: number | null;
  minimumAudienceByFile?: Readonly<Partial<Record<string, DownloadAudience>>>;
};

export const initialDownloadPolicy: DownloadPolicy = {
  freeWordThroughWeek: 10,
  guestDailyLimit: null,
};

export function minimumDownloadAudience(
  resource: CatalogueResource,
  variantId: string,
  format: DownloadFormat,
  policy = initialDownloadPolicy,
): DownloadAudience | undefined {
  const variant = resource.variants.find((item) => item.id === variantId);
  if (!variant?.formats.includes(format)) return undefined;

  const override = policy.minimumAudienceByFile?.[downloadId(resource, variant, format)];
  if (override) return override;
  if (format === "pdf") return "guest";
  if (resource.collection === "guided-writing" && resource.kind === "level-collection") return "premium";
  if (
    (resource.collection === "spelling" || resource.collection === "guided-writing")
    && resource.week !== undefined
    && resource.week > policy.freeWordThroughWeek
  ) return "premium";
  return "guest";
}
