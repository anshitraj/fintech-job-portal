import type { Resume } from "./resume";
import { keywords } from "./match.ts";
import type { Job } from "./types";

export function rework(cv: Resume, job: Job) {
  const priority = keywords([job.title, job.skills, job.sector].join(" "));
  function relevance(text: string) {
    return keywords(text).reduce((n, t) => n + (priority.includes(t) ? 20 - priority.indexOf(t) : 0), 0);
  }
  const rank = (a: string, b: string) => relevance(b) - relevance(a);
  const skills = [
    ...new Set(
      cv.skills
        .split(/[,;|•\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ].sort(rank);
  // Reorder bullets within each employer, keeping headings and dates attached.
  const reorder = (text: string) =>
    text.replace(/(?:^[ \t]*[•*–-][ \t]+[^\n]+(?:\n|$))+/gm, (block) => {
      const trailing = block.endsWith("\n") ? "\n" : "";
      return block.trimEnd().split("\n").sort(rank).join("\n") + trailing;
    });
  const matches = skills.filter((t) => relevance(t) > 0).slice(0, 4);
  const intro = "Target role: " + job.title + " at " + job.company + ".";
  const summary = [
    intro,
    matches.length ? "Relevant skills: " + matches.join(", ") + "." : "",
    cv.summary.replace(/^Target role: [^\n]*(?:\nRelevant skills: [^\n]*)?\n?/, ""),
  ]
    .filter(Boolean)
    .join("\n");
  return {
    ...cv,
    skills: skills.join(", "),
    experience: reorder(cv.experience),
    projects: reorder(cv.projects),
    summary,
  };
}
