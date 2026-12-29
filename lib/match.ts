import type { Job } from "./types";
const terms = [
  "pandas",
  "gcp",
  "docker",
  "spark",
  "golang",
  "kafka",
  "redis",
  "terraform",
  "prometheus",
  "grafana",
  "spring boot",
  "mysql",
  "mongodb",
  "grpc",
  "graphql",
  "django",
  "product management",
  "reconciliation",
  "regulatory",
  "cfa",
  "caia",
  "fintech",
  "accountant",
  "actuary",
  "economist",
  "architect",
  "assistant",
  "mathematician",
  "banker",
  "officer",
  "consultant",
  "specialist",
  "salesperson",
  "quant",
  "devops",
  "devsecops",
  "tester",
  "qa",
  "react",
  "software",
  "engineer",
  "developer",
  "engineering",
  "backend",
  "frontend",
  "full stack",
  "systems",
  "product",
  "manager",
  "designer",
  "design",
  "research",
  "analyst",
  "analytics",
  "data",
  "scientist",
  "machine learning",
  "ai",
  "javascript",
  "typescript",
  "react",
  "angular",
  "python",
  "java",
  "rust",
  "solidity",
  "ruby",
  "kotlin",
  "swift",
  "sql",
  "postgresql",
  "node",
  "aws",
  "azure",
  "kubernetes",
  "excel",
  "tableau",
  "figma",
  "salesforce",
  "kyc",
  "aml",
  "fraud",
  "risk",
  "compliance",
  "audit",
  "blockchain",
  "crypto",
  "payments",
  "defi",
  "trading",
  "accounting",
  "marketing",
  "sales",
  "operations",
  "credit",
  "lending",
  "security",
  "partnerships",
  "investment",
  "banking",
  "underwriting",
  "support",
  "customer",
  "success",
  "legal",
  "counsel",
  "business",
  "treasury",
  "quantitative",
  "tax",
  "finance",
  "growth",
  "acquisition",
  "recruiting",
  "people",
  "account",
  "executive",
  "director",
  "intern",
  "junior",
  "senior",
  "staff",
  "lead",
  "security",
  "ios",
  "android",
  "mobile",
  "developer relations",
  "strategy",
  "financial",
  "controller",
  "associate",
  "consultant",
  "specialist",
  "program",
  "business development",
  "asset management",
  "communications",
  "delivery",
  "content",
  "insurance",
  "wealth",
  "derivatives",
  "portfolio",
  "pricing",
  "cloud",
  "ux",
  "ui",
  "financial planning",
];
const normalize = (s: string) =>
  " " +
  s
    .replace(/\bGo\b|^go$/g, "golang")
    .toLowerCase()
    .replace(/front[ -]end/g, "frontend")
    .replace(/back[ -]end/g, "backend")
    .replace(/\b(sde|swe)\b/g, "software engineer")
    .replace(/\bml\b/g, "machine learning")
    .replace(/\bpm\b/g, "product manager")
    .replace(/[^a-z0-9]+/g, " ") +
  " ";
export function keywords(text: string, limit = 16) {
  const input = normalize(text);
  return [...new Set(terms)]
    .map((word) => ({ word, index: input.indexOf(" " + word + " ") }))
    .filter((t) => t.index >= 0)
    .sort((a, b) => a.index - b.index)
    .slice(0, limit)
    .map((t) => t.word);
}
export function overlap(job: Job, words: string[]) {
  const haystack = normalize([job.title, job.skills, job.sector].join(" "));
  const hits = words.filter((t) => haystack.includes(" " + t + " "));
  const skills = keywords(job.skills);
  const found = skills.filter((s) => words.includes(s));
  return {
    hits,
    skills,
    found,
    percent: words.length ? Math.round((hits.length * 100) / words.length) : 0,
  };
}
export function score(job: Job, words: string[]) {
  const title = normalize(job.title);
  const skills = " " + job.skills + " ";
  return words.reduce((sum, word, i) => {
    const term = " " + word + " ";
    const priority = i < 3 ? 2 : 1;
    return sum + priority * (title.includes(term) ? 6 : skills.includes(term) ? 1 : 0);
  }, 0);
}
export function readProfile(): { terms: string[]; link: string; headline: string } {
  return JSON.parse(sessionStorage.getItem("profile") || '{"terms":[],"link":"","headline":""}');
}
