import type { NextConfig } from "next";

// Cache Components is turned off on purpose. Almost every CineMatch page depends
// on who is viewing it (privacy rules, ratings, follow state), so most routes
// are dynamic anyway. TMDB data is cached in our own database instead
// (see docs/ARCHITECTURE.md, "TMDB cache").
const nextConfig: NextConfig = {
  images: {
    // TMDB serves fixed sizes from its own CDN; see src/lib/image-loader.ts.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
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
  // Baseline security headers. A strict script CSP is left out because Next.js relies on
  // inline scripts; framing is blocked instead (clickjacking), plus the usual hardening.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com https://*.supabase.co",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  experimental: {
    serverActions: {
      // Avatar uploads go through a server action; allow ~2 MB files plus form overhead.
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;
