import { bullet, empty, type Resume } from "./resume.ts";
import { keywords } from "./match.ts";
import { jobMatch, priorityFor } from "./resume-match.ts";
import { bulletSentences } from "./resume-check.ts";
import { banned, hasOutcome, quantified } from "./resume-playbook.ts";
import { withMeasuredChange } from "./resume-results.ts";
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
  return quantified(line) ? 3 : hasOutcome(line) ? 2 : 0;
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
  adding: "Added",
  deploying: "Deployed",
  migrating: "Migrated",
  checking: "Checked",
  replaying: "Replayed",
  comparing: "Compared",
};
const actions = new Map(Object.entries(verbs).map(([word, action]) => [action, word]));
const infinitives: Record<string, string> = {
  checking: "check",
  replaying: "replay",
  comparing: "compare",
  testing: "test",
  analyzing: "analyze",
  monitoring: "monitor",
  validating: "validate",
  processing: "process",
  reviewing: "review",
  tracking: "track",
  importing: "import",
  exporting: "export",
};
function simplifyTool(text: string) {
  const match = text.match(
    /^(.*\b(?:tool|proxy|dashboard|script|service|pipeline|app)) for (\w+ing) (.+)$/,
  );
  if (!match || !Object.hasOwn(infinitives, match[2])) return text;
  const rest = match[3].replace(/ and (\w+ing)\b/g, (raw, action) =>
    Object.hasOwn(infinitives, action) ? " and " + infinitives[action] : raw,
  );
  if (/\b(?:and|or) \w+ing\b/.test(rest)) return text;
  return match[1] + " to " + infinitives[match[2]] + " " + rest;
}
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
    .replace(
      /^Responsible for (the |a |an )?((?:daily |weekly |monthly )?[\w-]+ (?:script|report|dashboard|check|process|pipeline))\b/i,
      (_, article, object) => "Handled " + (article ?? "") + object,
    )
    .replace(
      /^Added support for (retries|pagination|caching|authentication|rate limiting) in (?:our|the) ((?:REST |GraphQL )?API)\b/,
      "Added $2 $1",
    )
    .replace(
      /^(Added (?:REST |GraphQL )?API (?:retries|pagination|caching|authentication|rate limiting))\. The (microservice|service) handles (\d[\d,.]* (?:million |billion |thousand )?(?:requests|transactions|payments|events) per (?:day|hour|minute|second))\.$/,
      "$1 in a $2 handling $3.",
    )
    .replace(
      /^Built a dashboard in ([\w.-]+) so the (.+?) team could look into /,
      "Built a $1 dashboard for the $2 team to investigate ",
    )
    .replace(/\bcommand line tool\b/g, "command-line tool")
    .replace(/\bby using\b/g, "using")
    .replace(/\bin order to\b/gi, "to")
    .replace(/\bover the course of\b/g, "over")
    .replace(/\bon a daily basis\b/g, "daily")
    .replace(/\bon a weekly basis\b/g, "weekly");
  return line.slice(0, line.length - text.length) + withMeasuredChange(simplifyTool(clean));
}

// Keep the summary distinct from the experience section when several
// requirements are demonstrated. Never use a skill list as evidence here.
function workTopics(cv: Resume, job: Target) {
  const work = [cv.experience, cv.projects]
    .join("\n")
    .split("\n")
    .filter(
      (line) =>
        bullet.test(line.trim()) &&
        !/\b(?:aimed|planned|hoped|learning|never|not|could|would|without)\b/i.test(line),
    );
  const { items, fallback } = jobMatch({ ...empty, experience: work.join("\n") }, job);
  if (fallback) return [];
  const topics: string[] = [];
  for (const { match, evidence } of items) {
    if (
      !match ||
      !evidence ||
      !evidence.toLowerCase().includes(match.toLowerCase().replace(/s$/, ""))
    )
      continue;
    if (match === "REST" && /\bREST(?:ful)? APIs?\b/i.test(evidence)) topics.push("REST APIs");
    else if (match === "API") {
      if (!topics.includes("REST APIs")) topics.push("APIs");
    } else if (match !== "Backend" || !/\bbackend\b/i.test(cv.summary || cv.title))
      topics.push(
        /^(?:Microservices|Payouts|Settlements|Payments|Testing|Monitoring|Debugging|Security|Banking|Data analysis|System design|Code review|Database design|Machine learning|Credit risk|Product management)$/.test(
          match,
        )
          ? match.toLowerCase()
          : match,
      );
  }
  return topics.slice(0, 3);
}

// Select one relevant contribution from the applicant's own work. Never
// derive tenure from overlapping dates or borrow the vacancy's job title.
function professionalSummary(cv: Resume, job: Target, score: (text: string) => number) {
  const original = cv.summary.trim();
  const first = bulletSentences(original)[0];
  const role = cv.experience.match(/^([^|\n]{3,70})\s*\|/)?.[1].trim();
  const title = cv.title.split("|")[0].trim() || (role && !bullet.test(role) ? role : "");
  const hasRole =
    first &&
    /\b(?:years?|months?|experience)\b/i.test(first) &&
    !(
      title &&
      first.startsWith(title + " with experience ") &&
      !/\b(?:years?|months?)\b/i.test(first)
    ) &&
    !banned.test(first) &&
    !/^(?:I |seeking|looking|aspiring)/i.test(first);
  const lead = hasRole ? first.replace(/\.$/, "") : title;
  if (
    !lead ||
    lead.length > 155 ||
    /[\r\n]|https?:|@|, including /i.test(lead) ||
    (original &&
      quantified(original.replace(/\b\d+(?:\.\d+)?\+?\s+(?:years?|months?)\b/gi, "")) &&
      !banned.test(original))
  )
    return original;
  const evidence = [cv.experience, cv.projects]
    .join("\n")
    .split("\n")
    .filter((line) => bullet.test(line.trim()))
    .map((line) => line.trim().replace(bullet, ""))
    .filter(
      (line) =>
        score(line) > 0 &&
        line.length <= 145 &&
        !banned.test(line) &&
        !/^(?:I |we |our |the |a |an |assisted |helped )|@|https?:|[\r\n]/i.test(line) &&
        !/\b(?:planned|proposed|hoped|aimed|would|might|never|not)\b/i.test(line),
    )
    .sort((a, b) => score(b) + 30 * impact(b) - (score(a) + 30 * impact(a)))[0];
  if (!evidence) return original;
  const contribution = evidence.replace(/[.!?]$/, "");
  const [verb, ...rest] = contribution.split(" ");
  const topics = workTopics(cv, job);
  const intro = lead.replace(/(experience in [^,]+),.+$/i, "$1");
  let draft = intro + ". " + contribution + ".";
  if (topics.length >= 3 || (topics.length >= 2 && hasRole)) {
    const scope = topics.slice(0, -1).join(", ") + " and " + topics.at(-1);
    draft = hasRole
      ? intro + ". Work includes " + scope + "."
      : intro + " with experience in " + scope + ".";
  } else if (actions.has(verb) && !/\b(?:and|but|then)\b/i.test(contribution)) {
    draft =
      (hasRole ? intro + ". Work includes " : lead + " with experience ") +
      actions.get(verb) +
      " " +
      rest.join(" ") +
      ".";
  }
  if (draft.length > 270 || draft.split(/\s+/).length > 42) return original;
  // Do not omit unique qualifications when shortening an existing summary.
  if (original && jobMatch({ ...cv, summary: draft }, job).earned < jobMatch(cv, job).earned)
    return original;
  return draft;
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
export function rework(
  cv: Resume,
  job: Target,
  clean = true,
  includeSummary = !!cv.summary.trim(),
) {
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
  const result = {
    ...cv,
    title,
    skills,
    experience: reorder(cv.experience),
    projects: reorder(cv.projects),
    achievements: reorder(cv.achievements ?? ""),
  };
  if (!includeSummary) result.summary = "";
  else if (clean) result.summary = professionalSummary(result, job, score);
  return result;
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
