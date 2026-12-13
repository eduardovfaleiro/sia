import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera .next/standalone: um server.js com só o necessário para rodar, usado pela imagem Docker.
  output: "standalone",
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
