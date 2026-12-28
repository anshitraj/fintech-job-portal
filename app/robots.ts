import type { MetadataRoute } from "next";
import { siteOrigin } from "../lib/emails.ts";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  if (!origin || !origin.startsWith("https://"))
    return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/dashboard",
        "/studio",
        "/portfolio",
        "/work/",
        "/onboarding",
        "/signin",
        "/signup",
        "/reset-password",
      ],
    },
    sitemap: origin + "/sitemap.xml",
  };
}
