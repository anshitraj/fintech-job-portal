import { test } from "node:test";
import assert from "node:assert/strict";
import { jobSchema, pageMeta, safeJson, jobPath, pageSegment, companyPath } from "../lib/seo.ts";
import { portalRequest } from "../lib/request.ts";
import robots from "../app/robots.ts";
const origin = "https://portal.example";
process.env.SITE_URL = origin;
test("encoded job identifiers and multiword company names round-trip once", () => {
  for (const value of [
    "g-employer:6307225004",
    "a-employer:38%2F23",
    "Solana Labs",
    "Bank & Co",
    "Crédit Paris",
  ]) {
    for (const path of [jobPath, companyPath])
      assert.equal(pageSegment(path(value).split("/").at(-1)), value);
  }
  assert.equal(pageSegment("%zz"), "");
});
test("same site sibling origins cannot perform cookie-authenticated writes", () => {
  const request = (headers) =>
    portalRequest(
      new Request(origin + "/api/library", {
        headers: { "content-type": "application/json; charset=utf-8", origin, ...headers },
      }),
    );
  assert.ok(request({}));
  assert.ok(!request({ origin: "https://other.portal.example" }));
  assert.ok(!request({ "sec-fetch-site": "cross-site" }));
  assert.ok(!request({ "content-type": "application/jsonp" }));
});
test("only public listings get canonical URLs and private routes are excluded from discovery", () => {
  const path = jobPath("new:abc?123");
  assert.equal(
    pageMeta(path, "title", "desc").alternates.canonical,
    origin + "/jobs/new%3Aabc%3F123",
  );
  assert.equal(robots().sitemap, origin + "/sitemap.xml");
  assert.ok(robots().rules.disallow.includes("/dashboard"));
  delete process.env.SITE_URL;
  assert.equal(robots().rules.disallow, "/");
});
test("job schema omits missing dates, ambiguous regions and expired jobs and escapes embedded data", () => {
  const job = {
    title: "Analyst</script>",
    description: "SQL <img>\nInvestigate refunds.",
    company: "One",
    type: "Full-time",
    location: "Mumbai",
    region: "India",
    posted: Date.now() - 10000,
  };
  const schema = jobSchema(job);
  assert.equal(schema.employmentType, "FULL_TIME");
  assert.equal(schema.jobLocation.address.addressCountry, "India");
  assert.doesNotMatch(safeJson(schema), /<\/script>|<img>/);
  assert.equal(JSON.parse(safeJson(schema)).title, job.title);
  for (const change of [
    { posted: null },
    { expires: 1 },
    { region: "" },
    { mode: "Remote" },
    { location: "Mumbai; London" },
    { description: "" },
  ])
    assert.equal(jobSchema({ ...job, ...change }), undefined);
  assert.equal(
    jobSchema({ ...job, mode: "Remote", location: "Remote, India" }).jobLocationType,
    "TELECOMMUTE",
  );
});
