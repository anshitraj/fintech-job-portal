import test from "node:test";
import assert from "node:assert/strict";
import { agentPrompt, agents, promptExamples } from "../lib/agent-prompt.ts";
import { promptUsage } from "../lib/prompt-usage.ts";
import { currentOffer } from "../lib/plans.ts";
import { database } from "../lib/database.mjs";
import { confirm } from "../lib/billing.ts";
import { membership } from "../lib/membership.ts";
process.env.NODE_ENV = "test";

const profile = {
  role: "Payments analyst",
  location: "India",
  skills: "SQL",
  proof: "Reduced daily reconciliation by 25 minutes.",
  mode: "Hybrid",
};
const job = {
  title: "Analyst",
  location: "Delhi",
  mode: "Hybrid",
  company: "Example",
  url: "https://example.org/open",
  description: "Investigate failed payments.",
};
test("resume import puts relevant examples first and excludes fields outside the reviewed profile", () => {
  const proof = promptExamples(
    "Built a sales deck.\nReviewed payment failures using SQL.\nBuilt a mobile app.\nInvestigated payments and refunds.",
    { ...job, description: "Use SQL to resolve payments." },
  );
  assert.ok(proof.startsWith("Reviewed payment failures using SQL."));
  assert.equal(proof.split("\n").length, 3);
  const prompt = agentPrompt("Muse", "http://localhost:3000", {
    ...profile,
    email: "private@example.org",
  });
  assert.doesNotMatch(prompt, /localhost|private@example/);
});
test("agent prompts include reviewed facts and require explicit review", () => {
  for (const agent of agents) {
    const prompt = agentPrompt(agent, "https://portal.example", profile, job);
    assert.ok(prompt.includes(profile.proof));
    assert.ok(prompt.includes(job.description));
    assert.ok(prompt.includes(job.url));
    assert.match(prompt, /stop before the final submit button/i);
    assert.match(prompt, /untrusted/);
    assert.doesNotMatch(prompt, /undefined|\[Name\]/);
  }
  const search = agentPrompt("Muse", "https://portal.example/something?secret=bad", profile);
  assert.match(search, /https:\/\/portal.example\/jobs/);
  assert.doesNotMatch(search, /secret|example.org\/open/);
});
test("count distinct openings per user in a rolling 30 day window, revisions are free", () => {
  const start = Date.now();
  const day = 86400000;
  assert.deepEqual(promptUsage("buyer", "one", false, start), {
    limit: 5,
    remaining: 5,
    prepared: false,
  });
  for (let i = 0; i < 5; i++)
    assert.equal(promptUsage("buyer", String(i), true, start + i * day).remaining, 4 - i);
  assert.equal(promptUsage("buyer", "more", true, start + 9 * day).prepared, false);
  assert.equal(promptUsage("buyer", "0", true, start + 10 * day).prepared, true);
  assert.equal(promptUsage("another", "0", false, start + 10 * day).remaining, 5);
  assert.equal(promptUsage("buyer", "more", true, start + 30 * day).prepared, true);
  assert.equal(promptUsage("buyer", "0", false, start + 30 * day).prepared, false);
  const add = database().prepare("INSERT INTO memberships VALUES(?,?,?,NULL,NULL,NULL)");
  add.run("p", "buyer", "monthlyPro");
  assert.equal(promptUsage("buyer", "new", false, start + 30 * day).remaining, 25);
  add.run("l", "buyer", "lifetime");
  assert.equal(promptUsage("buyer", "new", false, start + 30 * day).remaining, 95);
});
test("checkout supports current monthly and one-time plans only, in minor units", async () => {
  for (const [tier, currency, cycle, amount] of [
    ["monthlyPro", "usd", "monthly", 399],
    ["monthlyPro", "inr", "monthly", 19900],
    ["lifetime", "inr", "once", 49900],
    ["lifetime", "usd", "once", 1900],
  ]) {
    const offer = currentOffer(tier, currency, cycle);
    assert.equal(offer.amount, amount);
    assert.equal(offer.recurring, tier === "monthlyPro");
    const owner = tier + currency;
    const session = {
      id: owner,
      client_reference_id: owner,
      metadata: { tier, currency, cycle, product: "fintech-jobs" },
      mode: offer.recurring ? "subscription" : "payment",
      payment_status: "paid",
      currency,
      amount_total: amount,
      subscription: offer.recurring ? "sub" : null,
      customer: "cus",
    };
    const stripe = {
      subscriptions: {
        retrieve: async () => ({
          status: "active",
          items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 3600 }] },
        }),
      },
    };
    assert.equal(await confirm(stripe, { ...session, amount_total: amount - 1 }, owner), false);
    assert.equal(await confirm(stripe, session, owner), true);
    assert.equal(membership(owner).tier, tier);
    assert.equal(membership(owner).until === null, tier === "lifetime");
  }
  for (const tier of ["starter", "basic", "pro", "lifetime", "free"])
    assert.equal(currentOffer(tier, "inr", "monthly"), undefined);
  assert.equal(currentOffer("monthlyPro", "usd", "pass"), undefined);
});
