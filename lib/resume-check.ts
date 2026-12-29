import { bullet, sections, type Resume } from "./resume.ts";
import { profileType, separateContacts } from "./resume-design.ts";
import { quantified, banned, outcome } from "./resume-playbook.ts";
import { keywords } from "./match.ts";

export function multipleSentences(text: string) {
  return /[.!?]\s+[\p{Lu}\d]/u.test(text.replace(/\b(?:e\.g|i\.e|U\.S|Dr|Inc|Ltd|vs)\./gi, ""));
}
export function samePoint(a: string, b: string) {
  const words = (s: string) => s.toLowerCase().match(/[\p{L}\d+#%]+/gu) ?? [];
  const x = words(a),
    y = words(b);
  if (!x.length || !y.length) return false;
  if (x.join(" ") === y.join(" ")) return true;
  if (Math.min(x.length, y.length) < 6) return false;
  const set = new Set(y);
  return new Set(x.filter((w) => set.has(w))).size / Math.max(new Set(x).size, set.size) >= 0.82;
}
function question(line: string) {
  if (/latency|speed|faster|load time|performance|query|queries|slow|cache/i.test(line))
    return "What were the before and after timings, measured under the same load?";
  if (/fail|outage|bug|incident|error|alert|reliab|retry/i.test(line))
    return "How often did this happen before and after the fix, over what period?";
  if (/payment|transfer|settlement|transaction|ledger|reconcil/i.test(line))
    return "How many transactions or accounts did this handle per day?";
  if (/cost|saved|automat|manual|hours/i.test(line))
    return "How much time or money did this save each week?";
  if (/test|coverage/i.test(line))
    return "How many cases did you cover, or what regression did the tests catch?";
  if (/api|request|service|traffic/i.test(line))
    return "What traffic did the service handle, or who used it?";
  return "Who used this, at what scale, and what changed for them?";
}
export type Work = "experience" | "projects" | "achievements";
export function checkLines(cv: Resume) {
  const seen = new Set<string>();
  const previous: string[] = [];
  const verbs = new Set<string>();
  return (["experience", "projects", "achievements"] as const).flatMap((section) =>
    cv[section].split("\n").flatMap((line, index) => {
      if (!bullet.test(line.trim())) return [];
      const text = line.trim().replace(bullet, "").trim();
      const verb = text.split(/\s+/)[0].toLowerCase();
      const key = text
        .toLowerCase()
        .replace(/[^\p{L}\d+#%]+/gu, " ")
        .trim();
      const repeated = seen.has(key) || previous.some((s) => samePoint(text, s));
      const measured = quantified(text);
      const notes: string[] = [];
      if (repeated)
        notes.push(
          "This repeats an earlier point. Describe a different contribution or remove it.",
        );
      else if (verbs.has(verb))
        notes.push(
          "You already started a bullet with “" +
            verb +
            "”. Choose a precise verb for this action.",
        );
      if (multipleSentences(text))
        notes.push("Keep one result per sentence. Split independent claims into separate bullets.");
      if (text.split(/\s+/).length > 28)
        notes.push("Try cutting context so the result fits in one or two lines.");
      const filler = text.match(banned)?.[0];
      if (filler) notes.push("Replace “" + filler + "” with what you actually did.");
      if (!measured) notes.push(question(text));
      verbs.add(verb);
      seen.add(key);
      if (text.split(/\s+/).length >= 6) previous.push(text);
      return [{ section, index, text, notes, measured, repeated }];
    }),
  );
}

// Keep an explainable checklist separate from the employer-specific skill coverage.
export function readiness(input: Resume, target: string) {
  const cv = separateContacts(input);
  const notes = checkLines(cv);
  const phone = cv.phone.replace(/\D/g, "");
  const social = [profileType(cv.github) === "github", profileType(cv.linkedin) === "linkedin"];
  const checks: [string, boolean][] = [
    ["Name and email", !!cv.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cv.email)],
    ["Phone", /^\+?[\d .()-]+$/.test(cv.phone) && phone.length >= 7 && phone.length <= 15],
    ["GitHub profile", social[0]],
    ["LinkedIn profile", social[1]],
    ["Experience or projects", !!(cv.experience.trim() || cv.projects.trim())],
    [
      "Dates for roles or education",
      /\b(?:19|20)\d{2}\b/.test([cv.education, cv.experience, cv.projects].join(" ")),
    ],
    ["Skills", !!cv.skills.trim()],
    ["Work or project bullets", notes.some((n) => n.section !== "achievements")],
    ["Distinct contributions", !!notes.length && !notes.some((n) => n.repeated)],
    [
      "Specific results in 60% of bullets",
      !!notes.length &&
        notes.filter((n) => n.measured || outcome.test(n.text)).length / notes.length >= 0.6,
    ],
    [
      "Plain language",
      !!notes.length &&
        !banned.test([cv.title, cv.summary, ...notes.map((n) => n.text)].join("\n")),
    ],
    ["One sentence per bullet", !!notes.length && !notes.some((n) => multipleSentences(n.text))],
  ];
  const words = keywords([cv.title, ...sections.map((k) => cv[k])].join(" "), 180);
  const terms = keywords(target, 64);
  const found = terms.filter((t) => words.includes(t));
  const missing = terms.filter((t) => !words.includes(t));
  const earned = checks.filter(([, ok]) => ok).length;
  return {
    checks,
    found,
    missing,
    terms,
    notes,
    score: Math.round((100 * earned) / checks.length),
    coverage: terms.length ? Math.round((100 * found.length) / terms.length) : null,
  };
}
