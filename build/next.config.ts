import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The Playwright run (playwright.config.ts) starts its own dev server next
  // to yours; a separate build folder is what lets both run at once
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
