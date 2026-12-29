import { keywords } from "./match.ts";
import { bullet, sections, type Resume } from "./resume.ts";

export type Posting = { skills: string; description?: string };
type Tier = "Required" | "Responsibilities" | "Preferred" | "Tags";
export const weights = {
  Required: 3,
  Responsibilities: 2,
  Preferred: 1,
  Tags: 1,
} as const;
type Group = { tier: Tier; options: string[]; source: string };

// Explicit aliases only. A generic API is not evidence for REST, nor is GitHub proof of Git.
const concepts: Record<string, RegExp> = {
  Go: /\b(?:Go(?:lang)?|golang|GOLANG)\b(?![- ](?:to|live|getter|market|beyond|through|forward|above)\b)/,
  PostgreSQL: /\bpostgres(?:ql)?\b/i,
  "Node.js": /\bnode\.?js\b/i,
  "C++": /\bc\+\+(?!\w)/i,
  "C#": /\bc#(?!\w)/i,
  REST: /\bREST\b|\b(?:REST|Rest|rest)(?:ful|Ful|FUL|(?:[- ]based)?\s+(?:web\s+)?(?:APIs?|apis?|services?|endpoints?))\b/,
  API: /\bapis?\b/i,
  Microservices: /\bmicro[ -]?services?\b/i,
  "System design": /\bsystems? design\b/i,
  "Database design": /\bdatabase design\b|\bschema design\b/i,
  "CI/CD":
    /\bci\s*[/&-]\s*cd\b|\bcontinuous integration and (?:continuous )?(?:delivery|deployment)\b/i,
  Git: /\bgit\b/i,
  Monitoring: /\b(?:monitoring|monitored|observability|prometheus|grafana)\b/i,
  "Stress testing": /\bstress[- ]test(?:ed|s|ing)?\b/i,
  Testing: /\b(?:well[- ]tested|tests?|tested|testing)\b/i,
  Debugging: /\b(?:debug(?:ging|ged)?|troubleshoot(?:ing)?|root cause|traced|diagnosed)\b/i,
  "Code review": /\b(?:code reviews?|reviewed (?:code|pull requests))\b/i,
  Payments: /\bpayments?\b/i,
  Settlements: /\bsettlements?\b/i,
  Payouts: /\bpayouts?\b/i,
  Crypto: /\bcrypto(?:currenc(?:y|ies))?\b/i,
  Stablecoins: /\bstablecoins?\b/i,
  Agile: /\bagile\b/i,
  "AI coding assistants": /\b(?:ai coding assistants?|claude code|github copilot)\b/i,
  Backend: /\bback[- ]?end\b/i,
  "Machine learning": /\b(?:machine learning|ml)\b/i,
  Kubernetes: /\b(?:kubernetes|k8s)\b/i,
  AML: /\b(?:aml|anti[- ]money laundering)\b/i,
  KYC: /\b(?:kyc|know your customer)\b/i,
  "Financial modeling": /\bfinancial modell?ing\b/i,
  "Product management": /\bproduct management\b/i,
  "Data analysis": /\bdata (?:analysis|analytics)\b/i,
  "Power BI": /\bpower\s?bi\b/i,
  "Credit risk": /\bcredit risk\b/i,
  "Due diligence": /\bdue diligence\b/i,
  "Customer support": /\bcustomer (?:service|support)\b/i,
  "Business development": /\bbusiness development\b/i,
  "Asset management": /\basset management\b/i,
  Banking: /\bbanking\b/i,
  Sales: /\bsales\b/i,
  Marketing: /\bmarketing\b/i,
  Security: /\b(?:cyber)?security\b/i,
  NoSQL: /\bnosql\b/i,
  "Data pipelines": /\bdata pipelines?\b/i,
};
for (const name of "SQL MySQL Python Ruby Java Kotlin TypeScript JavaScript React Angular Rust Scala PHP Redis Kafka MongoDB DynamoDB Terraform Docker AWS GCP Azure GraphQL gRPC Spark Swift Solidity Django Hadoop Snowflake Blockchain Excel Tableau Salesforce Fraud Audit Accounting Trading Underwriting Reconciliation Compliance Lending Treasury Figma".split(
  " ",
))
  concepts[name] = new RegExp("\\b" + name + "\\b", "i");

function hits(text: string) {
  const found = Object.entries(concepts).flatMap(([name, re]) => {
    const match = re.exec(text);
    if (
      !match ||
      /\b(?:no|not|without|never|lack(?:ing)?|unfamiliar with|learning|want to learn)(?:\s+(?:experience|knowledge|work|worked|used|in|of|with|any|prior|using))*\s*$/i.test(
        text.slice(0, match.index),
      )
    )
      return [];
    return [{ name, start: match.index, end: match.index + match[0].length }];
  });
  return found.sort((a, b) => a.start - b.start);
}

export function supportedConcepts(source: string, replacement: string) {
  const supplied = new Set(hits(source).map((h) => h.name));
  return hits(replacement).every((h) => supplied.has(h.name));
}

function heading(line: string): Tier | "Ignore" | undefined {
  if (/^(?:required|must have|minimum|mandatory|essential)$/i.test(line)) return "Required";
  if (
    /^(?:preferred(?: qualifications| skills)?|nice[- ]to[- ]haves?|bonus(?: points)?|good to have|desirable(?: skills)?|pluses)$/i.test(
      line,
    )
  )
    return "Preferred";
  if (
    /^(?:(?:minimum|basic|required|key|essential|technical|your) )?(?:requirements|skills|qualifications|must[- ]haves?|experience|what (?:we(?:'re| are)? looking for|you(?:'ll| will)? (?:need|bring))|about you|who you are|what you have)$/i.test(
      line,
    )
  )
    return "Required";
  if (
    /^(?:your |key |job )?(?:responsibilities|duties|(?:about )?the role|what you(?:'ll| will)? do|what you'll work on)$/i.test(
      line,
    )
  )
    return "Responsibilities";
  if (
    /^(?:benefits|perks|about (?:the (?:company|role)|us)|what we offer|compensation|why join us|equal opportunity.*)$/i.test(
      line,
    )
  )
    return "Ignore";
}

// Group lists with an explicit choice ("X, Y or Z") while keeping "SQL and X or Y" separate.
function choices(line: string) {
  const list = hits(line);
  const groups: string[][] = [];
  for (let i = 0; i < list.length; i++) {
    const group = [list[i].name];
    let end = i;
    for (let j = i + 1; j < list.length; j++) {
      const join = line
        .slice(list[j - 1].end, list[j].start)
        .replace(/\s*\([^()]*\)/g, "")
        .trim();
      if (/^(?:,?\s*(?:or|and\/or)|\/)$/i.test(join)) {
        end = j;
        continue;
      }
      if (join !== ",") break;
      if (
        /^\s*(?:\([^()]*\))?\s*,?\s+or (?:a |an )?(?:similar|equivalent|comparable|other)\b/i.test(
          line.slice(list[j].end),
        )
      )
        end = j;
    }
    for (let j = i + 1; j <= end; j++) group.push(list[j].name);
    groups.push(group);
    i = end;
  }
  return groups;
}

export function requirements(job: Posting) {
  let section: Tier | "Ignore" = "Responsibilities";
  const groups: Group[] = [];
  for (const part of (job.description || "").slice(0, 35000).split(/[\n•;]+|(?<=[.!?])\s+|:\s+/)) {
    const line = part
      .trim()
      .replace(/^[-*]\s+|:$/g, "")
      .replace(/’/g, "'");
    if (!line) continue;
    const next = heading(line);
    if (next) {
      section = next;
      continue;
    }
    if (section === "Ignore") continue;
    const tier =
      /\b(?:preferred|a plus|bonus|optional|nice[- ]to[- ]have|desirable|advantageous|not required)\b/i.test(
        line,
      )
        ? "Preferred"
        : /\b(?:must|required|at least|proficiency in|strong understanding)\b/i.test(line)
          ? "Required"
          : section;
    for (const options of choices(line)) {
      // A REST API is one requirement, not two.
      if (options[0] === "API" && /\brest(?:ful)?[- ]apis?\b/i.test(line)) continue;
      if (options[0] === "Testing" && /stress[- ]testing/i.test(line)) continue;
      groups.push({ tier, options, source: line });
    }
  }
  const seen = new Set<string>();
  const unique: Group[] = [];
  // Explicit qualifications (even optional ones) take precedence over mentions in duties.
  const order = { Required: 0, Preferred: 1, Responsibilities: 2, Tags: 3 };
  for (const group of groups.sort((a, b) => order[a.tier] - order[b.tier])) {
    if (group.options.some((x) => seen.has(x))) continue;
    group.options.forEach((x) => seen.add(x));
    unique.push(group);
  }
  if (unique.length) return unique.sort((a, b) => weights[b.tier] - weights[a.tier]);
  return keywords(job.skills.replace(/\bgo\b/gi, "golang"), 64).map((term) => ({
    tier: "Tags" as const,
    options: [term],
    source: job.skills,
  }));
}

function evidenceLines(cv: Resume) {
  // Prefer a specific work example over a bare mention in the summary. A company
  // name in a structured role header isn't proof of the applicant's skills.
  const lines = sections.flatMap((key) =>
    cv[key]
      .split("\n")
      .map((s) => (key === "experience" && !bullet.test(s.trim()) ? s.split("|")[0] : s)),
  );
  lines.push(cv.title);
  lines.sort((a, b) => Number(bullet.test(b.trim())) - Number(bullet.test(a.trim())));
  return lines.map((line) => line.trim().replace(bullet, "")).filter(Boolean);
}

export function jobMatch(cv: Resume, job: Posting) {
  const groups = requirements(job);
  const evidence = new Map<string, string>();
  const fallback = groups[0]?.tier === "Tags";
  if (groups.length) {
    for (const line of evidenceLines(cv)) {
      const text = line
        .replace(/(?:https?:\/\/|(?:www\.)?(?:github|linkedin)\.com\/)\S+/gi, "")
        .replace(
          /\b(?:no (?:prior )?experience (?:using|with|in)|unfamiliar with|(?:never|not|haven['’]t|hasn['’]t|didn['’]t) (?:yet )?(?:use[ds]?|work(?:ed)? with|tried|learned|built with)|still learning|want to learn)\b[^.;]*/gi,
          "",
        );
      const names = fallback ? keywords(text, 180) : hits(text).map((x) => x.name);
      for (const name of names) if (!evidence.has(name)) evidence.set(name, line);
    }
  }
  let total = 0,
    earned = 0;
  const items = groups.map((group) => {
    const match = group.options.find((option) => evidence.has(option));
    total += weights[group.tier];
    if (match) earned += weights[group.tier];
    return {
      ...group,
      match,
      evidence: match ? evidence.get(match) : undefined,
    };
  });
  return {
    items,
    earned,
    total,
    score: total ? Math.round((100 * earned) / total) : null,
    fallback,
  };
}

// Reorder existing text using the same priority as the review. Never insert a target term.
export function priorityFor(job: Posting) {
  const groups = job.description ? requirements(job) : [];
  const values = new Map(
    groups.flatMap((g) => g.options.map((name) => [name, weights[g.tier]] as const)),
  );
  const cache = new Map<string, number>();
  return (line: string) => {
    if (!values.size) return 0;
    if (!cache.has(line))
      cache.set(
        line,
        hits(line).reduce((n, h) => n + (values.get(h.name) ?? 0), 0),
      );
    return cache.get(line)!;
  };
}
