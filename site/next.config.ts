import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // The page is plain files. The API stays in ../api and is deployed beside them.
  output: dev ? undefined : "export",
  // In development, borrow the API from "npm run dev" in the project root.
  rewrites: dev ? async () => [{ source: "/api/:path*", destination: "http://localhost:3210/api/:path*" }] : undefined,
  turbopack: {
    root: import.meta.dirname,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
