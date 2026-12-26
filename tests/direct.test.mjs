import test from "node:test";
import assert from "node:assert/strict";
import { readOpening, directOpenings } from "../lib/direct.mjs";
import { normalize } from "../lib/normalize.mjs";
import { sources } from "../lib/sources.mjs";
import { listings } from "../lib/listings.mjs";
import { replaceBoard } from "../lib/refresh.mjs";
import { database } from "../lib/database.mjs";

process.env.NODE_ENV = "test";
const source = (board) => sources.find((s) => s.key === "d-" + board);
const now = Date.parse("2026-12-10");
const job = ([, title], company, extra = {}) =>
  '<script type="application/ld+json">' +
  JSON.stringify({
    "@type": "JobPosting",
    title,
    description: "Reconcile payments against the ledger.",
    hiringOrganization: { name: company },
    ...extra,
  }) +
  "</script>Apply now";
test("all curated employer links have a stable unique identifier and restricted destinations", () => {
  for (const [board, entries] of Object.entries(listings)) {
    const s = source(board);
    assert(s, board);
    assert.equal(new Set(entries.map((e) => e[0])).size, entries.length);
    for (const [id, title, jobUrl] of entries) {
      assert.equal(normalize(s, { id, title, jobUrl }, {}, now)?.[14], jobUrl);
      assert.equal(
        normalize(s, { id, title, jobUrl: jobUrl + "?redirect=other" }, {}, now),
        undefined,
      );
    }
  }
});
test("base salary is annual only, and variable compensation stays in context", () => {
  const s = source("decentro"),
    e = listings.decentro[0],
    salary = { currency: "INR", value: { unitText: "YEAR", minValue: 800000, maxValue: 1600000 } };
  const parse = (extra) =>
    readOpening(s, e, job(e, s.company, { baseSalary: salary, ...extra })).salaryRange;
  assert.equal(parse({}).min, 800000);
  assert.equal(parse({ description: "OTE includes variable pay" }), undefined);
  salary.value.unitText = "MONTH";
  assert.equal(parse({}), undefined);
});
test("an unavailable sibling keeps its old timestamp but a delisted role disappears", async () => {
  const s = source("decentro");
  const [a, b] = listings.decentro;
  replaceBoard(
    s,
    [a, b].map((e) => readOpening(s, e, job(e, s.company))),
    {},
  );
  const db = database();
  db.prepare("UPDATE jobs SET checked=42 WHERE source=?").run(s.key);
  const jobs = await directOpenings(s, async (url) => {
    if (url === a[2]) throw Error("timeout");
    return "";
  });
  replaceBoard(s, jobs, {});
  const kept = db.prepare("SELECT id,checked FROM jobs WHERE source=?").all(s.key);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].id, s.key + ":" + a[0]);
  assert.equal(kept[0].checked, 42);
});
test("employer, role, application status and deadline must agree", () => {
  const s = source("decentro"),
    e = listings.decentro[0];
  const run = (body) => readOpening(s, e, body);
  const valid = job(e, "Decentro");
  assert.equal(run(valid).title, e[1]);
  for (const invalid of [
    valid + " No longer accepting applications",
    job(e, "Other"),
    job(listings.decentro[2], "Decentro"),
    job(e, "Decentro", { directApply: false }),
    "",
  ]) {
    assert.equal(run(invalid), undefined);
  }
  assert.equal(
    normalize(s, run(job(e, "Decentro", { validThrough: "2026-11-30" })), {}, now),
    undefined,
  );
});
test("shared application pages only include advertised roles and disappear on removal", async () => {
  const s = source("yeno");
  const cards = await directOpenings(
    s,
    async () =>
      '<meta name="description" content="Open roles in design and growth."><h1>Careers at YeNo</h1>We are hiring',
  );
  assert.deepEqual(
    cards.map((c) => c.title),
    ["Design", "Growth"],
  );
  replaceBoard(s, cards, {});
  const count = () =>
    database().prepare("SELECT COUNT(*) n FROM jobs WHERE source='d-yeno'").get().n;
  assert.equal(count(), 2);
  replaceBoard(s, await directOpenings(s, async () => ""), {});
  assert.equal(count(), 0);
  await assert.rejects(
    directOpenings(s, async () => {
      throw Error("unavailable");
    }),
  );
});
test("the Getro board must still accept submissions for the reviewed job", () => {
  const s = source("bnb"),
    e = listings.bnb[0];
  const render = (currentJob) =>
    '<script id="__NEXT_DATA__">' +
    JSON.stringify({ props: { pageProps: { initialState: { jobs: { currentJob } } } } }) +
    "</script>" +
    job(e, s.company) +
    "Submit application";
  const j = { id: e[0], status: "active", visibility: "visible" };
  assert.equal(readOpening(s, e, render(j)).title, e[1]);
  for (const edit of [
    { id: "new" },
    { status: "archived" },
    { visibility: "hidden" },
    { closedAt: "2026-12-11" },
  ])
    assert.equal(readOpening(s, e, render({ ...j, ...edit })), undefined);
});
