import { bullet, type Resume } from "./resume.ts";
import { isNote, type Channel, type Recipient, type Goal } from "./outreach.ts";

export type Pair = { detail: string; proof: string };
export type Pattern = { subject: string; body: string };
export type OutreachChannel = Exclude<Channel, "Cover letter">;

// All prose lives here or in a template the applicant wrote in this browser.
export function playbook(
  channel: OutreachChannel,
  recipient: Recipient = "Hiring manager",
  goal: Goal = "Consideration",
): Pattern {
  const intro =
    goal === "Referral" || goal === "Introduction"
      ? "I'm interested in the [Role] opening at [Company][Place]."
      : recipient === "Recruiter"
        ? "I'd like to be considered for the [Role] opening at [Company][Place]."
        : recipient === "Founder"
          ? "I'd like to join [Company][Place] in the [Role] role."
          : "I'm applying for the [Role] role at [Company][Place].";
  const body = {
    "Cold email":
      "[Greeting]" +
      intro +
      "\n\n[Background][Personal note][Proofs]\n\n[Ask]\n\nThanks,\n[Name][Signature link]",
    "LinkedIn message":
      "[Greeting]" + intro + "\n\n[Background][Proofs]\n\n[Personal note][Ask][Signature link]",
    "X DM":
      "[Greeting]I'm interested in the [Role] opening at [Company].\n\n[Background][Proofs]\n\n[Personal note][Ask][Signature link]",
    "LinkedIn connection note":
      "[Greeting][Reason] I'd like to connect about the [Role] opening at [Company].",
  }[channel];
  return { subject: channel === "Cold email" ? "[Role][City] | [Full name]" : "", body };
}
export function askFor(
  channel: Channel,
  recipient: Recipient = "Hiring manager",
  goal: Goal = "Consideration",
) {
  if (isNote(channel)) return "";
  const short = channel === "X DM";
  if (goal === "Referral")
    return short
      ? "Would you be open to referring me?"
      : "Would you be comfortable referring me for this role? I'm happy to send my resume first so you can decide.";
  if (goal === "Introduction" || (recipient === "Employee" && goal === "Consideration"))
    return short
      ? "Who should I speak to about the role?"
      : "Could you point me to the person hiring for this role?";
  if (goal === "Project review")
    return short
      ? "Open to a quick look at my work?"
      : "Would you be open to taking a look at a sample of my work?";
  if (short) return "Would this background fit what you need?";
  if (recipient === "Recruiter")
    return "If my background fits, could we set up a short call about the role?";
  if (recipient === "Founder")
    return "Would this experience be useful to your team? I can send over a short example.";
  return channel === "Cold email"
    ? "I'd be happy to walk you through this work and how I'd approach it on your team."
    : "Happy to share my resume and talk through the work if that would be useful.";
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
    /^(Built|Led|Cut|Developed|Managed|Reduced|Launched|Shipped|Created|Designed|Improved|Analyzed|Reconciled|Wrote|Rebuilt|Implemented|Delivered|Processed|Automated|Tested|Maintained|Increased|Grew|Saved|Coordinated|Helped|Worked|Ran|Owned|Made|Migrated|Audited|Reviewed|Supported|Trained|Resolved|Identified|Streamlined|Optimized|Prepared|Conducted|Partnered|Drove|Monitored|Tracked|Introduced|Integrated|Modeled|Modelled|Detected|Found|Used|Investigated|Reworked|Set up)\b/,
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
  location?: string;
  background?: string;
  additional?: string[];
};
export const tags = [
  "Company",
  "Role",
  "First name",
  "Name",
  "Full name",
  "Location",
  "Detail",
  "Hook",
  "Personal note",
  "Proof",
  "Proofs",
  "Ask",
  "Link",
  "Greeting",
  "Background",
  "Place",
  "City",
  "Reason",
  "Signature link",
] as const;
export function renderPattern(channel: OutreachChannel, pattern: Pattern, pair: Pair, v: Slots) {
  const first = v.contact.trim().split(/\s+/)[0];
  const location = v.location?.trim() || "";
  const intro = channel === "X DM" ? "hey" : "Hi";
  const note = isNote(channel);
  const facts = [...new Set([pair.proof, ...(v.additional || [])].filter(Boolean))].slice(0, 3);
  const email = channel === "Cold email";
  const proof = pair.proof ? firstPerson(pair.proof) : "";
  const slots: Record<(typeof tags)[number], string> = {
    "First name": first,
    Greeting: intro + (first ? " " + first : "") + (note ? ", " : ",\n\n"),
    Company: v.company.trim(),
    Role: v.role.trim(),
    Name: v.name.trim().split(/\s+/)[0],
    "Full name": v.name.trim(),
    Location: location,
    City: location ? ", " + location : " at " + v.company.trim(),
    Place: location ? " in " + location : "",
    Link: v.link.trim(),
    "Signature link": v.link.trim() ? "\n" + v.link.trim() : "",
    Detail: pair.detail,
    Proof: proof,
    Proofs:
      email && facts.length > 1
        ? "Here’s what I’ve worked on.\n\n" + facts.map((s) => "- " + s).join("\n")
        : facts.map(firstPerson).join("\n\n"),
    Hook: v.hook.trim(),
    "Personal note": v.hook.trim() ? v.hook.trim() + "\n\n" : "",
    Reason: v.hook.trim() || proof,
    Background: v.background?.trim() ? v.background.trim() + "\n\n" : "",
    Ask: v.ask.trim(),
  };
  const fill = (s: string) =>
    s.replace(/\[([^\]\n]+)\]/g, (match, key: string) =>
      Object.hasOwn(slots, key) ? slots[key as keyof typeof slots] : match,
    );
  return { subject: email ? fill(pattern.subject) : "", body: fill(pattern.body) };
}

export function patternErrors(channel: OutreachChannel, pattern: Pattern) {
  const issues = [];
  if (!isNote(channel) && !/\[(Proofs?|Reason)\]/.test(pattern.body))
    issues.push("Include [Proof] for one example or [Proofs] for all selected examples.");
  if (!/\[(Company|Role)\]/.test(pattern.body))
    issues.push("Include [Company] or [Role] to identify the opening.");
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
