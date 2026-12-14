import { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import withBundleAnalyzer from "@next/bundle-analyzer";
import { withPayload } from "@payloadcms/next/withPayload";
import withSerwistInit from "@serwist/next";
import { randomUUID } from "crypto";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Service worker: built from src/app/sw.ts into public/sw.js (production only).
const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // New revision per build so the precached offline page is refreshed
  // Locale-prefixed paths are served without the i18n middleware (see
  // src/middleware.ts), so precaching them never sets the language cookie.
  additionalPrecacheEntries: ["/en/offline", "/de/offline"].map((url) => ({ url, revision: randomUUID() })),
  disable: process.env.NODE_ENV !== "production",
});

const bundleAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/** @type {import('next').NextConfig} */
const nextConfig: NextConfig = {
  output: "standalone",
  // drizzle-kit is dynamically imported at runtime by @payloadcms/db-postgres
  // when push:true is set. It is not auto-traced, so we force-include it.
  outputFileTracingIncludes: {
    "**/*": ["./node_modules/drizzle-kit/**", "./node_modules/esbuild/**"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "placehold.co", pathname: "/**" },
      { protocol: "https", hostname: "cms.joeldettinger.de", pathname: "/**" },
    ],
  },
  async redirects() {
    return [
      // no external redirect needed — /admin is served by Payload embedded in this app
    ];
  },
  async headers() {
    const noIndexPaths = [
      "/imprint",
      "/:locale(en|de)/imprint",
      "/privacy_policy",
      "/:locale(en|de)/privacy_policy",
      "/studio/:path*",
      "/c/:path*",
      "/:locale(en|de)/c/:path*",
      "/s/:path*",
      "/:locale(en|de)/s/:path*",
      "/approve/:path*",
      "/:locale(en|de)/approve/:path*",
      "/connect/:path*",
      "/:locale(en|de)/connect/:path*",
      "/dashboard/:path*",
      "/:locale(en|de)/dashboard/:path*",
      "/admin/:path*",
    ];

    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      ...noIndexPaths.map((source) => ({
        source,
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
        ],
      })),
    ];
  },
};

export default withPayload(bundleAnalyzer(withNextIntl(withSerwist(nextConfig))));
