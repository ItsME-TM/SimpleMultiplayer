import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Auto-memoizes components and hooks so boards skip re-renders when their props have not changed.
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  // The service worker must never be cached, or phones keep an old copy after a deploy.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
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
