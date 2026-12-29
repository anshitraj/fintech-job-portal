import test from "node:test";
import assert from "node:assert/strict";
import { empty, limits } from "../lib/resume.ts";
import { jobMatch, supportedConcepts } from "../lib/resume-match.ts";
import { applyMetrics, metricPrompts, resumeScores } from "../lib/resume-check.ts";
import { rework } from "../lib/rework.ts";
const job = {
  title: "Software Engineer",
  sector: "Payments",
  skills: "ruby golang mysql postgresql react javascript typescript",
  description: [
    "Responsibilities",
    "• Monitor payouts and settlements.",
    "What We Are Looking For",
    "• Proficiency in Ruby (Ruby on Rails), Go (Golang), or a similar language.",
    "• SQL and relational databases such as MySQL or PostgreSQL.",
    "• RESTful APIs and microservices.",
    "• Experience with React, TypeScript, or JavaScript is a plus.",
    "Benefits",
    "Free Python workshops.",
  ].join("\n"),
};
test("job match counts explicit alternatives once, weighs duties and excludes benefits", () => {
  const cv = {
    ...empty,
    skills: "Go, Postgres, SQL, TypeScript",
    experience: "• Checked payouts and settlements using an API.",
  };
  const { items, earned, total, score } = jobMatch(cv, job);
  assert.deepEqual(
    items.map((x) => x.options),
    [
      ["Ruby", "Go"],
      ["SQL"],
      ["MySQL", "PostgreSQL"],
      ["REST"],
      ["Microservices"],
      ["Payouts"],
      ["Settlements"],
      ["React", "TypeScript", "JavaScript"],
    ],
  );
  assert.equal(total, 20);
  assert.equal(earned, 14);
  assert.equal(score, 70);
  assert.equal(items[1].evidence, cv.skills);
  assert.equal(items[3].match, undefined);
  assert.equal(
    jobMatch({ ...cv, skills: cv.skills + ", MySQL, JavaScript, Ruby, Go" }, job).score,
    score,
  );
  assert.equal(jobMatch({ ...cv, skills: cv.skills + ", REST, microservices" }, job).score, 100);
});
test("no job, empty bullets, missing description, and unsupported claims", () => {
  const result = resumeScores(empty, { skills: "" });
  assert.deepEqual(result.values, {
    "ATS readiness": 0,
    "Job match": null,
    Impact: null,
    "Writing quality": null,
  });
  const tags = jobMatch({ ...empty, skills: "SQL" }, { skills: "sql python" });
  assert.equal(tags.fallback, true);
  assert.equal(tags.score, 50);
  const cv = { ...empty, skills: "No experience with Ruby. Learning SQL. GitHub. Go-to-market." };
  assert.equal(
    jobMatch(cv, { skills: "", description: "Required: Ruby and SQL and Git and Go." }).score,
    0,
  );
  assert.equal(supportedConcepts("Built an API.", "Built a REST API."), false);
  assert.equal(supportedConcepts("Wrote tests.", "Wrote stress tests."), false);
  assert.equal(supportedConcepts("Built a service.", "Built a CI/CD service."), false);
});
test("score impact and writing separately, reject duplicate credit", () => {
  const cv = {
    ...empty,
    experience: "• Migrated 14 settlement workers.\n• Migrated 14 settlement workers.",
  };
  const review = resumeScores(cv, job);
  assert.equal(review.values.Impact, 50);
  assert.ok(review.values["Writing quality"] < 100);
  const text =
    "• Traced 3 recurring payout failures to stale keys.\n• Replayed 100,000 synthetic transactions in staging.";
  const improved = resumeScores({ ...empty, experience: text }, job);
  assert.equal(improved.values.Impact, 100);
  assert.equal(improved.values["Writing quality"], 100);
  assert.deepEqual(metricPrompts({ ...cv, experience: text }), []);
});
test("optional metric edits affect only the addressed bullet before reordering", () => {
  const cv = {
    ...empty,
    experience: "Engineer | Bank\n- Fixed latency.\n- Replayed 200 requests.",
    projects: "CLI\n• Built a CSV importer.",
  };
  const prompts = metricPrompts(cv);
  assert.equal(prompts.length, 2);
  assert.match(prompts[0].question, /timings/);
  assert.deepEqual(applyMetrics(cv, {}), cv);
  assert.deepEqual(applyMetrics(cv, { "projects-1": " " }), cv);
  assert.throws(() => applyMetrics(cv, { "experience-1": "22%" }), /full bullet/);
  assert.throws(
    () => applyMetrics(cv, { "experience-1": "Reduced latency.\n• Wrote tests." }),
    /one line/,
  );
  assert.throws(
    () => applyMetrics(cv, { "projects-1": "Built " + "X".repeat(limits.projects) }),
    /Shorten/,
  );
  const updated = applyMetrics(cv, {
    "experience-1": "Cut latency by 22% with Go.",
    "experience-2": "Replayed 999 requests.",
  });
  assert.equal(
    updated.experience,
    "Engineer | Bank\n- Cut latency by 22% with Go.\n- Replayed 200 requests.",
  );
  assert.equal(updated.projects, cv.projects);
  assert.ok(cv.experience.includes("Fixed latency."));
  const tailored = rework(updated, job);
  assert.match(tailored.experience, /22%/);
  assert.doesNotMatch(JSON.stringify(tailored), /Ruby|MySQL|PostgreSQL|REST/);
});
test("basic tailoring puts a required skill before a preferred one within a role", () => {
  const cv = {
    ...empty,
    experience: "Engineer\n• Developed a React interface.\n• Built a Go service.",
  };
  const draft = rework(cv, job);
  assert.equal(draft.experience, "Engineer\n• Built a Go service.\n• Developed a React interface.");
  assert.equal(jobMatch(cv, job).score, jobMatch(draft, job).score);
});

test("company names and profile links alone are not skill evidence", () => {
  const cv = {
    ...empty,
    experience: "Engineer | Example Payments | 2024 to Present",
    additional: "github.com/demo/Ruby",
  };
  const target = { skills: "", description: "Required: Ruby and payments" };
  assert.equal(jobMatch(cv, target).score, 0);
  const result = jobMatch(
    { ...cv, summary: "Built payment services.", projects: "• Tested payment callbacks." },
    target,
  );
  assert.equal(result.score, 50);
  assert.equal(result.items[1].evidence, "Tested payment callbacks.");
});

test("diagnostic work asks for investigation time, not a reduction in failures", () => {
  const projects = "• Built a tool to locate mismatched records in failed imports.";
  assert.match(metricPrompts({ ...empty, projects })[0].question, /how long/i);
});
