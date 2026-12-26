import test from "node:test";
import assert from "node:assert/strict";
import { audit, groupSkills, month, normalizeDates, pageLimit } from "../lib/resume-playbook.ts";
import { empty, importText, orderedSections } from "../lib/resume.ts";
import { answers, profileHeadline } from "../lib/onboarding.ts";
import { rework } from "../lib/rework.ts";

test("signup can be skipped, bounds the profile and stores only the chosen role, skills and referral", () => {
  assert.deepEqual(answers({ headline: "", source: "" }), { headline: "", source: null });
  const headline = profileHeadline("Payments analyst", ["payments", "analyst", "sql"]);
  assert.equal(headline, "Payments analyst, sql");
  assert.deepEqual(answers({ headline, source: "LinkedIn", resume: "private" }), {
    headline,
    source: "LinkedIn",
  });
  for (const data of [
    undefined,
    [],
    { headline: 42, source: "" },
    { headline, source: "unknown" },
    { headline: "x".repeat(401), source: "" },
  ])
    assert.equal(answers(data), undefined);
});
test("skill evidence handles punctuation literally", () => {
  const report = audit({
    ...empty,
    skills: "C++, C#, Node.js",
    experience: "• Used C++ and C# to build a NodeXjs integration.",
  });
  const missing = report.issues.find((s) => s.includes("evidence in your work"));
  assert.equal(missing, "Check for evidence in your work or projects for Node.js.");
});

test("one page by default with a two-page exception only for a 5+ year profile", () => {
  for (const level of ["student", "early", "mid", "unset", undefined, "unknown", 5]) {
    assert.equal(pageLimit(level, 2), 1);
  }
  for (const value of [1, 3, 0, undefined, "2"]) assert.equal(pageLimit("experienced", value), 1);
  assert.equal(pageLimit("experienced", 2), 2);
  assert.deepEqual(orderedSections("education").slice(0, 4), [
    "education",
    "projects",
    "experience",
    "skills",
  ]);
  assert.equal(orderedSections("experience").at(-1), "education");
});
test("a grouped language list stays with skills, with a separate title and achievements", () => {
  const cv = importText(
    "Fin Example\nAnalyst | Payments | 3 years\nfin@example.com\nSkills\nLanguages: SQL, Python\nData: Power BI\nAchievements\nWon a case competition",
  );
  assert.equal(cv.title, "Analyst | Payments | 3 years");
  assert.equal(cv.skills, groupSkills("SQL, Python, Power BI, SQL"));
  assert.equal(groupSkills(cv.skills), cv.skills);
  assert.equal(cv.achievements, "Won a case competition");
});
test("the checklist prompts for evidence without inserting guessed outcomes", () => {
  const cv = {
    ...empty,
    title: "Analyst",
    skills: "SQL, Java, R",
    experience:
      "Analyst | Jan 2024 to Present\n• Responsible for SQL reports\n• Published a playbook\n• Checked JavaScript logs\nTrainee | Jul 2020 to Feb 2022\n• Reviewed payments",
  };
  const { issues, shown, questions } = audit(cv);
  assert.equal(shown, 1);
  assert.ok(questions.some((q) => q.includes("SQL reports")));
  assert.match(issues.join(" "), /60%/);
  assert.match(issues.join(" "), /Java, R/);
  assert.match(issues.join(" "), /gap before Jan 2024/);
  assert.match(issues.join(" "), /Replace “Responsible for”/);
  assert.equal(
    audit({
      ...cv,
      experience:
        "- Shipped a tool\n- Published a report\n- Cut time by 30%\n- Fixed queries\n- Wrote tests",
    }).issues.some((x) => x.includes("60%")),
    false,
  );
});
test("dates normalize on headings and leave metrics and bullet text alone", () => {
  assert.equal(month("2023-12"), "Dec 2023");
  assert.equal(month(""), "Present");
  assert.equal(
    normalizeDates("Engineer | October 2020 – September 2022\n• Reviewed 2020 - 2021"),
    "Engineer | Oct 2020 to Sep 2022\n• Reviewed 2020 - 2021",
  );
  assert.equal(normalizeDates("Market 2021 — Current"), "Market | 2021 to Present");
  assert.equal(normalizeDates("Manager | Nov 2021 to Present"), "Manager | Nov 2021 to Present");
});
test("the focus line and bullets only reorder existing facts within their role", () => {
  const cv = {
    ...empty,
    title: "Analyst | Tableau, SQL | 3 years",
    experience: "Bank A\n- Built reports\n- Built SQL controls\nBank B\n- Reviewed SQL queries",
  };
  const result = rework(cv, { title: "Analyst", sector: "Payments", skills: "SQL, Python" }, false);
  assert.equal(result.title, "Analyst | SQL, Tableau | 3 years");
  assert.equal(
    result.experience,
    "Bank A\n- Built SQL controls\n- Built reports\nBank B\n- Reviewed SQL queries",
  );
  assert.equal(result.skills, "");
});
