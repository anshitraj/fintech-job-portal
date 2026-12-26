export const sources = [
  "LinkedIn",
  "Google search",
  "X",
  "Friend or colleague",
  "Community or newsletter",
  "Other",
];
export function answers(value: unknown) {
  if (!value || typeof value !== "object") return;
  const { headline, source } = value as Record<string, unknown>;
  if (
    typeof headline !== "string" ||
    headline.length > 400 ||
    typeof source !== "string" ||
    (source && !sources.includes(source))
  )
    return;
  return { headline: headline.trim(), source: source || null };
}
export function profileHeadline(role: string, skills: string[]) {
  return [
    role.trim(),
    ...skills.filter((skill) => !role.toLowerCase().split(/[, ]+/).includes(skill.toLowerCase())),
  ]
    .filter(Boolean)
    .join(", ");
}
