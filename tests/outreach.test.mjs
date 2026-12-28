import test from "node:test";
import assert from "node:assert/strict";
import { compose, checkDraft, checkInputs, gmailDraft, followUp } from "../lib/outreach.ts";

const info = {
  name: "Anika Rao",
  contact: "Alex",
  role: "Payments analyst",
  voice: "Hey Kim,",
  hook: "I tried the new payout report and noticed the refund column moves when I switch currencies.",
  proof: "I worked on a similar export at my bank and cut manual checks from 30 minutes to five.",
  common: "",
  link: "https://example.com/work?id=3&v=4",
  question: "Is this part of the work your team owns?",
  subject: "Payments analyst, a payout report detail",
};
test("personalized message uses the supplied facts, greeting and a single question", () => {
  for (const channel of ["Cold email", "LinkedIn message", "X DM"]) {
    const body = compose(channel, "Demo", info);
    assert.match(body, /^Hey Alex,/);
    assert.ok(body.includes(info.proof));
    assert.deepEqual(checkInputs(channel, info), []);
    assert.deepEqual(checkDraft(channel, info.subject, body), []);
    assert.equal(checkDraft(channel, info.subject, body + " How about tomorrow?").length > 0, true);
  }
});
test("connection note skips the pitch, question and links and stays under 200 characters", () => {
  const channel = "LinkedIn connection note",
    note = compose(channel, "Demo", info);
  assert.equal(note, "Hey Alex, " + info.hook);
  assert.deepEqual(checkDraft(channel, "", note), []);
  assert.ok(checkDraft(channel, "", note + " Can you refer me?").length);
  assert.ok(checkDraft(channel, "", note.padEnd(200, "x")).length);
});
test("block missing evidence, generic hooks, empty subjects, filler and overlong drafts", () => {
  const draft = compose("Cold email", "Demo", info);
  for (const changes of [
    { hook: "I love your company." },
    { proof: "I built a reporting tool.", link: "" },
    { question: "Let’s chat." },
    { link: "javascript:alert(1)" },
  ])
    assert.ok(checkInputs("Cold email", { ...info, ...changes }).length);
  for (const subject of ["", "Quick question for you", "OPPORTUNITY AT YOUR COMPANY", "Test"])
    assert.ok(checkDraft("Cold email", subject, draft).length);
  for (const extra of [
    "I hope this email finds you well.",
    "I’m reaching out to you.",
    "It’s not a feature, it’s a service.",
    "Hello! Thanks!",
    "a ".repeat(155),
  ])
    assert.ok(checkDraft("Cold email", info.subject, extra + " " + draft).length);
});
test("Gmail gets edited subject and exact body, with no automatic send", () => {
  const body = compose("Cold email", "Demo", info);
  const u = new URL(gmailDraft("alex@example.com", "My edit & new idea", body));
  assert.equal(u.searchParams.get("su"), "My edit & new idea");
  assert.equal(u.searchParams.get("body"), body);
  assert.equal(u.searchParams.get("view"), "cm");
});
test("no early nudges, stop after two, require a new fact on second", () => {
  const day = 86400000;
  const thread = { sent: [day], lastFact: "", closed: false };
  assert.equal(followUp(thread, "", 4 * day).body, "");
  assert.ok(followUp(thread, "", 5 * day).body);
  assert.equal(followUp({ ...thread, closed: true }, "", 6 * day), undefined);
  thread.sent.push(6 * day);
  thread.lastFact = "I shipped a fix.";
  assert.ok(followUp(thread, "i shipped a fix", 11 * day).needsFact);
  assert.ok(followUp(thread, "I published a benchmark.", 11 * day).body);
  thread.sent.push(11 * day);
  assert.equal(followUp(thread, "", 16 * day), undefined);
});
