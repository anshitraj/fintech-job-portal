import test from "node:test";
import assert from "node:assert/strict";
import { offer } from "../lib/plans.ts";
import { membership, consume, remaining } from "../lib/membership.ts";
import { confirm } from "../lib/billing.ts";
import { database } from "../lib/database.mjs";
import { rework } from "../lib/rework.ts";
import { readResume, empty, importText } from "../lib/resume.ts";
import { pdf } from "../lib/pdf.mjs";
process.env.NODE_ENV = "test";
test("server catalog prices in paise, correct billing modes and currency allowlist", () => {
  assert.equal(offer("basic", "inr", "monthly").amount, 19900);
  assert.equal(offer("basic", "inr", "pass").pass, false);
  assert.equal(offer("starter", "inr", "monthly").amount, 49900);
  assert.equal(offer("pro", "inr", "monthly").amount, 149900);
  assert.equal(offer("pro", "usd", "pass").amount, 5700);
  assert.equal(offer("starter", "inr", "pass").recurring, false);
  assert.equal(offer("pro", "fake", "monthly"), undefined);
  assert.equal(offer("constructor", "inr", "pass"), undefined);
});
test("checkout confirmation validates amount, currency, payment, and owner and handles retries", async () => {
  const session = {
    client_reference_id: "a",
    id: "session",
    metadata: { tier: "basic", cycle: "monthly", currency: "inr", product: "fintech-jobs" },
    mode: "payment",
    payment_status: "paid",
    amount_total: 19900,
    currency: "inr",
  };
  for (const changes of [
    { amount_total: 1 },
    { payment_status: "unpaid" },
    { currency: "usd" },
    { client_reference_id: "b" },
  ])
    assert.equal(await confirm({}, { ...session, ...changes }, "a"), false);
  assert.equal(membership("a"), null);
  for (let i = 0; i < 2; i++) assert.equal(await confirm({}, session, "a"), true);
  assert.equal(database().prepare("SELECT COUNT(*) n FROM memberships WHERE owner='a'").get().n, 1);
  assert.equal(membership("a").tier, "basic");
  assert.equal(membership("b"), null);
});
test("paid period expiry falls back to lifetime, counters are per owner", () => {
  const db = database();
  db.prepare("INSERT INTO memberships VALUES ('basic','x','basic',NULL,NULL,NULL)").run();
  db.prepare("INSERT INTO memberships VALUES ('pro','x','pro',?,NULL,NULL)").run(Date.now() + 60000);
  assert.equal(membership("x").tier, "pro");
  db.prepare("UPDATE memberships SET until=1 WHERE id='pro'").run();
  assert.equal(membership("x").tier, "basic");
  assert.ok(consume("x", "basic"));
  assert.ok(consume("x", "basic"));
  assert.equal(consume("x", "basic"), false);
  assert.equal(remaining("y", "basic"), 2);
});
test("import and rework prioritize existing claims within the same experience", () => {
  const cv = importText(
    "Asha\nasha@example.com\nSkills\nPython, React\nExperience\nA:\n- Built API\n- Used React\nB:\n- Built pipelines\nEducation\nBSc",
    empty,
  );
  assert.equal(cv.email, "asha@example.com");
  const job = { title: "React Engineer", skills: "react typescript", company: "Example" };
  const next = rework(cv, job);
  assert.equal(next.experience, "A:\n- Used React\n- Built API\nB:\n- Built pipelines");
  assert.equal(next.skills, "React, Python");
  assert.deepEqual(rework(next, job), next);
  assert.doesNotMatch(next.summary, /typescript/i);
  assert.equal(readResume({ ...cv, email: 42 }), null);
});
test("Rust-backed PDF renderer treats markup as text and accepts Unicode bullets", () => {
  const bytes = pdf({
    ...empty,
    name: "Example",
    summary: '#panic("must stay text")',
    experience: "• Developed a dashboard\n- Tested acceptance criteria",
  });
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
});
