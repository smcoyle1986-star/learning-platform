import type { NextConfig } from "next";
import { checkStagingWhenSelected, STAGING_SUPABASE_ORIGIN } from "./lib/staging/config";

const isStaging = checkStagingWhenSelected(process.env);

const chromiumRuntimeFiles = [
  "./node_modules/@sparticuz/chromium/bin/**/*",
  "./node_modules/@sparticuz/chromium/build/**/*",
  "./node_modules/@sparticuz/chromium/package.json",
];

const nextConfig: NextConfig = {
  async headers() {
    const previewHeaders = [{
      source: "/resources/catalogue-preview/v1/:asset",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }];
    if (!isStaging) return previewHeaders;
      const policy = [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com/gsi/client https://challenges.cloudflare.com/turnstile/",
        "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
        `img-src 'self' data: blob: ${STAGING_SUPABASE_ORIGIN}`,
        `connect-src 'self' ${STAGING_SUPABASE_ORIGIN} wss://abtlfkrxdxbhgkjgqxiu.supabase.co https://accounts.google.com/gsi/ https://challenges.cloudflare.com/turnstile/`,
        "font-src 'self' data:", "frame-src https://accounts.google.com/gsi/ https://challenges.cloudflare.com", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
      ].join('; ');
      return [...previewHeaders, { source: '/:path*', headers: [{ key: 'Content-Security-Policy', value: policy }, { key: 'X-Robots-Tag', value: 'noindex' }] }];
  },
  // Allow the local desktop preview to hydrate when it is opened with either
  // localhost or 127.0.0.1. Without this, Next rejects the browser's chunk
  // requests from the alternate local origin and every client-side control
  // appears unresponsive.
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  serverExternalPackages: ["@sparticuz/chromium"],
  outputFileTracingIncludes: {
    "/api/worksheets/export-pdf": chromiumRuntimeFiles,
    "/api/printables/export-pdf": chromiumRuntimeFiles,
    "/api/lesson-plans/export-pdf": chromiumRuntimeFiles,
  },
};

export default nextConfig;
