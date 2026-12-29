import test from "node:test";
import assert from "node:assert/strict";
import { empty, limits } from "../lib/resume.ts";
import { addSkillEvidence, evidencePlaces } from "../lib/resume-evidence.ts";
import { jobMatch } from "../lib/resume-match.ts";
import { metricPrompts, applyMetrics } from "../lib/resume-check.ts";
import { rework } from "../lib/rework.ts";

const job = {
  title: "Engineer",
  sector: "Payments",
  skills: "ruby go git",
  description: "Required: RESTful APIs and Git.\nRuby or Go.\nPreferred: Docker.",
};
const cv = {
  ...empty,
  skills: "Go",
  experience:
    "Engineer | 2024 to Present\nNorth Bank\n• Fixed 12 payout bugs.\nEngineer | West Bank | 2023\n• Tested 14 workers.",
  projects: "Ledger | Go\n• Replayed 300 transfers.",
};
const answer = {
  criterion: "REST",
  place: "experience-0",
  heading: "",
  text: "Built REST endpoints for merchant refunds.",
};
test("even with complete metrics, missing skills can be added to a specific role before tailoring", () => {
  assert.equal(metricPrompts(cv).length, 0);
  assert.equal(jobMatch(cv, job).score, 30);
  const places = evidencePlaces(cv);
  assert.deepEqual(
    places.map((p) => p.title),
    ["Engineer | 2024 to Present · North Bank", "Engineer | West Bank | 2023", "Ledger | Go"],
  );
  const next = addSkillEvidence(cv, job, answer);
  assert.equal(next.experience, cv.experience.replace("bugs.", "bugs.\n• " + answer.text));
  assert.equal(cv.experience.includes("REST"), false);
  assert.equal(next.skills, "Go");
  assert.equal(next.projects, cv.projects);
  assert.equal(jobMatch(next, job).score, 60);
  assert.equal(jobMatch(next, job).items[0].evidence, answer.text);
  const prompts = metricPrompts(next);
  assert.equal(prompts.length, 1);
  const edited = applyMetrics(next, {
    [prompts[0].key]: "Built 4 REST endpoints for merchant refunds.",
  });
  assert.match(rework(edited, job).experience, /4 REST endpoints/);
  assert.throws(() => addSkillEvidence(next, job, answer), /missing skill/);
});
test("edit a project bullet in place, match multiple skills, and recheck after removal", () => {
  const next = addSkillEvidence(cv, job, {
    ...answer,
    place: "projects-0",
    replaceIndex: 1,
    text: "Replayed 300 transfers through REST endpoints inside Docker containers.",
  });
  assert.equal(next.experience, cv.experience);
  assert.equal(next.projects.split("\n").length, 2);
  assert.equal(jobMatch(next, job).score, 70);
  const revised = addSkillEvidence(next, job, {
    ...answer,
    place: "projects-0",
    replaceIndex: 1,
    criterion: "Git",
    text: "Used Git bisect to isolate a ledger regression.",
  });
  assert.equal(jobMatch(revised, job).score, 60);
  assert.equal(jobMatch(revised, job).items.find((i) => i.options[0] === "REST").match, undefined);
});
test("new projects work without experience and alternative skills only count once", () => {
  const next = addSkillEvidence(empty, job, {
    ...answer,
    place: "new-project",
    heading: "Refund sandbox",
    criterion: "Ruby or Go",
    text: "Built a refund simulator in Go.",
  });
  assert.equal(next.projects, "Refund sandbox\n• Built a refund simulator in Go.");
  assert.equal(jobMatch(next, job).score, 30);
  assert.equal(next.skills, "");
});
test("reject incomplete answers, negations, stale locations, multiline content and oversized edits", () => {
  for (const changes of [
    { text: "REST" },
    { text: "I have used REST." },
    { text: "I haven't used REST yet." },
    { text: "I built an API." },
    { text: "I never used REST on this team." },
    { place: "new-role", heading: "REST developer", text: "Built APIs for refund requests." },
    { place: "new-project", heading: "" },
    { place: "experience-36" },
    { replaceIndex: 4 },
    { text: answer.text + "\n• Invented another thing." },
    { text: answer.text + "x".repeat(limits.experience) },
  ])
    assert.throws(
      () => addSkillEvidence(cv, job, { ...answer, ...changes }),
      undefined,
      JSON.stringify(changes),
    );
});
