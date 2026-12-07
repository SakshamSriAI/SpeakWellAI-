import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://speak-well-ai.vercel.app/",
      lastModified: new Date("2026-12-07"),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
