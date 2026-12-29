import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import he from "he";
import startups from "../lib/startups.json" with { type: "json" };
import { profiles, directory, hiringScore } from "../lib/companies.ts";
import { hiringStats } from "../lib/catalog.ts";
import { database, maxAge } from "../lib/database.mjs";
import { sources, endpoint } from "../lib/sources.mjs";
import { fromPage, jobLinks } from "../lib/career-pages.mjs";
import { normalize } from "../lib/normalize.mjs";
import { replaceBoard } from "../lib/refresh.mjs";
import { ycOpenings } from "../lib/yc.mjs";

process.env.NODE_ENV = "test";

test("YC profiles have distinct identities, local logos, valid source links and paired round evidence", () => {
  assert.ok(profiles.size >= 500);
  assert.equal(profiles.size, startups.length);
  for (const k of ["domain", "name", "slug"])
    assert.equal(new Set(startups.map((x) => x[k].toLowerCase())).size, startups.length);
  for (const x of startups) {
    assert.match(x.slug, /^[a-z0-9-]+$/);
    assert.match(x.domain, /^[a-z0-9.-]+$/);
    assert.match(x.stage, /^(Growth|Early)$/);
    assert.ok(x.country && x.batch);
    assert.equal(!!x.evidence, !!x.round, x.name);
    for (const link of [x.website, x.careers, x.evidence].filter(Boolean)) {
      const u = new URL(link);
      assert.equal(u.protocol, "https:");
      assert.ok(!u.password && !u.username && !u.port);
    }
    const logo = readFileSync(new URL("../public/marks/" + x.domain + ".png", import.meta.url));
    assert.equal(logo.subarray(1, 4).toString(), "PNG", x.name);
    if (x.feed) {
      const board = sources.find((s) => s.company === x.name);
      assert.equal(board.domain, x.domain);
      assert.ok(x.careers);
      assert.equal(board.provider + ":" + board.board, x.feed);
    }
  }
  assert.ok(startups.some((x) => x.country === "India" && x.sector === "Crypto & Web3"));
});

test("scores are weighted per listing, with no invented scores for zero openings", () => {
  assert.equal(hiringScore(), null);
  const stats = { total: 2, recent: 1, paid: 1, mode: 2, place: 2, contract: 1 };
  const score = hiringScore(stats);
  assert.equal(score.value, 6.5);
  assert.equal(score.factors.length, 5);
  assert.equal(hiringScore({ ...stats, recent: 2, paid: 2, contract: 2 }).value, 10);
});

test("company cards and scores exclude expired, stale, unlisted, wrong-board and blocked roles", () => {
  const source = sources.find((s) => s.key === "a-sift");
  const row = (id) => ({
    id,
    title: "Risk analyst " + id,
    jobUrl: "https://jobs.ashbyhq.com/sift/" + id,
    publishedAt: new Date().toISOString(),
    location: "London",
    employmentType: "Full-time",
  });
  replaceBoard(
    source,
    [
      row(1),
      row(2),
      row(3),
      row(4),
      { ...row(5), isListed: false },
      { ...row(6), jobUrl: "https://jobs.ashbyhq.com/other/6" },
    ],
    {},
  );
  const db = database();
  assert.equal(hiringStats("Sift")[0].total, 4);
  db.prepare("UPDATE jobs SET checked=? WHERE id='a-sift:2'").run(Date.now() - maxAge);
  db.prepare("UPDATE jobs SET expires=1 WHERE id='a-sift:3'").run();
  db.prepare("INSERT INTO blocked(job) VALUES('a-sift:4')").run();
  const card = () => directory().find((x) => x.name === "Sift");
  assert.equal(card().total, 1);
  assert.equal(card().score, 5);
  replaceBoard(source, [], {});
  assert.equal(card().score, null);
});

test("new employers must publish parseable application deadlines when supplied", () => {
  const source = sources.find((s) => s.key === "a-sift");
  const row = {
    id: "test",
    title: "Payments specialist",
    jobUrl: "https://jobs.ashbyhq.com/sift/test",
  };
  for (const deadline of ["invalid", "2020-04-30"]) {
    assert.equal(
      normalize(source, { ...row, application_deadline: deadline }, {}, Date.now()),
      undefined,
    );
  }
});

test("YC validates board, employer domain, job ID, application, schema and deadline", async () => {
  const source = sources.find((s) => s.provider === "yc");
  const board = endpoint(source);
  const company = {
    id: 2,
    slug: source.board,
    website: "https://" + source.domain,
    ycdc_status: "Active",
  };
  const companyUrl = "/companies/" + source.board;
  const job = {
    companyUrl,
    id: 6,
    title: "Engineer",
    url: companyUrl + "/jobs/xx-engineer",
    applyUrl: "https://account.ycombinator.com/authenticate",
  };
  const url = "https://www.ycombinator.com" + job.url;
  const schema = {
    "@type": "JobPosting",
    url,
    description: "Build payment APIs",
    datePosted: "2025-05-01",
  };
  const html = (p, s = {}) =>
    '<div data-page="' +
    he.encode(JSON.stringify({ props: { company, ...p } })) +
    '"></div><script type="application/ld+json">' +
    JSON.stringify(s) +
    "</script>";
  const boardHtml = html({ jobPostings: [job], relatedJobs: [{ ...job, id: 7 }] });
  const run = (detail, first = boardHtml) =>
    ycOpenings(source, async (u) => (u === board ? first : detail));
  const [ok] = await run(html({ job }, schema));
  assert.equal(ok.jobUrl, url);
  assert.ok(normalize(source, ok, {}, Date.now()));
  for (const bad of [
    html({ job: { ...job, id: 7 } }, schema),
    html({ job: { ...job, applyUrl: "https://invalid.com" } }, schema),
    html({ job, company: { ...company, website: "https://other.com" } }, schema),
    html({ job }, { ...schema, validThrough: "2001-12-01" }),
    "",
  ])
    assert.deepEqual(await run(bad), []);
});

test("Manatal requires a matching employer and job-specific application path", () => {
  const source = sources.find((s) => s.key === "m-mudrex");
  const id = "12345678-1234-1234-1234-123456789abc";
  const url = endpoint(source) + "jobs/" + id;
  const html =
    '<a href="' +
    url +
    '"></a><script type="application/ld+json">' +
    JSON.stringify({
      "@type": "JobPosting",
      title: "Analyst",
      description: "Review trades",
      hiringOrganization: { name: "Mudrex" },
    }) +
    "</script>";
  assert.equal(jobLinks(source, html).get(id), url);
  assert.equal(fromPage(source, id, url, html), undefined);
  const data = fromPage(source, id, url, html + '<a href="' + url + '/apply">Apply</a>');
  assert.ok(normalize(source, data, {}, Date.now()));
  assert.equal(normalize(source, { ...data, jobUrl: url + "2" }, {}, Date.now()), undefined);
});
