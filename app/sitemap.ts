import type { MetadataRoute } from "next";
import { siteOrigin } from "../lib/emails";
import { profiles } from "../lib/companies";
import { list } from "../lib/catalog";
import { jobPath, companyPath } from "../lib/seo";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  if (!origin) return [];
  const jobs = list();
  const companies = new Set([...profiles.keys(), ...jobs.map((j) => j.company)]);
  const paths = [
    "/",
    "/jobs",
    "/companies",
    "/results",
    "/pricing",
    ...[...companies].map(companyPath),
    ...jobs.map((j) => jobPath(j.id)),
  ];
  return paths.slice(0, 50000).map((path) => ({ url: origin + path }));
}
