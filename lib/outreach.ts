export const channels = [
  "Cold email",
  "LinkedIn message",
  "X DM",
  "LinkedIn connection note",
  "Cover letter",
] as const;
export type Channel = (typeof channels)[number];
export type Inputs = {
  name: string;
  contact: string;
  role: string;
  hook: string;
  proof: string;
  common: string;
  link: string;
  question: string;
  subject: string;
  voice: string;
};
export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
export const isNote = (channel: Channel) => channel === "LinkedIn connection note";
export const isDM = (channel: Channel) => channel === "LinkedIn message" || channel === "X DM";
export const recipients = ["Hiring manager", "Recruiter", "Founder", "Employee"] as const;
export type Recipient = (typeof recipients)[number];
export const goals = ["Consideration", "Referral", "Introduction", "Project review"] as const;
export type Goal = (typeof goals)[number];
export function countLabel(channel: Channel, body: string, recipient?: Recipient, goal?: Goal) {
  if (isNote(channel)) return Array.from(body).length + " / 199 characters · Aim for 120–190";
  const range =
    channel === "Cover letter"
      ? ""
      : channel === "X DM"
        ? "20–45"
        : goal === "Referral"
          ? "60–100"
          : channel === "Cold email"
            ? "75–120"
            : recipient === "Recruiter"
              ? "45–75"
              : recipient === "Founder"
                ? "35–70"
                : recipient === "Hiring manager"
                  ? "50–90"
                  : "45–90";
  return countWords(body) + " words" + (range ? " · Aim for " + range : "");
}

const generic =
  /\b(?:i saw|saw (?:your|the)|caught my eye|what made me write|this excites me|excited (?:about|to)|thrilled|stood out to me|i hope (?:this (?:email|message|note) finds you well|you(?:'re| are) (?:doing )?well)|i came across|i(?:'ve| have) been following|i(?:'m| am) reaching out|i wanted to reach out|passionate|results[- ]driven|dynamic|detail[- ]oriented|self[- ]starter|go[- ]getter|leverag(?:e[ds]?|ing)|synerg(?:y|ies)|spearhead(?:ed|ing)?|drive impact|value[- ]add|cutting[- ]edge|innovative(?: solutions)?|i believe i(?:'d| would) be a great fit|i(?:'d| would) be a great asset|pick your brain|mission resonates with me|aligns with my values|in today's (?:fast[- ]paced world|landscape)|i am confident that my skills|looking forward to hearing from you|please find attached my resume|let me know your thoughts|love what you(?:'re| are) building|love your content)\b|it(?:'s| is) not [^.!?]+[,;] it(?:'s| is) /i;
const banned = (text: string) => text.replaceAll("’", "'").match(generic)?.[0];
const links = /https?:\/\/[^\s]+/gi;
export function validUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      /^https?:$/.test(url.protocol) &&
      !!url.hostname &&
      !url.username &&
      !url.password &&
      !/\s/.test(value)
    );
  } catch {
    return false;
  }
}
function sentence(value: string) {
  const text = value.trim();
  return !text || /[.!?]$/.test(text) ? text : text + ".";
}
export function compose(channel: Channel, company: string, input: Inputs) {
  const first = input.name.trim().split(/\s+/)[0];
  const who = input.contact.trim().split(/\s+/)[0];
  const hook = sentence(input.hook),
    proof = sentence(input.proof),
    shared = sentence(input.common);
  const role = input.role.trim();
  if (channel === "Cover letter")
    return [
      new Date().toLocaleDateString("en-GB", { dateStyle: "long" }),
      company + " · " + role,
      "Dear hiring team,",
      "I’d like to join " + company + " as a " + role + ". " + hook,
      proof,
      "Thank you for considering my application. I’d be happy to discuss this work in more detail.",
      "Sincerely,\n" + input.name.trim(),
    ].join("\n\n");
  const greet =
    input.voice.trim().match(/^(hey|hi|hello)\b/i)?.[1] || (channel === "X DM" ? "hey" : "Hi");
  const hello = who ? greet + " " + who + "," : "";
  if (isNote(channel)) return [hello, hook, shared].filter(Boolean).join(" ");
  const ask = input.question.trim();
  const link = input.link.trim();
  const signature = [isDM(channel) ? "" : first, link].filter(Boolean).join("\n");
  return [hello, proof, [hook, shared].filter(Boolean).join(" "), ask, signature]
    .filter(Boolean)
    .join(isDM(channel) ? "\n" : "\n\n");
}
export function checkInputs(channel: Channel, v: Inputs) {
  if (channel === "Cover letter") return [];
  const issues: string[] = [];
  const hook = v.hook.trim();
  if (
    (isNote(channel) && countWords(hook) < 5) ||
    /^(?:i love|i like|i admire|big fan of) (?:your|the) (?:product|company|work|team|platform)[.!]?$/i.test(
      hook,
    )
  )
    issues.push("Mention a specific launch, post, feature or decision you noticed.");
  if (/[.!?]\s+[A-Z]/.test(hook) || hook.includes("?"))
    issues.push("Keep the observation to one sentence without a question.");
  if (!isNote(channel)) {
    if (!v.proof.trim()) issues.push("Include a specific example of your work.");
    if (v.link.trim() && !validUrl(v.link.trim()))
      issues.push("Use a full http or https proof link.");
  }
  return issues;
}

export function checkDraft(channel: Channel, subject: string, body: string) {
  const issues: string[] = [];
  if (!body.trim()) return ["Add your message."];
  if (channel === "Cover letter") return [];
  if (
    channel === "Cold email" &&
    (countWords(subject) < 3 ||
      countWords(subject) > 14 ||
      subject === subject.toUpperCase() ||
      /^(?:quick question|opportunity|job inquiry|following up|seeking advice)\b|[!?\r\n]/i.test(
        subject.trim(),
      ))
  )
    issues.push("Use a specific subject of 3–14 words.");
  const plain = body.replace(links, "");
  const problem = banned((channel === "Cold email" ? subject + "\n" : "") + plain);
  if (problem) issues.push("Replace “" + problem.trim() + "” with your own words.");
  if ((plain.match(/!+/g)?.length || 0) > 1) issues.push("Keep exclamation marks to one sentence.");
  const count = countWords(body);
  const questions = (plain.match(/\?/g) || []).length;
  if (isNote(channel)) {
    if (Array.from(body).length >= 200) issues.push("Shorten the note to 199 characters or fewer.");
    if (
      questions ||
      /\b(?:can you|could you|would you|please|refer me|let’s talk|book a call)\b/i.test(body)
    )
      issues.push("Save the ask for after they connect.");
    if (count < 5) issues.push("Explain what made you want to connect.");
  } else {
    const urls = body.match(links) ?? [];
    if (urls.length > 1 || urls.some((s) => !validUrl(s)))
      issues.push("Use at most one working link to your work.");
    if (questions > 1) issues.push("Keep one clear request.");
  }
  return issues;
}

export function gmailDraft(to: string, subject: string, body: string) {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: to.trim(),
    su: subject.trim(),
    body,
  });
  return "https://mail.google.com/mail/?" + params;
}
export type Thread = { sent: number[]; lastFact: string; closed: boolean };
export function followUp(thread: Thread, fact: string, now = Date.now()) {
  const { sent, closed, lastFact } = thread;
  if (!sent.length || closed || sent.length >= 3) return;
  const due = sent.at(-1)! + 4 * 86400000;
  const update = fact.trim();
  const normalize = (s: string) => s.toLowerCase().replace(/[\s.!?]+/g, " ");
  const needsFact =
    sent.length === 2 && (!update || normalize(update).trim() === normalize(lastFact).trim());
  const invalid = update && (banned(update) || update.includes("?") || countWords(update) > 30);
  const body =
    now < due || needsFact || invalid
      ? ""
      : update
        ? "One update since my last message. " +
          sentence(update) +
          " Happy to share more if that would help."
        : "Is the team still considering candidates for this role? I’d be happy to send over a relevant work sample if useful.";
  return { due, until: due + 3 * 86400000, body, needsFact, invalid: Boolean(invalid) };
}
