import test from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../lib/normalize.mjs";
import { database } from "../lib/database.mjs";
import { replaceBoard } from "../lib/refresh.mjs";
import { keywords, score } from "../lib/match.ts";
import { convert, since } from "../lib/types.ts";

process.env.NODE_ENV = "test";
const source = {
  provider: "g",
  board: "example",
  key: "g-example",
  domain: "example.org",
  company: "Example",
  sector: "Banking",
};
const base = {
  id: 1,
  title: "Senior Payments Engineer",
  absolute_url: "https://example.org/role",
  location: { name: "Hybrid – Bengaluru" },
  content: "&lt;p&gt;Build payments in Python.&lt;/p&gt;",
};
const now = Date.parse("2026-01-01T00:00:00Z");
const parse = (fields) => normalize(source, { ...base, ...fields }, { USD: 1 }, now);

test("closed, private and non-vacancy posts are discarded", () => {
  for (const fields of [
    { application_deadline: "2025-12-31" },
    { isListed: false },
    { title: "Future opportunities" },
    { title: "Chess Academy Interest Form" },
    { absolute_url: "" },
  ]) {
    assert.equal(parse(fields), undefined);
  }
});
test("replace feed atomically, retaining independent employers and removing closed jobs", () => {
  const db = database();
  const count = () => db.prepare("SELECT count(*) n FROM jobs").get().n;
  replaceBoard(
    source,
    [base, { ...base, id: 2 }, { ...base, id: 3, absolute_url: "https://example.org/role-2" }],
    {},
  );
  assert.equal(count(), 1);
  const row = db.prepare("SELECT * FROM jobs").get();
  assert.equal(row.region, "India");
  assert.equal(row.mode, "Hybrid");
  assert.equal(row.level, "Senior");
  assert.equal(row.currency, null);
  assert.match(row.description, /^Build payments/);
  replaceBoard(
    { ...source, key: "g-other", company: "Other", domain: "example.net" },
    [{ ...base, absolute_url: "https://example.net/careers" }],
    {},
  );
  assert.throws(() => replaceBoard(source, [null], {}));
  assert.equal(count(), 2);
  replaceBoard(source, [], {});
  assert.equal(count(), 1);
});
test("detect published base pay and skip hourly or uncertain compensation", () => {
  const location = { name: "San Francisco, CA" };
  assert.deepEqual(
    parse({ location, content: "Base salary $125,000 – $170,000 USD per year" }).slice(16, 19),
    [125000, 170000, "USD"],
  );
  assert.deepEqual(parse({ location, content: "Pay range $42–$48 per hour" }).slice(16, 19), [
    null,
    null,
    null,
  ]);
  assert.deepEqual(parse({ location, content: "Monthly pay $12,000–$13,000" }).slice(16, 19), [
    null,
    null,
    null,
  ]);
});
test("conversion preserves original ranges and handles missing FX quotes", () => {
  const job = { currency: "USD", low: 50000, high: 100000 };
  const rates = { rates: { USD: 1, INR: 80 } };
  assert.equal(convert(job, rates, "INR").top, 8000000);
  assert.equal(convert(job, rates, "Original").top, 100000);
  assert.equal(convert(job, rates, "ZZZ"), undefined);
  assert.equal(convert({ ...job, low: null }, rates, "USD"), undefined);
});
test("job titles outweigh incidental mentions when ranking", () => {
  const terms = keywords("Product Manager | payments · fraud · SQL");
  assert.deepEqual(terms, ["product", "manager", "payments", "fraud", "sql"]);
  assert.ok(
    score({ title: "Product Manager", skills: "" }, terms) >
      score({ title: "Analyst", skills: "sql fraud payments" }, terms),
  );
  assert.equal(score({ title: "Marketing Director", skills: "sales" }, terms), 0);
});
test("reject impostor links and suspicious fee requests", () => {
  assert.equal(parse({ absolute_url: "https://example.org.phishing.invalid/role" }), undefined);
  assert.equal(parse({ content: "Pay a refundable processing fee before the interview" }), undefined);
});
test("posting age distinguishes exact days from missing dates", () => {
  assert.equal(since(now - 2 * 86400000, now), "2 days ago");
  assert.equal(since(null, now), "");
});
