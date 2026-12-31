import { bullet, sections, type Resume, review } from "./resume.ts";
import { keywords } from "./match.ts";

export const levels = {
  unset: "Choose level",
  student: "Student or new grad",
  early: "Under 2 years",
  mid: "2 to under 5 years",
  experienced: "5+ years",
} as const;
export type Level = keyof typeof levels;
export const pageLimit = (level: unknown, requested: unknown) =>
  level === "experienced" && requested === 2 ? 2 : 1;
export const banned =
  /\b(?:results[- ]driven|detail[- ]oriented|self[- ]starter|go[- ]getter|dynamic|passionate|motivated|hardworking|team player|spearheaded|orchestrated|championed|leveraged|synergized|synergy|revolutionized|responsible for|tasked with|involved in|helped with|assisted in|worked on|proven track record|extensive experience|strong communication skills|excellent problem-solving skills|cutting[- ]edge|innovative(?: solutions)?|best[- ]in[- ]class|world[- ]class|robust|seamless|fast[- ]paced environment|cross[- ]functional collaboration|seeking a challenging role|proficient in microsoft office|references available upon request)\b/i;
const weak = /^(?:I\b|Assisted\b|Helped\b|Responsible for|Worked on|Tasked with|Involved in)/i;
export const personal =
  /\b(?:date of birth|D\.?O\.?B\.?|marital status|father['’]?s name|driving licen[cs]e|passport number|national id|aadhaar number)\s*[:=-]/i;
const hypothetical =
  /\b(?:aim(?:s|ing|ed)? to|planned to|hoped to|intended to|proposed|target(?:ed|ing)? (?:of|to)|expected to|would|could potentially|not yet|was not|did not|never|failed to|goal (?:was|of)|projected to)\b/i;
export function quantified(line: string) {
  if (hypothetical.test(line)) return false;
  // Exclude tool versions, years, protocol names, percentiles and HTTP codes on their own.
  const text = line.replace(
    /\b(?:p\d{2,3}|(?:19|20)\d{2}|(?:HTTP|status|error|version|Java|Python|React|Node\.?js|Go|TLS|OAuth)\s*\d+(?:\.\d+)*|[A-Z]+\d+)\b/gi,
    " ",
  );
  // Counts can include modifiers, as in “14 settlement workers” or “3 recurring payout failures”.
  if (
    /\b\d[\d,]*\s+(?:[\p{L}-]+\s+){1,3}(?:accounts|alerts|users|workers|customers|transactions|failures|incidents|services|requests|transfers|tests|teams|merchants|reports|jobs|records|payments|queries|workflows|events|issues|projects|hours|days|minutes)\b/iu.test(
      text,
    )
  )
    return true;
  return /(?:[$€£₹]\s*\d|\b\d[\d,.]*\s*(?:%|x\b|×|ms\b|s\b|[kmb]\b|[km]?\+|mb\b|gb\b|tb\b|[a-z]+s\b|per\b|million\b|thousand\b|lakh\b|crore\b|people\b|staff\b|to\s+\d)|\b(?:from|by|across|for|to|over|under|within|serving|handling|processed|built|added|wrote|migrated|trained|led|saved|removed|reviewed|tested|resolved|fixed|cut)\s+\d+\b)/i.test(
    text,
  );
}
// Look for a delivered result, not just a technology, a task, or its intended benefit.
// Reuse the same evidence in the playbook, impact breakdown and ATS checklist.
export function hasOutcome(line: string) {
  if (
    hypothetical.test(line) ||
    /\b(?:not|wasn't|weren't|didn't|unreleased|unresolved)\b/i.test(line)
  )
    return false;
  return [
    /\b(?:adopted|merged|published|deployed|released|eliminated|prevented|replaced|approved|launched|shipped|used by|went live|became the default|passed (?:an? |the )?[\w -]*audit|rolled out|resolved|won)\b/i,
    /\b(?:restored|recovered|resumed|unblocked) (?:\w+ ){0,3}(?:access|service|operations|payouts|payments|processing|settlements|data|traffic)\b/i,
    /\b(?:fixed|caught|blocked|detected|stopped|removed|avoided) (?:[\w-]+ ){0,5}(?:bugs?|errors?|duplicates?|failures?|fraud|outages?|regressions?|incidents?|bottlenecks?|discrepancies|mismatches|leaks?|downtime|duplicate (?:charges?|payments?|refunds?))\b/i,
    /\b(?:automated (?:[\w-]+ ){0,4}(?:setup|reconciliation|checks?|reports?|transfers?|deployments?|onboarding|reviews?|testing|alerts?|imports?|exports?)|(?:removed|automated) (?:the )?manual [\w-]+)\b/i,
    /\b(?:without (?:any )?(?:downtime|data loss|interrupting (?:service|payouts|payments))|(?:users|teams?|merchants|analysts|customers|staff|engineers) (?:now |regularly )?used (?:the|this|it)\b|enabled (?:[\w-]+ ){0,3}(?:users|teams?|merchants|analysts|customers|staff|engineers) to \w+)\b/i,
  ].some((pattern) => pattern.test(line));
}
export const prompts = [
  "How many people, transactions or requests did this affect?",
  "What changed before and after the work?",
  "What was the cost, revenue or budget involved?",
  "Who worked with you or used the result?",
  "How often did this run?",
  "What scale, markets or reliability did you reach?",
  "Did someone adopt, approve or publish your work?",
];
export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export function month(value: string) {
  const [year, m] = value.split("-");
  return !value ? "Present" : months[Number(m) - 1] + " " + year;
}
const dateRange =
  /\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+)?((?:19|20)\d{2})\s*(?:to|[-–—])\s*(?:(?:((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+)?((?:19|20)\d{2}))|(present|current))\s*$/i;
export function normalizeDates(text: string) {
  return text
    .split("\n")
    .map((line) => {
      if (bullet.test(line.trim())) return line;
      const match = dateRange.exec(line);
      if (!match) return line;
      const [, fromMonth, fromYear, toMonth, toYear] = match;
      const fmt = (m: string, y: string) =>
        m ? m[0].toUpperCase() + m.slice(1, 3).toLowerCase() + " " + y : y;
      const prefix = line.slice(0, match.index).trimEnd().replace(/\|$/, "").trimEnd();
      const range = fmt(fromMonth, fromYear) + " to " + (toYear ? fmt(toMonth, toYear) : "Present");
      return prefix ? prefix + " | " + range : range;
    })
    .join("\n");
}
const escapeSkill = (s: string) => s.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
export function audit(cv: Resume, targetSkills = "") {
  const issues = review(cv);
  if (cv.summary.trim() && cv.summary.length > 330)
    issues.push("Keep the summary to two or three lines.");
  const all = sections.map((k) => cv[k]).join("\n");
  const work = cv.experience + "\n" + cv.projects;
  const bullets = work
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => bullet.test(s))
    .map((s) => s.replace(bullet, ""));
  const shown = bullets.filter((l) => quantified(l) || hasOutcome(l)).length;
  const ratio = bullets.length ? shown / bullets.length : 0;
  if (bullets.length && ratio < 0.6)
    issues.push(
      "Aim for evidence in at least 60% of bullets. A concrete outcome works without a number.",
    );
  const filler = (cv.title + "\n" + all).match(banned)?.[0];
  if (filler) issues.push("Replace “" + filler + "” with a specific action or result.");
  if (bullets.some((b) => weak.test(b)) && !issues.some((x) => x.startsWith("Start each")))
    issues.push("Start each bullet with the action you took.");
  if (personal.test(all) || /^\d+\s+\S+/.test(cv.location))
    issues.push("Remove personal details. Keep your city and country only.");
  if (cv.link && !/\b[\w-]+\.[a-z]{2,}/i.test(cv.link))
    issues.push("Print full profile URLs so readers can use them on paper.");
  const listed = keywords(cv.skills, 60);
  if (
    listed.length &&
    bullets.length &&
    !keywords(bullets.join(" "), 160).some((t) => listed.includes(t))
  )
    issues.push("Show how you used your tools in a work or project bullet.");
  const groups = cv.experience
    .trim()
    .split(/\n(?=[^\s•●▪◦‣∙·*–—-])/)
    .map((s) => s.split("\n").filter((s) => bullet.test(s.trim())).length)
    .filter(Boolean);
  if (groups.some((n) => n < 3 || n > 5))
    issues.push("Aim for 3–5 bullets per role, with the strongest result first.");
  const missing = cv.skills
    .split("\n")
    .flatMap((s) => s.replace(/^[^:]{1,28}:\s*/, "").split(/[,;|]/))
    .map((s) => s.trim())
    .filter(
      (s) => s && !new RegExp("(?<![a-z0-9])" + escapeSkill(s) + "(?![a-z0-9])", "i").test(work),
    );
  if (missing.length)
    issues.push(
      "Check for evidence in your work or projects for " + missing.slice(0, 5).join(", ") + ".",
    );
  if (cv.projects && !/(?:https?:\/\/|[\w-]+\.[a-z]{2,}\/)/i.test(cv.projects))
    issues.push("Add a visible project link and a verifiable result.");
  if (cv.projects) {
    const entries = cv.projects
      .split("\n")
      .filter((s) => s.trim() && !bullet.test(s.trim()) && s.includes("|"));
    if (entries.length < 2 || entries.length > 4)
      issues.push("If relevant, choose 2–4 projects with a stack, working link and result.");
  }
  if (/(?:\d+\/10|[★☆])/u.test(cv.skills))
    issues.push("Replace skill ratings with work that demonstrates the skill.");
  const dates = Array.from(
    normalizeDates(cv.experience).matchAll(
      /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})\s*(?:to|–|-)\s*(?:(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})|Present)/g,
    ),
  );
  for (let i = 1; i < dates.length; i++) {
    const last = dates[i - 1],
      next = dates[i];
    const newer = Number(last[2]) * 12 + months.indexOf(last[1]);
    if (newer < Number(next[2]) * 12 + months.indexOf(next[1]))
      issues.push("List the most recent role first.");
    if (next[4] && newer - (Number(next[4]) * 12 + months.indexOf(next[3])) > 7)
      issues.push(
        "Consider a brief explanation for the gap before " + last[1] + " " + last[2] + ".",
      );
  }
  if (/\b\d{4}\s*[-–—]|(?:^|\D)\d{1,2}\/\d{4}/.test(cv.experience))
    issues.push("Use consistent dates such as Jan 2024 to Present.");
  const top = keywords([cv.title, cv.summary, ...bullets.slice(0, 2)].join(" "), 64);
  const priority = keywords(targetSkills, 16);
  if (priority.length && !priority.some((t) => top.includes(t)))
    issues.push(
      "Check whether the title or first two bullets demonstrate a priority from the job.",
    );
  return {
    bullets: bullets.length,
    shown,
    issues: [...new Set(issues)],
    questions: bullets
      .filter((l) => (!quantified(l) && !hasOutcome(l)) || weak.test(l))
      .slice(0, 3)
      .map(
        (l) =>
          "What changed as a result of “" + l.slice(0, 90) + "”" + (l.length > 90 ? "…" : "") + "?",
      ),
  };
}
export function groupSkills(input: string) {
  const categories: [string, RegExp][] = [
    [
      "Languages",
      /^(python|java|javascript|typescript|rust|go|golang|c\+\+|c#|ruby|scala|kotlin|sql|r)$/i,
    ],
    ["Frameworks", /react|angular|spring|express|vue|django|flask|node\.js|next\.js/i],
    ["Cloud & infrastructure", /aws|azure|gcp|cloud|docker|kubernetes|terraform|github actions/i],
    ["Data", /tableau|postgres|mysql|redis|spark|power bi|pandas|kafka|snowflake/i],
    ["Tools", /excel|figma|jira|salesforce|git\b|postman/i],
  ];
  if (input.includes(":")) return input;
  const groups = new Map<string, string[]>();
  for (const s of new Set(
    input
      .split(/[\n;,|]/)
      .map((s) => s.trim())
      .filter(Boolean),
  )) {
    const label = categories.find(([, pattern]) => pattern.test(s))?.[0] ?? "Other";
    groups.set(label, [...(groups.get(label) ?? []), s]);
  }
  return Array.from(groups, ([heading, items]) => heading + ": " + items.join(", ")).join("\n");
}
