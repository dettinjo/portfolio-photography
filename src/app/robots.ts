// src/app/robots.ts
import { MetadataRoute } from "next";
import { AI_CRAWLERS } from "@/lib/ai-crawlers";

export default function robots(): MetadataRoute.Robots {
  const photographyDomain = process.env.NEXT_PUBLIC_PHOTOGRAPHY_DOMAIN || "";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // --- THIS IS THE FIX (PART 7) ---
        // Disallow all utility, auth, and approval paths
        disallow: [
          "/approve/",
          "/c/",
          "/de/c/",
          "/connect/",
          "/dashboard/",
          "/leave-a-review/",
          "/login/",
          "/register/",
        ],
      },
      {
        userAgent: [...AI_CRAWLERS],
        disallow: "/",
      },
    ],
    // The sitemap is on the main domain
    sitemap: photographyDomain ? [`https://${photographyDomain}/sitemap.xml`] : undefined,
  };
}
