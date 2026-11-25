import type { NextConfig } from "next";

// Cache Components is turned off on purpose. Almost every CineMatch page depends
// on who is viewing it (privacy rules, ratings, follow state), so most routes
// are dynamic anyway. TMDB data is cached in our own database instead
// (see docs/ARCHITECTURE.md, "TMDB cache").
const nextConfig: NextConfig = {
  images: {
    // Posters, backdrops and headshots come straight from TMDB's image CDN.
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" },
      // Uploaded avatars live in Supabase Storage (public bucket).
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // Avatar uploads go through a server action; allow ~2 MB files plus form overhead.
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;
