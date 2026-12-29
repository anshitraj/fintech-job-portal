import { rework } from "../lib/rework.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { empty, importText, readResume } from "../lib/resume.ts";
import {
  formats,
  showSummary,
  separateContacts,
  contactLines,
  formatOf,
} from "../lib/resume-design.ts";
import { pageText } from "../lib/read-document.ts";
import { typesetter } from "../lib/pdf.mjs";
import { quantified } from "../lib/resume-playbook.ts";
import { checkLines, readiness, multipleSentences } from "../lib/resume-check.ts";

const person = {
  ...empty,
  name: "Demo Candidate",
  phone: "+1 415 555 0142",
  email: "demo@example.org",
  github: "github.com/demo-example",
  linkedin: "linkedin.com/in/demo-example",
  title: "Backend Engineer",
  summary: "Maintains the bank settlement service.",
  education: "Example College | 2024",
  experience:
    "Engineer | Example Bank | 2024 to Present\n• Reduced latency from 900 ms to 60 ms by caching SQL results.",
  projects: "Test ledger | Go\n• Replayed 12,000 payments in staging.",
  skills: "Languages: Go, SQL",
};

test("all four layouts preserve contact links and extractable profile text", async () => {
  assert.equal(Object.keys(formats).length, 4);
  for (const f of Object.keys(formats)) {
    const result = typesetter("experience", f).fit(person);
    assert.equal(result.pages, 1);
    assert.ok(result.size >= 10 && result.size <= 12);
    assert.ok(result.fill > 0 && result.fill <= 100);
    const task = getDocument({ data: new Uint8Array(result.render()) });
    try {
      const page = await (await task.promise).getPage(1);
      const text = pageText((await page.getTextContent()).items.filter((x) => "str" in x));
      const urls = (await page.getAnnotations()).map((a) => a.url ?? a.unsafeUrl);
      for (const uri of [
        "https://" + person.linkedin,
        "https://" + person.github,
        "mailto:" + person.email,
        "tel:+14155550142",
      ])
        assert.ok(urls.includes(uri), uri);
      const read = separateContacts(importText(text));
      for (const k of ["phone", "email", "github", "linkedin", "name", "summary", "skills"])
        assert.equal(read[k], person[k], f + " " + k);
      if (f === "projects") assert.ok(text.indexOf("Projects") < text.indexOf("Experience"));
      if (f === "technical") assert.ok(text.indexOf("SKILLS") < text.indexOf("EXPERIENCE"));
    } finally {
      await task.destroy();
    }
  }
});

test("students default to education without a summary and can opt in", async () => {
  assert.equal(showSummary("student"), false);
  assert.equal(showSummary("mid"), true);
  assert.equal(showSummary("experienced", false), false);
  assert.equal(formatOf("__proto__"), "classic");
  for (const choice of [undefined, true]) {
    const fit = typesetter("education", "classic", choice).fit(person);
    const task = getDocument({ data: new Uint8Array(fit.render()) });
    try {
      const page = await (await task.promise).getPage(1);
      const text = pageText((await page.getTextContent()).items.filter((x) => "str" in x));
      assert.equal(text.includes(person.summary), Boolean(choice));
      assert.ok(text.indexOf("EDUCATION") < text.indexOf("EXPERIENCE"));
    } finally {
      await task.destroy();
    }
  }
});
test("legacy contacts migrate without losing portfolios or hyperlinking unsafe schemes", () => {
  const legacy = {
    ...person,
    link: person.github + " | " + person.linkedin + " | https://example.org",
  };
  delete legacy.github;
  delete legacy.linkedin;
  const cv = separateContacts(readResume(legacy));
  assert.equal(cv.github, person.github);
  assert.equal(cv.linkedin, person.linkedin);
  assert.equal(cv.link, "https://example.org");
  assert.equal(contactLines({ ...empty, link: "javascript:alert(1)" })[0][0][1], "");
});
test("measurements and evidence prompts distinguish quantities from version numbers", () => {
  for (const t of [
    "Tested React 18 in 2024.",
    "Tracked p95 latency.",
    "Investigated HTTP 500 errors.",
    "Upgraded from Java 17 to Java 21.",
  ])
    assert.equal(quantified(t), false, t);
  for (const t of [
    "Cut p95 latency from 300 ms to 90 ms.",
    "Served 20,000 accounts.",
    "Reduced errors by 12%.",
    "Saved ₹30,000.",
  ])
    assert.equal(quantified(t), true, t);
  assert.ok(multipleSentences("Fixed retries. Removed an extra call."));
  assert.equal(multipleSentences("Cut Node.js response time by 2.5 seconds."), false);
  const cv = {
    ...person,
    experience: "• Built a payment API.\n• Built a payment API.\n• Built a cache.",
  };
  const lines = checkLines(cv);
  assert.ok(lines[1].repeated);
  assert.match(lines[2].notes.join(" "), /timings/);
  assert.equal(cv.experience.split("\n")[0], "• Built a payment API.");
  assert.ok(readiness(cv, "").score < readiness(person, "").score);
  assert.equal(readiness(person, "").coverage, null);
  assert.equal(readiness(person, "sql golang Python Kafka").coverage, 50);
});

test("tailoring keeps one sentence per bullet for basic and AI-reviewed drafts", () => {
  const cv = {
    ...person,
    experience:
      "Payments analyst\n• Built a Tableau dashboard. Late payouts fell from 1.8% to 0.6% in six months.",
    projects: "Ledger\n- Tested Node.js for U.S. Bank. Published 12 examples.",
    achievements: "• Mentored 5 students. Ran a workshop.",
  };

  for (const clean of [true, false]) {
    const result = rework(cv, { title: "Analyst", sector: "Payments", skills: "Tableau" }, clean);
    assert.equal(
      result.experience,
      "Payments analyst\n• Built a Tableau dashboard.\n• Late payouts fell from 1.8% to 0.6% in six months.",
    );
    assert.equal(
      result.projects,
      "Ledger\n- Tested Node.js for U.S. Bank.\n- Published 12 examples.",
    );
    assert.equal(result.achievements, "• Mentored 5 students.\n• Ran a workshop.");
    assert.ok(checkLines(result).every((n) => !multipleSentences(n.text)));
  }
});

test("spacing changes keep both PDF margins aligned on A4", async () => {
  for (const cv of [
    person,
    { ...person, experience: Array(4).fill(person.experience).join("\n") },
  ]) {
    const fit = typesetter("experience", "technical").fit(cv);
    assert.equal(fit.pages, 1);
    const task = getDocument({ data: new Uint8Array(fit.render()) });
    try {
      const page = await (await task.promise).getPage(1);
      const items = (await page.getTextContent()).items.filter((x) => x.str?.trim());
      const left = Math.min(...items.map((x) => x.transform[4]));
      const right = page.view[2] - Math.max(...items.map((x) => x.transform[4] + x.width));
      assert.ok(
        Math.abs(left - 36) < 1 && Math.abs(right - 36) < 1,
        JSON.stringify({ left, right }),
      );
    } finally {
      await task.destroy();
    }
  }
});
