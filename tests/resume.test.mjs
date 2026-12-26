import test from "node:test";
import assert from "node:assert/strict";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { empty, importText, review, readResume } from "../lib/resume.ts";
import { candidates, removeLines, suggestCuts, rework } from "../lib/rework.ts";
import { pageText, pageParts, wordLine } from "../lib/read-document.ts";
import { typesetter, pdf } from "../lib/pdf.mjs";

const target = { title: "Payments Analyst", skills: "sql payments python", sector: "Payments" };
const sample = {
  ...empty,
  name: "Anika Rao",
  email: "anika@example.com",
  phone: "+91 90000 00000",
  location: "Bengaluru, India",
  link: "https://example.com",
  experience: "Analyst | West Bank | 2020 - 2024\n• Built SQL reports for 120 merchants.",
  education: "B.Com. | 2020",
  skills: "Tableau, SQL",
};
test("combined contact header, inline sections, credentials and wrapped bullets", () => {
  const cv = importText(
    "Anika Rao | Bengaluru, India | anika@example.com | +91 90000 00000\nlinkedin.com/in/example | github.com/example\nPROFESSIONAL EXPERIENCE\nAnalyst | West Bank | 2020 - 2024\n• Reduced settlement delays by\n20% across two markets.\nSkills: SQL, Python\nCertifications\nCFA Level I\nLeadership & Service\n- Mentored interns",
  );
  assert.equal(cv.name, sample.name);
  assert.equal(cv.phone, sample.phone);
  assert.equal(cv.email, sample.email);
  assert.equal(cv.location, sample.location);
  assert.equal(cv.link, "linkedin.com/in/example | github.com/example");
  assert.equal(
    cv.experience,
    "Analyst | West Bank | 2020 - 2024\n• Reduced settlement delays by 20% across two markets.",
  );
  assert.equal(cv.skills, "SQL, Python");
  assert.equal(cv.certifications, "CFA Level I");
  assert.equal(cv.additional, "Leadership & Service:\n- Mentored interns");
  assert.throws(() => importText("  \n"));
  assert.equal(readResume({ ...sample, skills: 1 }), null);
  assert.ok(review({ ...sample, experience: "- Responsible for reporting" }).length >= 3);
});
test("playbook PDF round trip preserves title, skills, company, dates and student order", async () => {
  const source = {
    ...sample,
    title: "Analyst | Payments | Graduate",
    skills: "Languages: SQL, Python\nData: Tableau",
    experience: "Intern | September 2021 - February 2022\nExample Bank\n• Wrote SQL reports.",
    projects: "Recon | Python | example.com/recon\n• Published test cases.",
    achievements: "Won a contest",
  };
  const result = typesetter("education").fit(source, 2);
  assert.equal(result.pages, 1);
  const [text] = await inspect(result.render());
  assert.ok(
    text.indexOf("EDUCATION") < text.indexOf("PROJECTS") &&
      text.indexOf("PROJECTS") < text.indexOf("EXPERIENCE"),
  );
  const parsed = importText(text);
  assert.equal(parsed.title, source.title);
  assert.equal(parsed.skills, source.skills);
  assert.equal(parsed.achievements, source.achievements);
  assert.equal(parsed.experience, "Intern | Sep 2021 to Feb 2022\nExample Bank\n• Wrote SQL reports.");
});

test("Word indentation and tab stops preserve section headings and aligned dates", () => {
  const text = wordLine(
    "Rina Shah\n\tExperience\t\nAnalyst\t\t2021 - 2024\n\tEducation\nBSc\nSkills & Interests [Note: Optional]\nSQL",
  );
  const cv = importText(text);
  assert.equal(cv.experience, "Analyst | 2021 - 2024");
  assert.equal(cv.education, "BSc");
  assert.equal(cv.skills, "SQL");
});
test("physical PDF positions join split words, dates and indented bullet continuations", () => {
  const run = (str, x, y, width = 10) => ({ str, width, height: 10, transform: [1, 0, 0, 1, x, y] });
  const content = [
    run("An", 20, 710),
    run("ika", 30, 710),
    run("Rao", 45, 710),
    run("Experience", 20, 690),
    run("Analyst", 20, 660),
    run("2024", 220, 660),
    run("•", 20, 620, 4),
    run("Built reports.", 32, 620),
    run("Saved 8 hours.", 32, 590),
    run("Education", 20, 80),
  ];
  const side = [
    run("Side note", 310, 740),
    run("Other", 310, 720),
    run("Notes", 310, 700),
    run("Footer", 310, 20),
  ];
  const { text, extra } = pageParts([...content, ...side], 800);
  assert.equal(
    text,
    "Anika Rao\nExperience\nAnalyst | 2024\n• Built reports. Saved 8 hours.\nEducation",
  );
  assert.match(extra, /Side note/);
});
test("tailoring preserves claims and avoids inserting missing keywords or target labels", () => {
  const cv = {
    ...sample,
    experience:
      "Bank A\n- Filed reports\n- I built 12 SQL checks in order to flag errors\nBank B\n- Responsible for managing 3 teams",
  };
  const proposal = rework(cv, target);
  assert.equal(
    proposal.experience,
    "Bank A\n- Built 12 SQL checks to flag errors\n- Filed reports\nBank B\n- Managed 3 teams",
  );
  assert.equal(proposal.summary, "");
  assert.doesNotMatch(JSON.stringify(proposal), /python|Target role/i);
  assert.equal(rework(proposal, target).experience, proposal.experience);
});
test("only approved suggestions are removed and job headings stay attached", () => {
  const original = {
    ...sample,
    experience:
      "\n  Analyst 2024\n- Filed reports\n- SQL projects\nPrevious role\n- Processed payments\n- Prepared notes\n",
  };
  const cuts = candidates(original, target);
  assert.equal(cuts.length, 2);
  assert.equal(
    removeLines(original, cuts).experience,
    "Analyst 2024\n- SQL projects\nPrevious role\n- Processed payments",
  );
  assert.equal(removeLines(original, cuts.slice(1)).experience.split("\n").length, 5);
  assert.equal(
    removeLines({ ...original, experience: "- Other role" }, cuts).experience,
    "- Other role",
  );
});
async function inspect(bytes) {
  const task = getDocument({ data: new Uint8Array(bytes) });
  try {
    const doc = await task.promise;
    const texts = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const items = (await page.getTextContent()).items.filter((x) => "str" in x);
      texts.push(pageText(items));
    }
    return texts;
  } finally {
    await task.destroy();
  }
}
test("one-page PDF contains extractable contact data and supports education-first layout", async () => {
  const engine = typesetter("education");
  const result = engine.fit(sample);
  assert.equal(result.pages, 1);
  assert.ok(result.size >= 10);
  const texts = await inspect(result.render());
  assert.equal(texts.length, 1);
  assert.ok(texts[0].indexOf("EDUCATION") < texts[0].indexOf("EXPERIENCE"));
  const cv = importText(texts[0]);
  assert.equal(cv.email, sample.email);
  assert.equal(cv.phone, sample.phone);
  assert.ok(cv.experience.includes("120 merchants"));
  assert.equal(cv.skills, sample.skills);
});
test("measure, suggest reversible cuts and only allow a second page when requested", async () => {
  const engine = typesetter();
  const extra = "\n• Reviewed new transaction alerts and escalated issues.";
  let long = { ...sample, experience: sample.experience + extra.repeat(30) };
  while (engine.compactCount(long) === 1 && long.experience.length < 10000)
    long.experience += extra.repeat(5);
  assert.equal(engine.fit(long).pages, 2);
  assert.throws(() => pdf(long), /exceeds/);
  const two = engine.fit(long, 2);
  assert.equal(two.pages, 2);
  const pages = await inspect(two.render());
  assert.equal(pages.length, 2);
  assert.match(pages[1], /Page 2/);
  const cuts = suggestCuts(long, target, 1, engine.compactCount);
  assert.ok(cuts.length);
  const trimmed = removeLines(long, cuts);
  assert.ok(trimmed.experience.includes("120 merchants"));
  assert.equal(engine.fit(trimmed).pages, 1);
  assert.ok(engine.compactCount(removeLines(long, cuts.slice(1))) > 1);
  assert.ok(engine.fit({ ...sample, experience: extra.repeat(165) }, 2).pages > 2);
  assert.deepEqual(
    suggestCuts(sample, target, 1, () => 2),
    [],
  );
});
