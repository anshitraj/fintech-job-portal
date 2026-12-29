export const empty = {
  name: "",
  title: "",
  email: "",
  phone: "",
  location: "",
  linkedin: "",
  github: "",
  link: "",
  summary: "",
  experience: "",
  projects: "",
  education: "",
  skills: "",
  certifications: "",
  additional: "",
  achievements: "",
};
export type Resume = typeof empty;
export const fields = Object.keys(empty) as (keyof Resume)[];
export const sections = [
  "summary",
  "experience",
  "projects",
  "skills",
  "certifications",
  "achievements",
  "additional",
  "education",
] as const;
export type Section = (typeof sections)[number];
export const labels: Record<Section, string> = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
  certifications: "Certifications",
  additional: "Additional information",
  achievements: "Achievements",
};
export type Layout = "experience" | "education";
export function orderedSections(layout: Layout): readonly Section[] {
  return layout === "education"
    ? [
        "education",
        "projects",
        "experience",
        "skills",
        "certifications",
        "achievements",
        "additional",
        "summary",
      ]
    : sections;
}
export const limits: Record<keyof Resume, number> = {
  name: 120,
  title: 180,
  achievements: 3000,
  email: 254,
  phone: 60,
  location: 200,
  linkedin: 240,
  github: 240,
  link: 500,
  summary: 2500,
  experience: 12000,
  projects: 8000,
  education: 4000,
  skills: 1800,
  certifications: 3000,
  additional: 4000,
};
export function readResume(value: unknown): Resume | null {
  if (!value || typeof value !== "object") return null;
  const data = { ...empty };
  for (const field of fields) {
    const s =
      (value as Resume)[field] ??
      (["certifications", "additional", "title", "achievements", "linkedin", "github"].includes(
        field,
      )
        ? ""
        : null);
    if (typeof s !== "string" || s.length > limits[field]) return null;
    data[field] = s.trim();
  }
  return data;
}
export const bullet = /^[•●▪◦‣∙·*–—\-]\s+/u;
const headings: [Section, RegExp][] = [
  ["achievements", /^(?:key |selected )?achievements$/],
  [
    "summary",
    /^(?:(?:professional|career|executive|personal|profile) )?(?:profile|summary|objective|about me|summary of qualifications)$/,
  ],
  [
    "experience",
    /^(?:(?:professional|work|relevant|employment|industry|internship|career|job|prior|technical|company|related) )*(?:experience[s]?|history|employment|internships?)$/,
  ],
  [
    "education",
    /^(?:education(?:al)?(?: background| qualifications?| & training| and training)?|academic(?:s| background| qualifications?)|qualifications|degrees?)$/,
  ],
  [
    "skills",
    /^(?:(?:technical|key|professional|core|relevant|hard|functional) )?(?:skills|competencies|technologies|expertise|skills (?:&|and) (?:tools|technologies|interests|abilities)|technology stack|tech stack)$/,
  ],
  [
    "projects",
    /^(?:(?:personal|academic|selected|relevant|key|technical|side|major) )?projects?(?: experience)?$/,
  ],
  [
    "certifications",
    /^(?:(?:professional|relevant) )?(?:certifications?|certificates?|licenses?|credentials|licenses (?:&|and) certifications|certifications (?:&|and) licenses)$/,
  ],
  [
    "additional",
    /^(?:additional(?: information| skills| experience)?|leadership(?: (?:&|and) (?:service|activities))?|awards|achievements|honors?(?: (?:and|&) awards)?|languages|interests|publications|research(?: experience)?|volunteer(?:ing| experience| work)?|extracurricular activities|activities)$/,
  ],
];
const emailPattern = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i;
const phonePattern =
  /(?<!\d)(?:\+?\d{1,3}[-. ]?)?(?:\(\d{2,5}\)|\d{2,5})[-. ]?\d{2,5}[-. ]?\d{3,5}(?!\d)/;
const linkPattern =
  /(?:https?:\/\/|www\.|(?:linkedin\.com\/in|github\.com|gitlab\.com|behance\.net)\/)[^\s|,•·]+/gi;
const yearPattern = /\b(?:19|20)\d{2}\b/;
const contactLabel =
  /^(?:phone|e-?mail|location|address|linkedin|github|portfolio|website|tel|mobile|contact)\s*[:\-]?\s*$/i;
function readHeader(lines: string[], cv: Resume) {
  const rest: string[] = [];
  const links: string[] = [];
  for (const [i, line] of lines.entries()) {
    if (i > 5 || bullet.test(line) || line.length > 350) {
      rest.push(line);
      continue;
    }
    if (
      cv.name &&
      !cv.title &&
      i === 1 &&
      line.length <= 180 &&
      !emailPattern.test(line) &&
      !phonePattern.test(line) &&
      !line.includes("://") &&
      !line.includes(".com") &&
      (/\b(?:engineer|analyst|manager|consultant|scientist|intern|developer|designer|specialist|director|student|researcher|accountant|officer|associate|architect|lead|founder|YOE)\b/i.test(
        line,
      ) ||
        line.split("|").length >= 3)
    ) {
      cv.title = line;
      continue;
    }
    let raw = line;
    const email = raw.match(emailPattern)?.[0];
    if (email) {
      cv.email ||= email;
      raw = raw.replace(email, "|");
    }
    raw = raw.replace(linkPattern, (url) => {
      links.push(url.replace(/[.)]+$/, ""));
      return "|";
    });
    const phone = raw.match(phonePattern)?.[0];
    if (
      phone &&
      phone.replace(/\D/g, "").length >= 9 &&
      phone.replace(/\D/g, "").length <= 15 &&
      !/^\d{4}\s*-\s*\d{4}$/.test(phone)
    ) {
      cv.phone ||= phone;
      raw = raw.replace(phone, "|");
    }
    const parts = raw
      .split(/\s*[|•·▪]\s*|\s{3,}/)
      .map((s) => s.trim().replace(/^[,;/\s]+|[,;/\s]+$/g, ""))
      .filter((s) => s && !contactLabel.test(s));
    for (const part of parts) {
      if (/^(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?$/i.test(part)) {
        links.push(part);
        continue;
      }
      if (/^(?:resume|résumé|curriculum vitae|cv|contact information)$/i.test(part)) continue;
      if (
        !cv.name &&
        part.length < 75 &&
        !/[@\d]/.test(part) &&
        !part.includes(",") &&
        part.split(/\s+/).length <= 6
      )
        cv.name = part.replace(/^name:\s*/i, "");
      else if (
        /^\d+\s+/.test(cv.location) &&
        /^[\p{L}.' -]+,\s*[\p{L}.' -]+(?:\s+\d{4,6})?$/u.test(part)
      )
        cv.location += ", " + part;
      else if (
        !cv.location &&
        part.length < 90 &&
        !yearPattern.test(part) &&
        (/^location:/i.test(part) ||
          /^[\p{L}.' -]+,\s*[\p{L}.' -]+$/u.test(part) ||
          (raw.includes("|") &&
            !/engineer|analyst|manager|developer|designer|specialist/i.test(part)))
      )
        cv.location = part.replace(/^location:\s*/i, "");
      else rest.push(part);
    }
  }
  cv.link = [...new Set(links)].join(" | ");
  return rest;
}
function heading(line: string) {
  // Template authors often mark entire sections as optional.
  const [key, ...body] = line
    .replace(/\s*[\[(]\s*(?:note:\s*)?optional\s*[\])]\s*$/i, "")
    .split(":");
  const title = key.trim().toLowerCase().replace(/\s+/g, " ");
  const section = headings.find(([, re]) => re.test(title))?.[0];
  if (!section) return;
  return { section, label: key.trim(), text: body.join(":").trim() };
}

export function importText(source: string, initial: Resume = empty) {
  const cv = { ...empty };
  const header: string[] = [];
  const parts = Object.fromEntries(sections.map((s) => [s, [] as string[]])) as Record<
    Section,
    string[]
  >;
  let current: Section | undefined;
  let pendingBullet = false;
  const lines = source
    .replace(/\u00ad/g, "")
    .replace(/\u00a0/g, " ")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) throw Error("No readable text.");
  for (let line of lines) {
    if (/^(?:page\s*)?\d+\s*(?:of|\/)\s*\d+$/i.test(line) || /^.{1,90} \| Page \d+$/i.test(line))
      continue;
    const h = current === "skills" && /^languages\s*:\s*\S/i.test(line) ? undefined : heading(line);
    if (h) {
      current = h.section;
      if (current === "additional" && !/^additional(?: information)?$/i.test(h.label))
        parts.additional.push(h.label + ":");
      pendingBullet = false;
      if (!h.text) continue;
      line = h.text;
    }
    if (!current) {
      header.push(line);
      continue;
    }
    if (/^[•●▪◦‣∙·*–—\-]$/u.test(line)) {
      pendingBullet = true;
      continue;
    }
    if (pendingBullet) line = "• " + line;
    pendingBullet = false;
    line = line.replace(/^[•●▪◦‣∙·]\s*/u, "• ").replace(/\s+/g, " ");
    const list = parts[current],
      prev = list.at(-1);
    if (current === "skills" && prev?.endsWith(",")) {
      list[list.length - 1] = prev + " " + line;
      continue;
    }
    if (
      prev &&
      bullet.test(prev) &&
      !bullet.test(line) &&
      !/[.!?:]$/.test(prev) &&
      !yearPattern.test(line) &&
      !line.includes("|") &&
      !line.endsWith(":") &&
      (/^[a-z\d₹$£€(]/.test(line) ||
        /\b(?:by|through|and|across|of|for|in|to|from|with|using|on|at|per|the)$/i.test(prev))
    ) {
      list[list.length - 1] = prev + " " + line;
    } else list.push(line);
  }
  const rest = readHeader(header, cv);
  cv.name ||= initial.name;
  cv.email ||= initial.email;
  if (!current) parts.experience.push(...rest);
  else parts.summary.unshift(...rest);
  for (const k of sections) {
    cv[k] = parts[k].join(k === "summary" && !parts[k].some((l) => bullet.test(l)) ? " " : "\n");
  }
  return cv;
}

export function review(cv: Resume) {
  const lines = [cv.experience, cv.projects]
    .join("\n")
    .split("\n")
    .map((s) => s.trim());
  const bullets = lines.filter((l) => bullet.test(l));
  const issues: string[] = [];
  if (!cv.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cv.email.trim()))
    issues.push("Add your name and a valid email address.");
  if (!cv.phone.trim()) issues.push("Consider adding a phone number.");
  if (!cv.experience.trim() && !cv.projects.trim())
    issues.push("Add a role, internship or project.");
  if (cv.experience.trim() && !yearPattern.test(cv.experience))
    issues.push("Include dates and list recent roles first.");
  if (!cv.education.trim()) issues.push("Check whether you need an education section.");
  if (!cv.skills.trim()) issues.push("List skills you can demonstrate.");
  if (!bullets.length) issues.push("Use short bullets to describe your contributions.");
  if (
    bullets.some((l) =>
      /^(?:i |responsible for|helped with|worked on|duties included)/i.test(l.replace(bullet, "")),
    )
  )
    issues.push("Start each bullet with the action you took.");
  if (bullets.length && !bullets.some((l) => /\d/.test(l)))
    issues.push("Add a real measure of scale or impact if available.");
  if (bullets.some((l) => l.split(/\s+/).length > 35))
    issues.push("Shorten bullets longer than 35 words.");
  if (cv.summary.split(/\s+/).length > 55) issues.push("Keep the summary to two or three lines.");
  for (const k of fields)
    if (cv[k].length > limits[k])
      issues.unshift("Shorten " + k + " to " + limits[k] + " characters.");
  return issues;
}
