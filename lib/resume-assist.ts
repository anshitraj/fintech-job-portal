import { bullet, type Resume } from "./resume.ts";
import { jobMatch, type Posting } from "./resume-match.ts";
import { evidencePlaces } from "./resume-evidence.ts";
import { metricPrompts, samePoint } from "./resume-check.ts";
import { withMeasuredChange } from "./resume-results.ts";

type Gap = ReturnType<typeof jobMatch>["items"][number];
type Place = ReturnType<typeof evidencePlaces>[number];
type Metric = ReturnType<typeof metricPrompts>[number];

type Suggestion = {
  place: Place;
  original?: string;
  index?: number;
  text: string;
  question: string;
  source: "master" | "question";
  edit?: { start: number; end: number; replacement: string };
};
export type SkillTask = {
  kind: "skill";
  id: string;
  label: string;
  gap: Gap;
  suggestion?: Suggestion;
  related?: SkillTask[];
};
export type ResultTask = {
  kind: "result";
  id: string;
  label: string;
  metric: Metric;
  place?: Place;
  count?: string;
};
export type Task = SkillTask | ResultTask;

// These are questions, never evidence. The score and resume only change after the
// applicant confirms the exact proposed wording against a specific role and line.
const clarifications: Record<string, [RegExp, string, string]> = {
  REST: [/\bAPIs?\b/, "REST $&", "Did this work use REST?"],
  PostgreSQL: [/\bSQL database(s?)\b/i, "PostgreSQL database$1", "Was this database PostgreSQL?"],
  Git: [/\bversion control\b/i, "Git version control", "Was Git the version control tool?"],
  "CI/CD": [
    /\bdeployment pipeline(s?)\b/i,
    "CI/CD deployment pipeline$1",
    "Was this a CI/CD pipeline?",
  ],
  Microservices: [/\bservices?\b/i, "micro$&", "Were these services microservices?"],
  Docker: [/\bcontainers?\b/i, "Docker $&", "Did you use Docker for these containers?"],
  Kubernetes: [
    /\bcontainer cluster(s?)\b/i,
    "Kubernetes cluster$1",
    "Was this a Kubernetes cluster?",
  ],
  Tableau: [/\bdashboards?\b/i, "Tableau $&", "Did you build this in Tableau?"],
  "Power BI": [/\bdashboards?\b/i, "Power BI $&", "Did you build this in Power BI?"],
  Python: [/\bscripts?\b/i, "Python $&", "Was this scripting work in Python?"],
  SQL: [/\bqueries\b/i, "SQL queries", "Were these SQL queries?"],
};
function clarify(gap: Gap, places: Place[]): Suggestion | undefined {
  if (gap.options.length !== 1) return;
  const cue = clarifications[gap.options[0]];
  if (!cue) return;
  const [pattern, substitution, question] = cue;
  for (const place of places) {
    for (const { text, index } of place.bullets) {
      if (
        !pattern.test(text) ||
        /\b(no|not|never|without|unlike|instead of|rather than)\b/i.test(text)
      )
        continue;
      if (gap.options[0] === "REST" && /\b(?:soap|graphql|grpc)\b/i.test(text)) continue;
      if (
        gap.options[0] === "Microservices" &&
        !/\b(?:deploy\w*|latency|backend|scal\w*|kafka|api|container\w*|docker)\b/i.test(text)
      )
        continue;
      if (/dashboard/i.test(text) && /\b(?:grafana|looker|tableau|power bi|metabase)\b/i.test(text))
        continue;
      if (/script/i.test(text) && /\b(?:bash|shell|ruby|powershell|javascript)\b/i.test(text))
        continue;
      if (/database/i.test(text) && /\b(?:mysql|sqlite|sql server|oracle)\b/i.test(text)) continue;
      const hit = pattern.exec(text)!;
      const edit = {
        start: hit.index,
        end: hit.index + hit[0].length,
        replacement: hit[0].replace(pattern, substitution),
      };
      const proposed = text
        .replace(pattern, substitution)
        .replace(/\ban REST API\b/g, "a REST API");
      return { place, original: text, index, text: proposed, question, source: "question", edit };
    }
  }
}

// Only group independent substitutions in the same source line. Competing
// interpretations of a word (e.g. Tableau vs Power BI) stay separate.
function groupQuestions(tasks: Task[]) {
  const grouped: Task[] = [];
  for (const task of tasks) {
    const proposal = task.kind === "skill" ? task.suggestion : undefined;
    const edit = proposal?.edit;
    if (task.kind === "skill" && proposal && edit) {
      const parent = grouped.find(
        (t): t is SkillTask =>
          t.kind === "skill" &&
          t.suggestion?.place.id === proposal.place.id &&
          t.suggestion.index === proposal.index &&
          t.suggestion.original === proposal.original &&
          [t, ...(t.related ?? [])].every((other) => {
            const range = other.suggestion?.edit;
            return range && (range.end <= edit.start || edit.end <= range.start);
          }),
      );
      if (parent) {
        (parent.related ??= []).push(task);
        continue;
      }
    }
    grouped.push(task);
  }
  return grouped;
}

export function selectedEvidence(task: SkillTask, selected: string[]) {
  const edits = [task, ...(task.related ?? [])]
    .filter((t) => selected.includes(t.label))
    .flatMap((t) => t.suggestion?.edit ?? [])
    .sort((a, b) => b.start - a.start);
  let text = task.suggestion?.original;
  if (!text || !edits.length) return "";
  for (const edit of edits)
    text = text.slice(0, edit.start) + edit.replacement + text.slice(edit.end);
  return text.replace(/\ban REST API\b/g, "a REST API");
}

// Reuse only the applicant's own full bullet for an unambiguous matching entry.
// Never transplant achievements between employers or projects.
function fromMaster(places: Place[], master: Place[], evidence?: string): Suggestion | undefined {
  if (!evidence) return;
  const matches = master.filter((p) => p.bullets.some((b) => b.text === evidence));
  if (matches.length !== 1) return;
  const origin = matches[0];
  const dest = places.filter((p) => p.area === origin.area && p.title === origin.title);
  if (dest.length !== 1) return;
  const place = dest[0];
  if (place.bullets.some((b) => samePoint(b.text, evidence))) return;
  return {
    place,
    text: evidence,
    question: "Restore this example from your master resume?",
    source: "master",
  };
}

function countable(text: string) {
  return text.match(
    /\b(?:trained|mentored|onboarded|supported|coached|built|created|implemented|wrote|automated|migrated|maintained|developed|tested|reviewed|monitored|processed|reconciled|deployed|managed|served|handled)\s+(analysts|employees|engineers|students|developers|interns|customers|users|merchants|accounts|teams|partners|apis|endpoints|services|workflows|dashboards|scripts|tests|reports|pipelines|requests|payments|transfers|transactions|alerts|tickets|cases|records|projects|queries)\b/i,
  )?.[1];
}

export function reviewTasks(cv: Resume, job: Posting, master?: Resume) {
  const match = jobMatch(cv, job);
  const places = evidencePlaces(cv);
  const saved =
    master &&
    master.name.trim().toLowerCase() === cv.name.trim().toLowerCase() &&
    !!cv.email.trim() &&
    master.email.trim().toLowerCase() === cv.email.trim().toLowerCase()
      ? master
      : undefined;
  const source = saved ? evidencePlaces(saved) : [];
  const prior = saved ? jobMatch(saved, job).items : [];
  const tasks: Task[] = [];
  match.items.forEach((gap, index) => {
    if (gap.match) return;
    const label = gap.options.join(" or ");
    const suggestion = fromMaster(places, source, prior[index]?.evidence) ?? clarify(gap, places);
    tasks.push({ kind: "skill", label, id: "skill-" + label, gap, suggestion });
  });
  for (const metric of metricPrompts(cv)) {
    const place = places.find(
      (p) => p.area === metric.section && p.bullets.some((b) => b.index === metric.index),
    );
    tasks.push({
      kind: "result",
      metric,
      id: "result-" + metric.section + "-" + metric.text,
      label: metric.text,
      place,
      count: countable(metric.text),
    });
  }
  function rank(task: Task) {
    if (task.kind === "result") return task.count ? 2 : 3;
    if (task.suggestion?.source === "master") return 0;
    if (task.suggestion) return 1;
    return task.gap.tier === "Required" ? 4 : 5;
  }
  return { match, places, tasks: groupQuestions(tasks.sort((a, b) => rank(a) - rank(b))) };
}

// Keep user-supplied amounts, units, and qualifications together. Never estimate a
// baseline, pick a unit, or turn a change into a claimed improvement.
export function withResult(task: ResultTask, answer: string) {
  const fact = answer.trim().replace(/[.]$/, "").trim();
  if (!fact) return "";
  if (/[\r\n]/.test(fact)) throw Error("Enter one result at a time.");
  if (task.count) {
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)\+?$/.test(fact))
      throw Error("Enter a count, or edit the full bullet.");
    const start = task.metric.text.indexOf(task.count);
    return task.metric.text.slice(0, start) + fact + " " + task.metric.text.slice(start);
  }
  if (!/\d/.test(fact) || !/[\p{L}%₹$€£]/u.test(fact))
    throw Error("Include the unit or what you measured, or edit the full bullet.");
  return withMeasuredChange(
    task.metric.text.replace(/\.$/, "") + " (" + fact + ").",
    /before and after/i.test(task.metric.question),
  );
}

export function asSentence(notes: string) {
  const text = notes
    .trim()
    .replace(bullet, "")
    .replace(
      /^I (?=(?:built|added|used|worked|created|designed|tested|led|wrote|deployed|fixed|reduced|implemented|cut|developed|maintained|managed|automated|improved|analyzed|integrated|delivered|migrated|shipped)\b)/i,
      "",
    );
  if (!text) return "";
  return text[0].toUpperCase() + text.slice(1) + (/[.!?]$/.test(text) ? "" : ".");
}
