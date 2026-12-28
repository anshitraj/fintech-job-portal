import test from "node:test";
import assert from "node:assert/strict";
import { database } from "../lib/database.mjs";
import { historyFor, track } from "../lib/history.ts";
import { shortlist, recommend } from "../lib/recommend.ts";
import { cleanQuery, searchFilter } from "../lib/search.ts";
import { notifySubscribers } from "../lib/alerts.ts";
import { askFor, playbook, renderPattern } from "../lib/playbook.ts";
import { checkDraft } from "../lib/outreach.ts";
process.env.NODE_ENV = "test";
const db = database();
const sample = {
  id: "p",
  title: "Payments analyst",
  description: "Investigate payment failures with SQL.",
  company: "Demo",
  location: "Bengaluru",
  region: "India",
  mode: "Hybrid",
  skills: "payments sql",
  high: 10000,
  currency: "USD",
  posted: Date.now(),
};
function add(id, mode = "Hybrid") {
  db.prepare(
    "INSERT INTO jobs (id,title,company,location,skills,mode,checked) VALUES(?,?,?,?,?,?,?)",
  ).run(id, sample.title, sample.company, sample.location, sample.skills, mode, Date.now());
}
test("stage history survives removal from the public feed and remains private", () => {
  add("a");
  assert.equal(track("u", "a", "Applied"), true);
  track("u", "a", "Applied");
  db.exec("DELETE FROM jobs WHERE id='a'");
  assert.equal(track("other", "a", "Interview"), false);
  assert.equal(track("u", "a", "Interview"), true);
  assert.equal(historyFor("other").length, 0);
  const [r] = historyFor("u");
  assert.equal(r.title, sample.title);
  assert.deepEqual(
    r.events.map((e) => e.stage),
    ["Interview", "Applied"],
  );
  track("u", "a", "remove");
  assert.deepEqual(historyFor("u"), []);
});
test("saved search matches directory with alias, salary conversion, time and filters", () => {
  const raw = cleanQuery(
    "page=3&location=bangalore&job=z&min=800000&days=1&mode=Hybrid&q=payments&currency=INR",
  );
  assert.doesNotMatch(raw, /page=|job=/);
  const accepts = searchFilter(new URLSearchParams(raw), { USD: 1, INR: 85 });
  assert.equal(accepts(sample), true);
  for (const edit of [
    { mode: "Remote" },
    { posted: null },
    { high: 5000 },
    { location: "Berlin" },
    { currency: "XYZ" },
  ])
    assert.equal(accepts({ ...sample, ...edit }), false);
});
test("subscriber gets each opening once across searches, excluding applications and unrelated jobs", async () => {
  Object.assign(process.env, {
    SITE_URL: "https://example.org",
    SMTP_URL: "smtp://127.0.0.1",
    MAIL_FROM: "jobs@example.org",
  });
  add("a");
  add("b");
  add("c", "Remote");
  track("u", "b", "Applied");
  const now = Date.parse("2026-12-23T02:30:00Z");
  db.prepare("INSERT INTO seen SELECT id,? FROM jobs").run(now - 10000);
  db.exec(
    "INSERT INTO alerts VALUES('u','a@example.invalid',NULL,1,0,0,0);INSERT INTO searches(owner,label,query,alerts) VALUES('u','one','mode=Hybrid',1),('u','two','q=payments&mode=Hybrid',1),('u','off','mode=Remote',0)",
  );
  const received = [];
  await notifySubscribers(now, async (_to, m) => received.push(m.jobs.map((j) => j.id)));
  assert.deepEqual(received, [["a"]]);
});
test("Gemini shortlist rejects hallucinated evidence, wrong indices and repeated suggestions", async () => {
  const profile = "SQL payments analyst";
  assert.deepEqual(shortlist([sample], profile), ["p"]);
  const match = { index: 0, skill: "SQL", evidence: "payment failures" };
  const results = [
    { ...match, index: 10 },
    { ...match, evidence: "imaginary" },
    { ...match, skill: "CEO" },
    match,
    match,
  ];
  const ranked = await recommend(
    profile,
    [sample],
    { url: "https://example.invalid", key: "dummy" },
    async () =>
      Response.json({
        candidates: [
          { finishReason: "STOP", content: { parts: [{ text: JSON.stringify(results) }] } },
        ],
      }),
  );
  assert.deepEqual(ranked, [{ id: "p", skill: "SQL", evidence: "payment failures" }]);
});
test("short drafts pass without filler and intentional typos touch DM questions only", () => {
  for (const channel of ["Cold email", "LinkedIn message", "X DM"]) {
    const render = (n) =>
      renderPattern(
        channel,
        playbook(channel),
        { proof: "Cut reconciliation from 95 to 30 minutes", detail: "payment failures" },
        {
          company: "Stripe",
          role: "Payments Analyst",
          name: "Anika",
          contact: "",
          hook: "",
          link: "",
          ask: askFor(channel, n),
        },
      );
    const draft = render(0);
    assert.deepEqual(checkDraft(channel, draft.subject, draft.body), []);
    assert.match(draft.body, /^I cut reconciliation from 95 to 30 minutes\./);
    assert.doesNotMatch(draft.body, /teh|caught my eye|I saw|excites/i);
    if (channel === "Cold email") assert.deepEqual(render(2), draft);
    else {
      assert.match(render(1).body, /teh/);
      assert.match(render(2).body, /Woudl|Doess/);
      assert.match(render(2).body, /Payments Analyst/);
    }
    for (const opener of ["I saw the opening.", "It caught my eye.", "This excites me."])
      assert.ok(checkDraft(channel, draft.subject, opener + " " + draft.body).length);
  }
});
