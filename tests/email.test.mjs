import { notifySubscribers } from "../lib/alerts.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { database } from "../lib/database.mjs";
import nodemailer from "nodemailer";
import { mail } from "../lib/mail.ts";
import { email } from "../lib/emails.ts";
import { unsubscribeKey, unsubscribe } from "../lib/unsubscribe.ts";
import { sendReceipts } from "../lib/receipts.ts";

process.env.NODE_ENV = "test";
const base = "https://jobs.example";
test("outgoing messages carry the inline brand image with no remote logo requests", async (t) => {
  const prior = { ...process.env };
  t.after(() => {
    for (const key of ["MAIL_FROM", "SITE_URL", "SMTP_URL"]) {
      if (prior[key]) process.env[key] = prior[key];
      else delete process.env[key];
    }
  });
  process.env.SITE_URL = base;
  process.env.MAIL_FROM = "local@example.invalid";
  process.env.SMTP_URL = "smtp://example.invalid";
  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true });
  let mime;
  t.mock.method(nodemailer, "createTransport", () => ({
    async sendMail(data) {
      mime = (await stream.sendMail(data)).message.toString("utf8");
    },
  }));
  await mail("applicant@example.invalid", { kind: "welcome" });
  assert.match(mime, /Content-ID: <mark@fintech.jobs>/i);
  assert.match(mime, /Content-Type: image\/png/);
  assert.match(mime, /Content-Disposition: inline/);
  assert.match(mime, /Content-Type: text\/plain/);
  assert.match(mime, /Content-Type: text\/html/);
});
test("account emails use the configured origin, contain no alert opt-in and have a text alternative", () => {
  for (const payload of [
    { kind: "verify", url: base + "/verify?t=abc&a=b" },
    { kind: "welcome" },
    { kind: "changed" },
    { kind: "reset", url: base + "/reset" },
    { kind: "code", code: "code123" },
    { kind: "payment", price: "₹199", plan: "Basic", note: "Lifetime access" },
  ]) {
    const mail = email(payload, base);
    assert.ok(mail.text.includes(mail.subject));
    assert.match(mail.html, /<html/);
    assert.match(mail.html, /cid:mark@fintech.jobs/);
    assert.ok(!mail.headers);
    if (payload.kind === "code") assert.match(mail.text, /code123/);
    if (payload.kind === "payment") assert.match(mail.text, /₹199/);
    if (payload.kind === "verify") assert.match(mail.html, /abc&amp;a=b/);
  }
  assert.throws(() => email({ kind: "reset", url: "https://example.org/phish" }, base));
  assert.throws(() => email({ kind: "verify", url: "javascript:alert(1)" }, base));
});
test("digest escapes employer data and allows unsubscribing without a login", () => {
  const mail = email(
    {
      kind: "updates",
      jobs: [
        {
          id: "a:b &c",
          company: "A & B",
          title: "<img src=x>",
          mode: "Remote",
          location: "India",
          posted: Date.UTC(2026, 0, 2),
          low: 1000000,
          high: 1800000,
          currency: "INR",
        },
      ],
      views: 3,
      unsubscribe: "f".repeat(48),
    },
    base,
  );
  assert.deepEqual(mail.html.match(/<img [^>]+/g)?.length, 1);
  assert.doesNotMatch(mail.html, /<img src=x/);
  assert.match(mail.text, /Posted 2 Jan 2026/);
  assert.match(mail.html, /INR 1,000,000–1,800,000/);
  assert.match(mail.html, /&lt;img src=x&gt;/);
  assert.match(mail.text, /a%3Ab%20%26c/);
  assert.match(mail.text, /3 new page views/);
  assert.equal(mail.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.match(mail.headers["List-Unsubscribe"], /alerts\/unsubscribe/);
  assert.throws(() =>
    email({ kind: "updates", jobs: [], views: 0, unsubscribe: "f".repeat(48) }, base),
  );
});
test("unsubscribe keys only affect their own confirmed subscription generation", () => {
  const db = database();
  const put = db.prepare(
    "INSERT OR REPLACE INTO alerts VALUES (?, 'test@example.invalid',NULL,?,0,0,0)",
  );
  put.run("u", 1);
  put.run("v", 1);
  const old = unsubscribeKey("u", 1);
  put.run("u", 2);
  assert.equal(unsubscribe("bad"), false);
  unsubscribe(old);
  assert.equal(db.prepare("SELECT count(*) n FROM alerts").get().n, 2);
  const current = unsubscribeKey("u", 2);
  assert.notEqual(old, current);
  unsubscribe(current);
  unsubscribe(current);
  assert.deepEqual(
    db
      .prepare("SELECT owner FROM alerts")
      .all()
      .map((x) => x.owner),
    ["v"],
  );
});
test("a queued checkout can only be claimed once by concurrent receipt senders", async () => {
  process.env.SITE_URL = base;
  process.env.SMTP_URL = "smtp://127.0.0.1";
  process.env.MAIL_FROM = "portal@example.invalid";
  const db = database();
  db.exec(
    "CREATE TABLE user(id TEXT PRIMARY KEY,email TEXT); INSERT INTO user VALUES ('u','u@example.invalid'); INSERT INTO receipts VALUES('paid','u','Basic','₹199','Lifetime',0,0)",
  );
  const sent = [];
  const deliver = async (to, payload) => sent.push({ to, payload });
  await Promise.all([sendReceipts("paid", deliver), sendReceipts("paid", deliver)]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].payload.price, "₹199");
  assert.equal(db.prepare("SELECT count(*) n FROM receipts").get().n, 0);
});
test("only confirmed subscribers receive new matching jobs once after 8am IST", async () => {
  process.env.SITE_URL = base;
  process.env.SMTP_URL = "smtp://127.0.0.1";
  process.env.MAIL_FROM = "portal@example.invalid";
  const db = database();
  const now = Date.parse("2026-12-23T02:30:00Z");
  db.exec(
    "DELETE FROM alerts;INSERT INTO alerts VALUES('one','one@example.invalid',NULL,1,0,0,0),('two','two@example.invalid','pending',1,0,0,0);INSERT INTO profiles VALUES('one','payments'),('two','payments')",
  );
  db.prepare(
    "INSERT INTO jobs(id,title,company,checked,skills) VALUES('good','Payments lead','A',?,'payments'),('closed','Payments lead','B',0,'payments'),('other','Designer','C',?,'figma')",
  ).run(Date.now(), Date.now());
  db.prepare("INSERT INTO seen SELECT id,? FROM jobs").run(now - 30000);
  const sent = [];
  const deliver = async (to, n) => sent.push({ to, n });
  await notifySubscribers(now - 1000, deliver);
  assert.equal(sent.length, 0);
  await notifySubscribers(now, deliver);
  await notifySubscribers(now + 1000, deliver);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "one@example.invalid");
  assert.deepEqual(
    sent[0].n.jobs.map((j) => j.id),
    ["good"],
  );
  db.exec("INSERT INTO showcase(id,owner,views) VALUES('work','one',4)");
  await notifySubscribers(now + 60000, deliver);
  assert.equal(sent.at(-1).n.views, 4);
  assert.equal(sent.at(-1).n.jobs.length, 0);
  unsubscribe(sent.at(-1).n.unsubscribe);
  db.exec("UPDATE showcase SET views=5");
  await notifySubscribers(now + 7200000, deliver);
  assert.equal(sent.length, 2);
});
