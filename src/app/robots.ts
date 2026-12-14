import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/dashboard/", "/komunitas/", "/files/", "/bookmark/", "/history/", "/setting/"],
      },
    ],
    sitemap: "https://ryukomik.com/sitemap.xml",
  };
}
