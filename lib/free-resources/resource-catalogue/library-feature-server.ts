import { resourceLibraryEnabled } from "./library-feature";

type ServerLibraryEnvironment = Record<string, string | undefined>;

export function resourceLibraryEnabledOnServer(env?: ServerLibraryEnvironment) {
  const config = env ?? {
    NEXT_PUBLIC_CLASSENDO_ENV: process.env.NEXT_PUBLIC_CLASSENDO_ENV,
    NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED: process.env.NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    CLASSENDO_ENV: process.env.CLASSENDO_ENV,
    RESOURCE_LIBRARY_ENABLED: process.env.RESOURCE_LIBRARY_ENABLED,
    VERCEL_ENV: process.env.VERCEL_ENV,
  };

  if (!resourceLibraryEnabled(config)) return false;
  if (config.NEXT_PUBLIC_CLASSENDO_ENV === "staging") return config.CLASSENDO_ENV === "staging";
  return config.VERCEL_ENV === "production" && config.RESOURCE_LIBRARY_ENABLED === "true";
}
