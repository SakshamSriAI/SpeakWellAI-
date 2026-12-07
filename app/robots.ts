import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: [
          "/api/",
          "/auth/",
          "/login",
          "/signup",
          "/forgot-password",
          "/reset-password",
          "/onboarding",
          "/practice",
          "/progress",
          "/profile",
        ],
      },
    ],
    sitemap: "https://speak-well-ai.vercel.app/sitemap.xml",
  };
}
