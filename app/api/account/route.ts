import { currentUser, providers } from "../../../lib/auth";
import { database } from "../../../lib/database.mjs";
import { vertexConfig } from "../../../lib/vertex";
import { findJob } from "../../../lib/catalog";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await currentUser();
  const headers = { "Cache-Control": "private,no-store" };
  if (!user) return Response.json({ providers, user: null }, { headers });
  const db = database();
  const headline =
    db.prepare("SELECT headline FROM profiles WHERE owner=?").get(user.id)?.headline || "";
  const saved = db
    .prepare("SELECT job,stage,updated FROM tracker WHERE owner=? ORDER BY updated DESC")
    .all(user.id);
  return Response.json(
    {
      providers,
      user: { id: user.id, name: user.name, email: user.email },
      aiOutreach: !!vertexConfig(),
      headline,
      saved,
    },
    { headers },
  );
}
export async function POST(req: Request) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const { job, stage, headline } = await req.json();
  const db = database();
  if (typeof headline === "string" && headline.length <= 400) {
    db.prepare("INSERT OR REPLACE INTO profiles VALUES (?,?)").run(user.id, headline.trim());
  } else if (typeof job === "string" && stage === "remove") {
    db.prepare("DELETE FROM tracker WHERE owner=? AND job=?").run(user.id, job);
  } else if (
    typeof job === "string" &&
    ["Saved", "Applied", "Interview", "Offer", "Passed"].includes(stage) &&
    findJob(job)
  ) {
    db.prepare("INSERT OR REPLACE INTO tracker VALUES (?,?,?,?)").run(user.id, job, stage, Date.now());
  } else return new Response(null, { status: 400 });
  return Response.json({ ok: true });
}
