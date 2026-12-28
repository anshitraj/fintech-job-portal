import { bullet, type Resume } from "./resume.ts";
import { isNote, type Channel } from "./outreach.ts";

export type Pair = { detail: string; proof: string };
export type Pattern = { subject: string; body: string };
export type OutreachChannel = Exclude<Channel, "Cover letter">;

// Keep the playbook's wording separate from the model. Bracketed fields are
// resolved locally, so changing a job never needs a rewritten template.
const patterns: Record<OutreachChannel, string> = {
  "Cold email": "Hi [First name],\n\n[Proof]\n\n[Hook][Ask]\n\n[Name]\n[Link]",
  "LinkedIn message": "Hi [First name], [Proof]\n\n[Hook][Ask]\n[Link]",
  "X DM": "hey [First name], [Proof]\n[Hook][Ask]\n[Link]",
  "LinkedIn connection note": "Hi [First name], [Proof] [Hook]",
};
export function playbook(channel: OutreachChannel): Pattern {
  return {
    subject: channel === "Cold email" ? "[Role] at [Company]" : "",
    body: patterns[channel],
  };
}
export function askFor(channel: Channel, typos = 0) {
  if (channel === "Cold email") return "Does this role at [Company] include [Detail]?";
  if (channel === "LinkedIn message")
    return (
      (typos > 1 ? "Woudl" : "Would") +
      " I handle [Detail] in " +
      (typos ? "teh" : "the") +
      " [Role] position at [Company]?"
    );
  if (channel === "X DM")
    return (
      (typos > 1 ? "Doess" : "Does") +
      " " +
      (typos ? "teh" : "the") +
      " [Role] at [Company] handle [Detail]?"
    );
  return "";
}

export function achievementLines(text: string) {
  const clean = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const hasBullets = clean.some((s) => bullet.test(s));
  return [
    ...new Set(
      clean
        .filter((s) => !hasBullets || bullet.test(s))
        .map((s) => s.replace(bullet, "").trim())
        .filter(
          (s) =>
            s.length <= 650 &&
            s.split(/\s+/).length >= 4 &&
            !/[<>@]|(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)|\+?\d(?:[ ().-]*\d){8,}/i.test(
              s,
            ),
        ),
    ),
  ];
}
export function achievements(cv: Resume) {
  return [...achievementLines(cv.experience), ...achievementLines(cv.projects)].join("\n");
}
export function firstPerson(proof: string) {
  const opening = proof.match(
    /^(Built|Led|Cut|Developed|Managed|Reduced|Launched|Shipped|Created|Designed|Improved|Analyzed|Reconciled|Wrote|Rebuilt|Implemented|Delivered|Processed|Automated|Tested|Maintained|Increased|Grew|Saved|Coordinated|Helped|Worked|Ran|Owned|Made|Migrated|Audited|Reviewed|Supported|Trained|Resolved|Identified|Streamlined|Optimized|Prepared|Conducted|Partnered|Drove|Monitored|Tracked|Introduced|Integrated)\b/,
  );
  const line = opening ? "I " + proof[0].toLowerCase() + proof.slice(1) : proof;
  return line + (/[.!?]$/.test(line) ? "" : ".");
}

export type Slots = {
  company: string;
  role: string;
  name: string;
  contact: string;
  link: string;
  hook: string;
  ask: string;
};
export const tags = [
  "Company",
  "Role",
  "First name",
  "Name",
  "Detail",
  "Hook",
  "Proof",
  "Ask",
  "Link",
] as const;
export function renderPattern(channel: OutreachChannel, pattern: Pattern, pair: Pair, v: Slots) {
  const slots: Record<(typeof tags)[number], string> = {
    "First name": v.contact.trim().split(/\s+/)[0],
    Company: v.company.trim(),
    Role: v.role.trim(),
    Name: v.name.trim().split(/\s+/)[0],
    Link: v.link.trim(),
    Detail: pair.detail,
    Proof: firstPerson(pair.proof),
    Hook: v.hook.trim()
      ? v.hook.trim() + (pattern.body === patterns[channel] && !isNote(channel) ? " " : "")
      : isNote(channel)
        ? "I’d like to connect about " + pair.detail + " at " + v.company + "."
        : pattern.body === patterns[channel]
          ? ""
          : pair.detail,
    Ask: v.ask
      .trim()
      .replace(/\[(Company|Role|Detail)\]/g, (_, k) =>
        k === "Company" ? v.company : k === "Role" ? v.role : pair.detail,
      ),
  };
  const fill = (s: string) =>
    s.replace(/\[([^\]\n]+)\]/g, (match, key: string) =>
      Object.hasOwn(slots, key) ? slots[key as keyof typeof slots] : match,
    );
  let body = pattern.body;
  if (!slots["First name"]) body = body.replace(/^(?:hi|hey|hello) \[First name\],\s*/i, "");
  if (!slots.Link) body = body.replace(/\n\[Link\]$/, "");
  return { subject: channel === "Cold email" ? fill(pattern.subject) : "", body: fill(body) };
}

export function patternErrors(channel: OutreachChannel, pattern: Pattern) {
  const issues = [];
  if (!pattern.body.includes("[Proof]"))
    issues.push("Keep [Proof] for the original resume achievement.");
  if (!/\[(?:Hook|Detail|Ask)\]/.test(pattern.body))
    issues.push("Use [Hook] or [Detail] for the specific reason you’re writing.");
  if (!/\[(?:Company|Ask)\]/.test(pattern.body) && !isNote(channel))
    issues.push("Keep [Company] so each message uses the right employer.");
  if (
    /\[[^\]\n]*\]/.test(
      (pattern.subject + pattern.body).replace(/\[([^\]\n]+)\]/g, (m, k) =>
        tags.some((t) => t === k) ? "" : m,
      ),
    )
  )
    issues.push("Check the bracketed fields against the list of supported fields.");
  return issues;
}
