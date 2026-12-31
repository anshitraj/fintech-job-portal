import { bullet, sections, limits, type Resume } from "./resume.ts";
import { jobMatch, type Posting } from "./resume-match.ts";
import { profileType, separateContacts } from "./resume-design.ts";
import { quantified, banned, hasOutcome } from "./resume-playbook.ts";
import { keywords } from "./match.ts";

export function bulletSentences(text: string) {
  // Preserve decimal metrics, technical names and abbreviations like "U.S. banks".
  return text.split(
    /(?<!\b(?:[A-Z]\.){2,})(?<!\b(?:e\.g|i\.e|Dr|Mr|Mrs|Ms|Inc|Ltd|vs|Prof|St)\.)(?<=[.!?])\s+(?=[\p{Lu}\d])/u,
  );
}
export function multipleSentences(text: string) {
  return bulletSentences(text).length > 1;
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
export function question(line: string) {
  if (
    /\b(?:find|locate|diagnos\w*|trac\w*|investigat\w*|debug\w*|detect\w*|identify|pinpoint)\b/i.test(
      line,
    ) &&
    /mismatch|failure|failed|incident|error|bug|issue|discrepanc|outage/i.test(line)
  )
    return "How long did it take to find the problem before and after your change?";
  if (/\b(?:mentor\w*|train(?:ed|ing)|workshops?|onboard\w*)\b/i.test(line))
    return "How many people took part, and what could they do afterward?";
  if (/\b(?:automat\w*|manual|streamlin\w*)\b/i.test(line))
    return "How much manual work did this save per run or per week?";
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
      if (text.length > 95)
        notes.push("This may wrap in the PDF. Keep the result and trim background details first.");
      const filler = text.match(banned)?.[0];
      if (filler) notes.push("Replace “" + filler + "” with what you actually did.");
      if (!measured && !hasOutcome(text)) notes.push(question(text));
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
        notes.filter((n) => !n.repeated && (n.measured || hasOutcome(n.text))).length /
          notes.length >=
          0.6,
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

export function resumeScores(cv: Resume, job: Posting) {
  const ats = readiness(cv, job.skills);
  const match = jobMatch(cv, job);
  const lines = ats.notes;
  const measured = lines.filter((n) => n.measured && !n.repeated).length;
  const outcomes = lines.filter((n) => !n.measured && !n.repeated && hasOutcome(n.text)).length;
  const impact = lines.length ? Math.round((100 * (measured + outcomes)) / lines.length) : null;
  const tests = [
    ["Distinct contributions", lines.filter((n) => !n.repeated).length],
    ["Plain language", lines.filter((n) => !banned.test(n.text)).length],
    ["One sentence", lines.filter((n) => !multipleSentences(n.text)).length],
    ["28 words or fewer", lines.filter((n) => n.text.split(/\s+/).length <= 28).length],
    ["Varied openings", new Set(lines.map((n) => n.text.split(/\s+/)[0].toLowerCase())).size],
  ] as const;
  const writing = lines.length
    ? Math.round((100 * tests.reduce((sum, [, n]) => sum + n, 0)) / (tests.length * lines.length))
    : null;
  return {
    ats,
    match,
    measured,
    outcomes,
    tests,
    values: {
      "ATS readiness": ats.score,
      "Job match": match.score,
      Impact: impact,
      "Writing quality": writing,
    },
  };
}

export function metricPrompts(cv: Resume) {
  return checkLines(cv)
    .filter((n) => !n.measured)
    .map((n) => ({
      ...n,
      key: n.section + "-" + n.index,
      question: question(n.text),
    }));
}

// Only explicit edits to existing lines are accepted. Preserve section order and bullet markers.
export function applyMetrics(cv: Resume, answers: Record<string, string>) {
  const next = { ...cv };
  for (const item of metricPrompts(cv)) {
    const value = answers[item.key]?.trim();
    if (!value || value === item.text) continue;
    const line = value.replace(bullet, "").trim();
    if (!line || /[\r\n]/.test(line) || !/[\p{L}]{2,}\s+.+/u.test(line))
      throw new Error("Enter a full bullet on one line, or leave it blank to keep the original.");
    const lines = next[item.section].split("\n");
    lines[item.index] = lines[item.index].replace(
      /^(\s*[•●▪◦‣∙·*–—\-]\s+).*$/u,
      (_, prefix: string) => prefix + line,
    );
    next[item.section] = lines.join("\n");
  }
  for (const section of ["experience", "projects", "achievements"] as const)
    if (next[section].length > limits[section])
      throw new Error(
        "Shorten " +
          section +
          " by " +
          (next[section].length - limits[section]) +
          " characters before continuing.",
      );
  return next;
}
