import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components off: every page reads live on-chain/DB data; keep classic dynamic rendering.
  cacheComponents: false,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
