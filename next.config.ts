import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Auto-memoizes components and hooks so boards skip re-renders when their props have not changed.
  reactCompiler: true,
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
