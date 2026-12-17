export const resourceBrowserCookie = "classendo-resource-browser";

export function resourceLibraryEnabled() {
  return process.env.NEXT_PUBLIC_CLASSENDO_ENV === "staging" &&
    process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") === "https://abtlfkrxdxbhgkjgqxiu.supabase.co";
}

export function libraryJourney(resourceId: string, to: "signup" | "login" | "upgrade") {
  return `/api/resource-library/journey?${new URLSearchParams({ resource: resourceId, to })}`;
}
