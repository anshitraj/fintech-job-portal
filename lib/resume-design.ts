import { orderedSections, type Resume, type Layout, type Section } from "./resume.ts";

export const formats = {
  classic: ["Classic", "Centered serif · fine rules"],
  technical: ["Technical", "Sans serif · skills first"],
  projects: ["Projects", "Serif · projects first"],
  compact: ["Compact", "Sans serif · tight spacing"],
} as const;
export type Format = keyof typeof formats;
export function formatOf(value: unknown): Format {
  return typeof value === "string" && Object.hasOwn(formats, value) ? (value as Format) : "classic";
}
export function showSummary(level: unknown, choice: unknown) {
  return typeof choice === "boolean" ? choice : level !== "student";
}
export function orderFor(layout: Layout, format: Format): Section[] {
  const priority: Section[] =
    layout === "education"
      ? ["summary", "education", "projects", "experience"]
      : format === "projects"
        ? ["summary", "projects", "experience"]
        : format === "technical"
          ? ["summary", "skills", "experience"]
          : ["summary", "experience"];
  return [...new Set([...priority, ...orderedSections(layout)])];
}

export function profileType(raw: string) {
  const url = URL.parse(raw.trim().replace(/^(?!https?:\/\/)/i, "https://"));
  if (!url || url.username || url.password || url.port || !/^https?:$/.test(url.protocol)) return;
  const site = url.hostname.replace(/^www\./, "");
  if (site === "github.com" && /^\/[a-z0-9-]+\/?$/i.test(url.pathname)) return "github";
  if (site === "linkedin.com" && /^\/in\/[^/]+\/?$/i.test(url.pathname)) return "linkedin";
}

// Older versions and imported files can store every profile in one field.
export function separateContacts(cv: Resume) {
  const result = { ...cv, github: cv.github || "", linkedin: cv.linkedin || "" };
  const rest: string[] = [];
  for (const link of cv.link.split(/\s*\|\s*/).filter(Boolean)) {
    const key = profileType(link);
    if (key && !result[key]) result[key] = link;
    else if (!key || result[key] !== link) rest.push(link);
  }
  result.link = rest.join(" | ");
  return result;
}
export function allLinks(cv: Resume) {
  return [
    ...new Set(
      [cv.github, cv.linkedin, ...cv.link.split(/\s*\|\s*/)].filter(Boolean).map((s) => s.trim()),
    ),
  ];
}
export function contactLines(cv: Resume) {
  const email = cv.email.trim();
  const phone = cv.phone.trim();
  const details = [
    [cv.location, ""],
    [email, /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(email) ? "mailto:" + email : ""],
    [phone, /^\+?[\d .()-]{7,25}$/.test(phone) ? "tel:" + phone.replace(/[^\d+]/g, "") : ""],
  ].filter(([label]) => label);
  const links = allLinks(cv).map((text) => {
    const raw = text.replace(/^https?:\/\//i, "");
    const url = URL.parse("https://" + raw);
    if (
      !url ||
      !url.hostname.includes(".") ||
      url.username ||
      url.password ||
      url.port ||
      /[\\\s]/.test(raw) ||
      !/^[\w.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(raw)
    )
      return [text, ""];
    return [raw, url.href];
  });
  return [details, links].filter((row) => row.length);
}
