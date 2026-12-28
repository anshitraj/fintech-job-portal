import { currentUser } from "../../../lib/auth";
import { findJob, list } from "../../../lib/catalog";
import { database } from "../../../lib/database.mjs";
import { recommend, shortlist } from "../../../lib/recommend";
import { vertexConfig } from "../../../lib/vertex";
export async function POST(req: Request) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request", 403);
  const user = await currentUser();
  if (!user) return fail("Please sign in.", 401);
  const config = vertexConfig();
  if (!config) return fail("Gemini is unavailable. Your regular matches are still available.", 503);
  const data = await req.json().catch(() => null);
  const profile = typeof data?.profile === "string" ? data.profile.trim() : "";
  if (data?.confirm !== true || profile.length < 3 || profile.length > 1200)
    return fail("Confirm a profile up to 1,200 characters.", 400);
  const db = database(),
    now = Date.now();
  if (
    !db
      .prepare(
        "INSERT INTO usage SELECT ?, 'recommend', ? WHERE (SELECT count(*) FROM usage WHERE owner=? AND kind='recommend' AND stamp>?)<6",
      )
      .run(user.id, now, user.id, now - 3600000).changes
  )
    return fail("You’ve reached six searches this hour. Try again later.", 429);
  const applied = new Set(
    db
      .prepare(
        "SELECT DISTINCT job FROM activity WHERE owner=? AND stage IN ('Applied','Interview','Offer')",
      )
      .all(user.id)
      .map((r: { job: string }) => r.job),
  );
  const jobs = shortlist(
    list().filter((j) => !applied.has(j.id)),
    profile,
  )
    .map(findJob)
    .filter((j) => j !== undefined);
  if (!jobs.length)
    return fail("No openings matched these terms. Try a different role or skill.", 422);
  try {
    const matches = await recommend(profile, jobs, config);
    return Response.json(
      { matches: matches.filter((m) => findJob(m.id)), count: jobs.length },
      { headers: { "Cache-Control": "private,no-store" } },
    );
  } catch {
    return fail("Gemini couldn’t rank these jobs. Your regular matches are still available.", 502);
  }
}
