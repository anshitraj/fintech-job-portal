export const empty = {
  name: "",
  email: "",
  phone: "",
  location: "",
  link: "",
  summary: "",
  skills: "",
  experience: "",
  projects: "",
  education: "",
};
export type Resume = typeof empty;
export const fields = Object.keys(empty) as (keyof Resume)[];
export const sections = ["summary", "skills", "experience", "projects", "education"] as const;
export function readResume(value: unknown): Resume | null {
  if (!value || typeof value !== "object") return null;
  const data = { ...empty };
  for (const field of fields) {
    const s = (value as Resume)[field];
    if (
      typeof s !== "string" ||
      s.length >
        (["projects", "experience", "education"].includes(field)
          ? 12000
          : field === "summary"
            ? 2000
            : 500)
    )
      return null;
    data[field] = s.trim();
  }
  return data;
}
export function importText(source: string, initial: Resume) {
  const lines = source
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) throw Error();
  const cv = {
    ...empty,
    name: initial.name,
    email: initial.email,
    link: initial.link,
    phone: initial.phone,
    location: initial.location,
  };
  let section: (typeof sections)[number] | undefined;
  const header = [];
  for (const line of lines) {
    const clean = line.toLowerCase().replace(/:$/, "");
    if (/^(professional |career |executive )?(profile|summary|objective|about me)$/.test(clean))
      section = "summary";
    else if (
      /^(professional |work |relevant |employment |industry )?(experience|history|employment)$/.test(
        clean,
      )
    )
      section = "experience";
    else if (/^(technical |key |core )?(skills|competencies|technologies)$/.test(clean))
      section = "skills";
    else if (/^(personal |selected |key )?(projects|publications)$/.test(clean)) section = "projects";
    else if (/^(education|qualifications|academic background)$/.test(clean)) section = "education";
    else if (section) cv[section] += (cv[section] ? (section === "skills" ? ", " : "\n") : "") + line;
    else header.push(line);
  }
  const contact = header.join(" ");
  cv.email = contact.match(/[\w.+-]+@[\w.-]+\.[a-z]+/i)?.[0] || cv.email;
  cv.phone = contact.match(/\+?\d[\d() -]{7,}\d/)?.[0] || cv.phone;
  cv.link = contact.match(/https?:\/\/[^\s|]+/)?.[0] || cv.link;
  if (header[0]?.length < 60 && !/@|\d/.test(header[0])) cv.name = header.shift()!;
  const other = header
    .filter(
      (x) =>
        !x.includes("@") && !(cv.phone && x.includes(cv.phone)) && !(cv.link && x.includes(cv.link)),
    )
    .join("\n");
  if (!section) cv.experience = other;
  else if (other) cv.summary = [other, cv.summary].filter(Boolean).join("\n");
  return cv;
}
