import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { database } from "../../../lib/database.mjs";
import { findJob } from "../../../lib/catalog";

export async function POST(req: Request) {
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  const { job, reason } = await req.json();
  if (
    typeof job !== "string" ||
    !["Suspicious or fake", "Duplicate", "No longer open", "Incorrect details"].includes(reason) ||
    !findJob(job)
  )
    return new Response(null, { status: 400 });
  const jar = await cookies();
  let id = jar.get("fj-reports")?.value;
  if (!id || !/^[a-f0-9-]{36}$/.test(id)) {
    id = randomUUID();
    jar.set("fj-reports", id, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 2592000,
      path: "/",
      secure: req.url.startsWith("https:"),
    });
  }
  const db = database();
  const recent = db
    .prepare("SELECT count(*) n FROM flags WHERE reporter=? AND created>?")
    .get(id, Date.now() - 3600000);
  if (Number(recent?.n) > 20) return new Response(null, { status: 429 });
  db.prepare("INSERT OR REPLACE INTO flags VALUES (?,?,?,?)").run(job, id, reason, Date.now());
  return Response.json({ ok: true });
}
