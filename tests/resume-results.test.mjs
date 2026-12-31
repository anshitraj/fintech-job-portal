import test from "node:test";
import assert from "node:assert/strict";
import { empty } from "../lib/resume.ts";
import { measuredChange, withMeasuredChange } from "../lib/resume-results.ts";
import { hasOutcome } from "../lib/resume-playbook.ts";
import { resumeScores } from "../lib/resume-check.ts";
import { rework } from "../lib/rework.ts";

const target = {
  title: "Senior Engineer",
  sector: "Payments",
  skills: "REST, Go",
  description: "Required: REST APIs and microservices. Preferred: Ruby.",
};

test("relative change keeps both measurements and compares only compatible units", () => {
  for (const [pair, percent, down] of [
    ["840 ms to 310 ms", "63%", true],
    ["1.5 seconds → 750 ms", "50%", true],
    ["from 95 to 30 minutes", "68%", true],
    ["50 rps -> 75 rps", "50%", false],
    ["50 errors to 0 errors", "100%", true],
  ]) {
    const change = measuredChange(pair);
    assert.equal(change.percent, percent, pair);
    assert.equal(change.down, down);
  }
  for (const pair of [
    "0 ms to 52 ms",
    "840 ms to 840 ms",
    "12 ms to 10 errors",
    "2% to 5%",
    "500 to 700",
    "2023 to 2024",
    "-4 ms to 15 ms",
    "roughly 10 min to 4 min",
    "10 tickets to 3 users",
    "20 s to 10 s during tests",
    "20000 ms to 1 ms",
  ])
    assert.equal(measuredChange(pair), undefined, pair);
});

test("rework calculates supported timing changes once and leaves targets alone", () => {
  const original = "Reduced checkout latency from 840 ms to 310 ms.";
  const result = "Reduced checkout latency by 63% (840 ms to 310 ms).";
  assert.equal(withMeasuredChange(original), result);
  assert.equal(withMeasuredChange(result), result);
  for (const line of [
    "Expected to reduce checkout latency (840 ms to 310 ms).",
    "Reduced checkout latency from 1.5% to 0.5%.",
    "Reduced checkout latency from 100 ms to 200 ms.",
    "Reduced checkout latency (100 ms to 200 ms).",
    "Monitored a rolling window (3 to 7 days).",
    "Reviewed 500 ms to 300 ms.",
  ])
    assert.equal(withMeasuredChange(line), line);
  const improved = withMeasuredChange(
    "Worked on improving checkout performance by changing database reads (840 ms to 310 ms).",
  );
  assert.match(
    improved,
    /63% drop in checkout time \(840 ms to 310 ms\) by changing database reads\./,
  );
});

test("a summary can combine distinct work examples without repeating a metric or copying the role", () => {
  const source = {
    ...empty,
    title: "Software Engineer",
    skills: "Ruby",
    summary:
      "Software engineer with four years of experience in backend development, internal tools and automation. I enjoy writing code.",
    experience:
      "Engineer | Example\n• Added REST API retries in a microservice handling 2 million requests per day.\n• Investigated payouts.",
  };
  const posting = {
    ...target,
    description: "Required: REST APIs and microservices and payouts. Preferred: Ruby.",
  };
  const result = rework(source, posting);
  assert.equal(
    result.summary,
    "Software engineer with four years of experience in backend development. Work includes REST APIs, microservices and payouts.",
  );
  assert.doesNotMatch(result.summary, /Senior|2 million|Ruby/);
  assert.deepEqual(rework(result, posting), result);
  assert.equal(
    rework({ ...source, summary: source.summary.replace("four", "4") }, posting).summary,
    result.summary.replace("four", "4"),
  );
});

test("summary uses the applicant's own title and strongest relevant work only when enabled", () => {
  const cv = {
    ...empty,
    title: "Software Engineer",
    experience:
      "Engineer | Demo\n• Wrote two scripts.\n• Added support for retries in our REST API. The microservice handles 2 million requests per day.",
  };
  assert.equal(rework(cv, target).summary, "");
  const draft = rework(cv, target, true, true);
  assert.match(draft.summary, /Software Engineer with experience adding REST API retries/);
  assert.match(draft.summary, /microservice handling 2 million requests per day/);
  assert.doesNotMatch(draft.summary, /Senior|Ruby|years|Go\b/);
  assert.equal(draft.experience.split("\n").length, 3);
  assert.deepEqual(rework(draft, target, true, true), draft);
  assert.equal(rework(draft, target, true, false).summary, "");
  assert.equal(rework({ ...cv, experience: "" }, target, true, true).summary, "");
  const summary = "Software engineer with four years of experience in Ruby.";
  assert.match(rework({ ...cv, summary }, target).summary, /four years of experience in Ruby/);
  const single = rework(
    { ...cv, experience: "Engineer | Example\n• Built a REST API." },
    target,
    true,
    true,
  );
  assert.deepEqual(rework(single, target, true, true), single);
});

test("outcomes distinguish demonstrated changes from intentions, goals and duplicate bullets", () => {
  const outcomes = [
    "Automated the local setup process for ledger tests.",
    "Restored access to the account.",
    "Caught a payout regression before release.",
    "Migrated customers without interrupting payouts.",
    "Enabled support staff to reverse transfers.",
    "Removed manual reconciliation.",
  ];
  for (const text of outcomes) assert.ok(hasOutcome(text), text);
  for (const text of [
    "Planned to automate manual reconciliation.",
    "Never shipped the prototype.",
    "Built a service to prevent failed transfers.",
    "Reviewed unresolved issues.",
    "Worked on the checkout page.",
  ])
    assert.ok(!hasOutcome(text), text);
  const cv = {
    ...empty,
    experience: [...outcomes, outcomes[0], "Planned to reduce latency by 40%."]
      .map((t) => "• " + t)
      .join("\n"),
  };
  const scores = resumeScores(cv, target);
  assert.equal(scores.measured, 0);
  assert.equal(scores.outcomes, 6);
  assert.equal(scores.values.Impact, 75);
});
