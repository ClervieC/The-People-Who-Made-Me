import type { NextConfig } from "next";

const storageUrl = process.env.SUPABASE_PUBLIC_URL || process.env.SUPABASE_URL;
const storage = storageUrl ? new URL(storageUrl).origin : "";
const drand = "https://api.drand.sh https://api2.drand.sh https://api3.drand.sh https://drand.cloudflare.com";
const dev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  // Next.js needs inline scripts; the photo converter needs WebAssembly.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "worker-src 'self' blob:",
  `connect-src 'self' ${storage} ${drand}`,
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // Vercel packages the app itself; the Docker image needs the standalone build.
  output: process.env.VERCEL ? undefined : "standalone",
  poweredByHeader: false,
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Strict-Transport-Security", value: "max-age=63072000" },
      ],
    },
  ],
};

export default nextConfig;
