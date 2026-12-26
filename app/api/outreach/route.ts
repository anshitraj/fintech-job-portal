import { currentUser } from "../../../lib/auth";
import { findJob } from "../../../lib/catalog";
import { database } from "../../../lib/database.mjs";
import { achievementLines } from "../../../lib/playbook";
import { matchOutreach } from "../../../lib/outreach-match";
import { vertexConfig } from "../../../lib/vertex";

export async function POST(req: Request) {
  const respond = (data: object, status = 200) =>
    Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
  const fail = (error: string, status: number) => respond({ error }, status);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request.", 403);
  const user = await currentUser();
  if (!user) return fail("Sign in to match your experience.", 401);
  const config = vertexConfig();
  if (!config) return fail("Gemini isn’t configured. You can still write manually.", 503);
  if (Number(req.headers.get("content-length")) > 60000) return fail("Use a shorter selection.", 413);
  const body = await req.json().catch(() => null);
  const job = typeof body?.job === "string" && findJob(body.job);
  if (!job) return fail("This posting is no longer listed.", 410);
  if (!job.description?.trim()) return fail("There’s no description to match for this posting.", 422);
  if (typeof body.achievements !== "string" || body.achievements.length > 14000)
    return fail("Use up to 14,000 characters.", 400);
  const lines = achievementLines(body.achievements);
  if (!lines.length || lines.length > 80)
    return fail("Enter 1–80 achievements without links or contact details.", 422);
  // Free outreach has a separate request throttle and never uses a paid resume rework.
  const db = database();
  const now = Date.now();
  const result = db
    .prepare(
      `INSERT INTO usage(owner,kind,stamp)
 SELECT ?, 'outreach', ? WHERE
 (SELECT count(*) FROM usage WHERE owner=? AND kind='outreach' AND stamp>?)<6 AND
 (SELECT count(*) FROM usage WHERE owner=? AND kind='outreach' AND stamp>?)<60`,
    )
    .run(user.id, now, user.id, now - 60000, user.id, now - 3600000);
  if (!result.changes)
    return fail("Too many matching requests. Reuse your last selection or try again later.", 429);
  try {
    const matches = await matchOutreach(job, lines, config);
    if (!matches.length)
      return fail("No clear match found. Try another achievement or write this one by hand.", 422);
    return respond({ matches });
  } catch {
    return fail("Gemini couldn’t match these details. Retry or write manually.", 502);
  }
}
