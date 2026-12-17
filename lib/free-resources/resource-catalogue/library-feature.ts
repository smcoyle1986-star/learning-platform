export const resourceBrowserCookie = "classendo-resource-browser";

type LibraryEnvironment = Record<string, string | undefined>;

const STAGING_SUPABASE_URL = "https://abtlfkrxdxbhgkjgqxiu.supabase.co";
const PRODUCTION_SUPABASE_URL = "https://tsccyjrniiamnwgrtvpw.supabase.co";

export function resourceLibraryEnabled(env?: LibraryEnvironment) {
  const config = env ?? {
    NEXT_PUBLIC_CLASSENDO_ENV: process.env.NEXT_PUBLIC_CLASSENDO_ENV,
    NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED: process.env.NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  };
  const supabaseUrl = config.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const staging = config.NEXT_PUBLIC_CLASSENDO_ENV === "staging" && supabaseUrl === STAGING_SUPABASE_URL;
  const production = config.NEXT_PUBLIC_CLASSENDO_ENV === "production" &&
    config.NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED === "true" &&
    supabaseUrl === PRODUCTION_SUPABASE_URL;

  return staging || production;
}

export function libraryJourney(resourceId: string, to: "signup" | "login" | "upgrade") {
  return `/api/resource-library/journey?${new URLSearchParams({ resource: resourceId, to })}`;
}
