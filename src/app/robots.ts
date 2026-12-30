import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/canonicalUrl";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/dashboard/",
          "/komunitas/",
          "/files/",
          "/bookmark/",
          "/history/",
          "/setting/",
          "/notifications/",
          "/social-settings/",
          "/social-controls/",
          "/social-moderation/",
          "/preview/",
          "/connections/",
          "/auth/",
          "/rewards/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
