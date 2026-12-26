import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { database } from "../lib/database.mjs";
import { sources } from "../lib/sources.mjs";
import { normalize } from "../lib/normalize.mjs";
import { jobLinks, fromPage, workableJobs, breezyJobs } from "../lib/career-pages.mjs";
import { sharedOn, discovery } from "../lib/discovery.mjs";
import { replaceBoard } from "../lib/refresh.mjs";
process.env.NODE_ENV = "test";
const source = (key) => sources.find((s) => s.key === key);
const board = source("y-case");
const page = (overrides = {}) =>
  '<script type="application/ld+json">' +
  JSON.stringify({
    "@graph": [
      {
        "@type": "JobPosting",
        identifier: { value: "abc0123" },
        title: "Risk Manager",
        hiringOrganization: { name: "CASE Platforms" },
        description: "<p>Risk monitoring and control.</p>",
        datePosted: "2026-02-12",
        jobLocation: [
          { address: { addressLocality: "Bengaluru", addressCountry: "IN" } },
          { address: { addressLocality: "Hybrid", addressCountry: "IN" } },
        ],
        ...overrides,
      },
    ],
  }) +
  "</script>";
const url = "https://binary.so/abc0123";
test("only configured board paths are eligible for job details", () => {
  const html =
    '<a href="/abc0123?src=xx"><a href="https://other.invalid/abc0123"><a href="https://test@binary.so/abc0123"><a href="/about"><a href="/abc0123#fragment">';
  assert.deepEqual([...jobLinks(board, html)], [["abc0123", url]]);
  assert.deepEqual(
    [...jobLinks(source("k-cashfree"), '<a href="/other/222-fake"><a href="/cashfree/153-role">')],
    [["153", "https://careers.kula.ai/cashfree/153-role"]],
  );
  assert.deepEqual(
    [
      ...jobLinks(
        source("t-careers.bitrefill.com"),
        '<a href="https://careers.bitrefill.com/jobs/9912-engineer">',
      ),
    ],
    [["9912", "https://careers.bitrefill.com/jobs/9912-engineer"]],
  );
});
test("posting requires matching organization and id, with valid deadline and exact host", () => {
  const job = fromPage(board, "abc0123", url, page());
  assert.equal(job.workplaceType, "Hybrid");
  assert.equal(job.location, "Bengaluru, India");
  assert.equal(job.descriptionPlain, "Risk monitoring and control.");
  assert.equal(fromPage(board, "wrong", url, page()), undefined);
  assert.equal(
    fromPage(board, "abc0123", url, page({ hiringOrganization: { name: "Unknown" } })),
    undefined,
  );
  const parse = (details) => normalize(board, details, {}, Date.parse("2026-12-26"));
  assert.equal(parse(job)[11], Date.parse("2026-02-12"));
  assert.equal(parse({ ...job, jobUrl: "https://other.invalid/abc0123" }), undefined);
  assert.equal(parse({ ...job, jobUrl: "https://binary.so/other" }), undefined);
  assert.equal(parse(fromPage(board, "abc0123", url, page({ validThrough: "2026-02-13" }))), undefined);
});
test("one Workable opening keeps all public locations, and Breezy rejects another board", () => {
  const item = {
    shortcode: "AC15",
    title: "Manager",
    url: "https://apply.workable.com/j/AC15",
    country: "United Kingdom",
  };
  const jobs = workableJobs({
    jobs: [
      { ...item, city: "London" },
      { ...item, city: "Cardiff" },
    ],
  });
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].location, "London, United Kingdom; Cardiff, United Kingdom");
  assert.ok(normalize(source("u-starling-bank"), jobs[0], {}, Date.now()));
  assert.deepEqual(
    breezyJobs(source("b-busha"), [{ company: { friendly_id: "another" }, id: "1234" }]),
    [],
  );
});
test("cross-posts share one active record and cannot resurrect a closed posting", () => {
  const id = "g-stripe:8190057";
  assert.deepEqual(discovery(id), ["LinkedIn", "X"]);
  for (const value of ["Social", "X", "LinkedIn"]) assert.equal(sharedOn(id, value), true);
  assert.equal(sharedOn("other", "Social"), false);
  const stripe = source("g-stripe");
  const job = {
    id: 8190057,
    title: "Account Executive",
    absolute_url: "https://stripe.com/jobs/x",
    location: { name: "LOCATION" },
    offices: [{ name: "India Locations" }],
  };
  const db = database();
  replaceBoard(stripe, [job, job], {});
  assert.equal(db.prepare("select location from jobs where id=?").get(id).location, "India");
  replaceBoard(stripe, [], {});
  assert.equal(db.prepare("select count(*) n from jobs where id=?").get(id).n, 0);
});
test("mixed-sector companies only contribute relevant postings and matching images exist", () => {
  const src = source("a-ElevenLabs");
  assert.equal(
    normalize(
      src,
      { id: "abc", jobUrl: "https://jobs.ashbyhq.com/ElevenLabs/abc", title: "Voice Designer" },
      {},
      Date.now(),
    ),
    undefined,
  );
  for (const s of sources) {
    const bytes = readFileSync(new URL("../public/marks/" + s.domain + ".png", import.meta.url));
    assert.equal(bytes.subarray(1, 4).toString(), "PNG", s.domain);
  }
});
test("deduplicate Paytm Payments cards using the newer role and skip empty descriptions", () => {
  const src = source("l-paytmpayments");
  const row = (id, stamp) => ({
    id,
    hostedUrl: "https://jobs.lever.co/paytmpayments/" + id,
    createdAt: stamp,
    text: "Risk analyst",
    descriptionPlain: "Review merchant risk and transaction histories. " + id,
    location: "Mumbai",
  });
  replaceBoard(
    src,
    [row("a", 1), row("b", 2), { ...row("c", 3), text: "Another role", descriptionPlain: "" }],
    {},
  );
  assert.deepEqual(
    database()
      .prepare("select id from jobs where source=?")
      .all(src.key)
      .map((j) => j.id),
    ["l-paytmpayments:b"],
  );
});
