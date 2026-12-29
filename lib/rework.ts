import { bullet, type Resume } from "./resume.ts";
import { keywords } from "./match.ts";
import { priorityFor } from "./resume-match.ts";
import { bulletSentences } from "./resume-check.ts";
import type { Job } from "./types";
type Target = Pick<Job, "title" | "skills" | "sector"> & {
  description?: string;
};

// Only promote text supplied by the applicant. Employer keywords never become claims.
function relevance(job?: Target) {
  const priority = job ? keywords([job.title, job.skills, job.sector].join(" "), 64) : [];
  const weight = job && priorityFor(job);
  return (text: string) =>
    keywords(text, 64).reduce(
      (n, t) => {
        const i = priority.indexOf(t);
        return n + (i === -1 ? 0 : Math.max(8, 25 - i));
      },
      weight ? 25 * weight(text) : 0,
    );
}

function impact(line: string) {
  return /\d/.test(line) ? 3 : 0;
}
const verbs: Record<string, string> = {
  managing: "Managed",
  building: "Built",
  analyzing: "Analyzed",
  monitoring: "Monitored",
  reviewing: "Reviewed",
  leading: "Led",
  developing: "Developed",
  designing: "Designed",
  implementing: "Implemented",
  creating: "Created",
  maintaining: "Maintained",
  reconciling: "Reconciled",
  testing: "Tested",
  writing: "Wrote",
  automating: "Automated",
  processing: "Processed",
};
function editBullet(line: string) {
  const text = line.replace(bullet, "");
  const clean = text
    .replace(
      /^I (built|led|managed|analyzed|monitored|reviewed|designed|created|developed|implemented|reconciled|improved|reduced|increased|delivered|launched|automated|tested|wrote|processed|maintained)\b/i,
      (_, word: string) => word.charAt(0).toUpperCase() + word.slice(1),
    )
    .replace(/^(?:I was )?responsible for (\w+)\b/i, (original, word: string) =>
      Object.hasOwn(verbs, word.toLowerCase()) ? verbs[word.toLowerCase()] : original,
    )
    .replace(/\bin order to\b/gi, "to")
    .replace(/\bby using\b/g, "using")
    .replace(/\bover the course of\b/g, "over")
    .replace(/\bon a daily basis\b/g, "daily")
    .replace(/\bon a weekly basis\b/g, "weekly");
  return line.slice(0, line.length - text.length) + clean;
}

function groups(lines: string[]) {
  const blocks: number[][] = [];
  let active: number[] = [];
  for (const [i, line] of lines.entries()) {
    if (!bullet.test(line)) {
      active = [];
      continue;
    }
    if (!active.length) blocks.push(active);
    active.push(i);
  }
  return blocks;
}
export function rework(cv: Resume, job: Target, clean = true) {
  const score = relevance(job);
  function reorder(text: string) {
    const lines = text.split("\n");
    for (const group of groups(lines)) {
      const sorted = group
        .map((i) => (clean ? editBullet(lines[i]) : lines[i]))
        .sort((a, b) => score(b) - score(a) || impact(b) - impact(a));
      group.forEach((line, i) => {
        lines[line] = sorted[i];
      });
    }
    // Split only after ranking so supporting outcomes stay next to their action.
    // Apply to unchanged source bullets as well as accepted AI edits.
    return lines
      .flatMap((line) => {
        const marker = line.trimStart().match(bullet)?.[0];
        if (!marker) return [line];
        const prefix = line.slice(0, line.length - line.trimStart().length) + marker;
        return bulletSentences(line.slice(prefix.length)).map((sentence) => prefix + sentence);
      })
      .join("\n");
  }
  // Keep category headings and context in grouped skill lists intact.
  const skills = /[:\n]/.test(cv.skills)
    ? cv.skills
    : [
        ...new Set(
          cv.skills
            .split(/[,;|•]/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ]
        .sort((a, b) => score(b) - score(a))
        .join(", ");
  // Prioritize focus terms without rewriting the applicant's role or level.
  const parts = cv.title.split("|");
  if (parts.length >= 3 && parts[1].includes(",")) {
    parts[1] =
      " " +
      parts[1]
        .split(",")
        .map((s) => s.trim())
        .sort((a, b) => score(b) - score(a))
        .join(", ") +
      " ";
  }
  const title = parts.join("|");
  return {
    ...cv,
    title,
    skills,
    experience: reorder(cv.experience),
    projects: reorder(cv.projects),
    achievements: reorder(cv.achievements ?? ""),
  };
}

export type Cut = {
  key: "experience" | "projects";
  index: number;
  line: string;
  role: string;
};
export function candidates(cv: Resume, job?: Target) {
  const score = relevance(job);
  const choices: (Cut & { weight: number })[] = [];
  for (const key of ["experience", "projects"] as const) {
    const lines = cv[key].trim().split("\n");
    for (const group of groups(lines)) {
      // Don't detach dates, headings or ambiguous continuation lines.
      const after = lines[group[group.length - 1] + 1];
      if (after && /^[a-z]/.test(after)) continue;
      const role = lines[group[0] - 1] || key;
      const local = group.map((index) => ({
        key,
        index,
        line: lines[index],
        role,
        weight: score(lines[index]) + impact(lines[index]),
      }));
      local.sort((a, b) => b.weight - a.weight);
      // Leave at least one achievement for each role, even if nothing matches.
      for (const entry of local.slice(1)) {
        if (!/\b(?:19|20)\d{2}\b/.test(entry.line) && !entry.line.endsWith(":"))
          choices.push(entry);
      }
    }
  }
  return choices.sort((a, b) => a.weight - b.weight || b.index - a.index);
}
export function removeLines(cv: Resume, cuts: Cut[]) {
  const draft = { ...cv };
  for (const key of ["experience", "projects"] as const) {
    const removed = new Map(cuts.filter((c) => c.key === key).map((c) => [c.index, c.line]));
    if (!removed.size) continue;
    draft[key] = cv[key]
      .trim()
      .split("\n")
      .filter((line, index) => removed.get(index) !== line)
      .join("\n");
  }
  return draft;
}

export function suggestCuts(
  cv: Resume,
  job: Target | undefined,
  limit: number,
  measure: (cv: Resume) => number,
) {
  const options = candidates(cv, job);
  if (!options.length) return [];
  let low = 1,
    high = options.length;
  const fits = (count: number) => measure(removeLines(cv, options.slice(0, count))) <= limit;
  if (!fits(high)) return [];
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (fits(mid)) high = mid;
    else low = mid + 1;
  }
  return options.slice(0, high);
}
