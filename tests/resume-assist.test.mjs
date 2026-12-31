import test from "node:test";
import assert from "node:assert/strict";
import { empty } from "../lib/resume.ts";
import { reviewTasks, withResult, asSentence } from "../lib/resume-assist.ts";
import { addSkillEvidence } from "../lib/resume-evidence.ts";
import { applyMetrics } from "../lib/resume-check.ts";

const job = {
  description: "Required: Ruby or Go. RESTful APIs and SQL. Preferred: Docker.",
  skills: "go ruby sql docker",
};
const cv = {
  ...empty,
  name: "Anika Rao",
  email: "anika@example.org",
  skills: "Go",
  experience:
    "Engineer | Bank\n• Built an API for 300 merchants.\n• Mentored engineers on the team.",
};
test("a possible match is only a question and cannot inflate the score until confirmed", () => {
  const review = reviewTasks(cv, job);
  const first = review.tasks[0];
  assert.equal(first.label, "REST");
  assert.equal(first.suggestion.source, "question");
  assert.equal(first.suggestion.text, "Built a REST API for 300 merchants.");
  assert.doesNotMatch(cv.experience, /REST/);
  assert.equal(review.match.score, 30);
  const proposal = first.suggestion;
  const next = addSkillEvidence(cv, job, {
    criterion: first.label,
    text: proposal.text,
    replaceIndex: proposal.index,
    place: proposal.place.id,
    heading: "",
  });
  assert.equal(next.experience.split("\n").length, 3);
  const updated = reviewTasks(next, job);
  assert.equal(updated.match.score, 60);
  assert.ok(!updated.tasks.some((t) => t.label === "REST"));
  assert.deepEqual(
    updated.tasks.filter((t) => t.kind === "skill").map((t) => t.label),
    ["SQL", "Docker"],
  );
});
test("master evidence needs the same applicant and unambiguous employer, role and section", () => {
  const master = {
    ...cv,
    experience: cv.experience + "\n• Wrote SQL queries for the refund report.",
  };
  const first = reviewTasks(cv, job, master).tasks[0];
  assert.equal(first.suggestion.source, "master");
  assert.equal(first.suggestion.text, "Wrote SQL queries for the refund report.");
  for (const mismatch of [
    { email: "second@example.org" },
    { name: "Second Applicant" },
    { experience: master.experience.replace("Bank", "Other") },
    { experience: "", projects: master.experience },
  ]) {
    assert.ok(
      !reviewTasks(cv, job, { ...master, ...mismatch }).tasks.some(
        (t) => t.suggestion?.source === "master",
      ),
    );
  }
  assert.ok(
    !reviewTasks(
      { ...cv, experience: cv.experience + "\n" + cv.experience },
      job,
      master,
    ).tasks.some((t) => t.suggestion?.source === "master"),
  );
});
test("quick results preserve existing statements and never guess a value or units", () => {
  const count = reviewTasks(cv, job).tasks.find((t) => t.kind === "result");
  assert.equal(count.count, "engineers");
  assert.equal(withResult(count, ""), "");
  assert.throws(() => withResult(count, "several"), /count/);
  const next = applyMetrics(cv, { [count.metric.key]: withResult(count, "6") });
  assert.match(next.experience, /Mentored 6 engineers on the team\./);
  assert.ok(!reviewTasks(next, job).tasks.some((t) => t.kind === "result"));
  const latency = reviewTasks(
    { ...cv, experience: "Engineer | Bank\n• Reduced checkout latency." },
    job,
  ).tasks.find((t) => t.kind === "result");
  assert.throws(() => withResult(latency, "50"), /unit/);
  assert.equal(
    withResult(latency, "840 ms to 310 ms"),
    "Reduced checkout latency (840 ms to 310 ms).",
  );
  assert.equal(asSentence("I built a payout API"), "Built a payout API.");
});
test("no speculative substitutions for incompatible technologies or negative statements", () => {
  for (const text of [
    "Developed a GraphQL API.",
    "Built a SOAP API.",
    "Delivered the feature without an API.",
  ]) {
    const tasks = reviewTasks({ ...cv, experience: "Bank\n• " + text }, job).tasks;
    assert.ok(tasks.some((t) => t.label === "REST" && !t.suggestion));
  }
});
