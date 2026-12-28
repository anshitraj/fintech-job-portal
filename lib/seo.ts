import { siteOrigin } from "./emails.ts";
import type { Job } from "./types.ts";

export function pageMeta(path: string, title: string, description: string) {
  const origin = siteOrigin();
  return {
    title,
    description,
    ...(origin
      ? {
          alternates: { canonical: origin + path },
          openGraph: {
            title,
            description,
            url: origin + path,
            siteName: "fintech.jobs",
            type: "website" as const,
            images: [origin + "/brand.png"],
          },
        }
      : {}),
  };
}
// App Router pages receive the encoded segment. Route handlers already decode theirs.
export function pageSegment(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return "";
  }
}
export const jobPath = (id: string) => "/jobs/" + encodeURIComponent(id);
export const companyPath = (name: string) => "/companies/" + encodeURIComponent(name);
export const safeJson = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c");

export function jobSchema(j: Job & { description: string; expires?: number | null }) {
  // Only include job markup where the active listing has the required evidence.
  if (
    !j.posted ||
    j.posted > Date.now() ||
    !j.description?.trim() ||
    !j.region ||
    !j.location ||
    /;|\||\b(?:worldwide|global|EMEA|APAC)\b/i.test(j.location) ||
    (j.expires && j.expires <= Date.now())
  )
    return;
  const remote = j.mode === "Remote";
  // A remote tag alone doesn't tell us who is eligible.
  if (remote && !j.location.toLowerCase().includes(j.region.toLowerCase())) return;
  const country = { "@type": "Country", name: j.region };
  const employment = {
    "Full-time": "FULL_TIME",
    "Part-time": "PART_TIME",
    Internship: "INTERN",
    Contract: "CONTRACTOR",
  }[j.type];
  const description = j.description
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "<br>");
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: j.title,
    description: "<p>" + description + "</p>",
    datePosted: new Date(j.posted).toISOString(),
    hiringOrganization: { "@type": "Organization", name: j.company },
    employmentType: employment,
    validThrough: j.expires ? new Date(j.expires).toISOString() : undefined,
    ...(remote
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: country }
      : {
          jobLocation: {
            "@type": "Place",
            name: j.location,
            address: { "@type": "PostalAddress", addressCountry: j.region },
          },
        }),
  };
}
