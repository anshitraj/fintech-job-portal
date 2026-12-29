import { bullet, empty, limits, type Resume } from "./resume.ts";
import { jobMatch, type Posting } from "./resume-match.ts";

type Area = "experience" | "projects";
type Place = {
  id: string;
  area: Area;
  title: string;
  end: number;
  bullets: { index: number; text: string }[];
};

// A role can have multiple header lines (title, company, project context).
// Keep all of them attached to the bullet block that follows.
export function evidencePlaces(cv: Resume) {
  const places: Place[] = [];
  for (const area of ["experience", "projects"] as const) {
    const lines = cv[area].split("\n");
    let place: Place | undefined;
    for (const [index, raw] of lines.entries()) {
      const text = raw.trim();
      if (!text) continue;
      if (bullet.test(text)) {
        if (place) {
          place.bullets.push({ index, text: text.replace(bullet, "") });
          place.end = index + 1;
        }
      } else if (
        !place ||
        place.bullets.length ||
        text.includes("|") ||
        !lines[index - 1]?.trim()
      ) {
        place = { id: area + "-" + index, area, title: text, end: index + 1, bullets: [] };
        places.push(place);
      } else {
        place.title += " · " + text;
        place.end = index + 1;
      }
    }
  }
  return places;
}

export type SkillAnswer = {
  criterion: string;
  place: string;
  heading: string;
  replaceIndex?: number;
  text: string;
};

export function addSkillEvidence(cv: Resume, job: Posting, answer: SkillAnswer) {
  const match = jobMatch(cv, job);
  const gap = match.items.find((i) => !i.match && i.options.join(" or ") === answer.criterion);
  if (!gap) throw new Error("Select a missing skill first.");
  const place = evidencePlaces(cv).find((x) => x.id === answer.place);
  const newArea =
    answer.place === "new-role" ? "experience" : answer.place === "new-project" ? "projects" : null;
  const area = place?.area ?? newArea;
  if (!area) throw new Error("Choose the role or project where you used this skill.");
  const heading = answer.heading.trim();
  if (
    newArea &&
    (!heading || /[\r\n]/.test(heading) || bullet.test(heading) || heading.length > 180)
  )
    throw new Error("Enter a short role and company or a project name.");
  const text = answer.text.trim().replace(bullet, "").trim();
  if (
    /[\r\n]/.test(text) ||
    text.split(/\s+/).length < 4 ||
    /^(?:I )?(?:have )?(?:used|worked with|know|learned|tried|have experience (?:with|in)) [\w.+/#-]+[.!]?$/i.test(
      text,
    ) ||
    !/\p{L}{2,}\s+\p{L}{2,}/u.test(text)
  )
    throw new Error("Describe what you did in one bullet, including the skill you used.");
  // Verify the bullet by itself. The role label, company and vacancy never count as the answer.
  const supported = jobMatch({ ...empty, experience: "• " + text }, job).items.some(
    (i) => i.match && i.options.join(" or ") === answer.criterion,
  );
  if (!supported)
    throw new Error("Name " + answer.criterion + " in the bullet and describe how you used it.");
  const line = "• " + text;
  let section: string;
  if (place) {
    const lines = cv[area].split("\n");
    if (answer.replaceIndex !== undefined) {
      if (!place.bullets.some((b) => b.index === answer.replaceIndex))
        throw new Error("Select a bullet from this entry.");
      lines[answer.replaceIndex] = line;
    } else lines.splice(place.end, 0, line);
    section = lines.join("\n");
  } else {
    if (answer.replaceIndex !== undefined)
      throw new Error("Select an existing role or project to edit a bullet.");
    section = [cv[area].trimEnd(), heading, line].filter(Boolean).join("\n");
  }
  if (section.length > limits[area])
    throw new Error(
      "Shorten this section by " +
        (section.length - limits[area]) +
        " characters or edit an existing bullet.",
    );
  return { ...cv, [area]: section };
}
