import type { NextConfig } from "next";

/**
 * `STATIC_EXPORT=1` builds the demo as static files for GitHub Pages: no server, so no /api
 * routes (the client falls back to the demo host when they are missing). `PAGES_BASE_PATH` is
 * the site's path, e.g. `/talespec`. See .github/workflows/pages.yml.
 */
const staticExport: NextConfig =
  process.env.STATIC_EXPORT === "1"
    ? {
        output: "export",
        basePath: process.env.PAGES_BASE_PATH || undefined,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {};

const nextConfig: NextConfig = {
  // The facilitator reads its method from .github/skills at runtime; ship those files with the route.
  outputFileTracingIncludes: {
    "/api/facilitate": ["./.github/skills/**/*"],
  },
  ...staticExport,
};

export default nextConfig;
