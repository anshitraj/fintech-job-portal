import { currentUser } from "../../../lib/auth";
import { database } from "../../../lib/database.mjs";
import { answers } from "../../../lib/onboarding";
export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const data = answers(await req.json().catch(() => null));
  if (!data) return new Response(null, { status: 400 });
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const insert = db
      .prepare("INSERT OR IGNORE INTO onboarding(owner,source,completed) VALUES (?,?,?)")
      .run(user.id, data.source, Date.now());
    if (insert.changes && data.headline)
      db.prepare("INSERT OR IGNORE INTO profiles(owner,headline) VALUES (?,?)").run(
        user.id,
        data.headline,
      );
    db.exec("COMMIT");
    return Response.json({ ok: true });
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
