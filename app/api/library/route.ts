import { currentUser } from "../../../lib/auth";
import { database } from "../../../lib/database.mjs";
import { membership } from "../../../lib/membership";
import { readResume } from "../../../lib/resume";
import { cleanQuery } from "../../../lib/search";

export async function POST(req: Request) {
  const reply = (data: object, status = 200) =>
    Response.json(data, { status, headers: { "Cache-Control": "private,no-store" } });
  const fail = (error: string, status = 400) => reply({ error }, status);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request.", 403);
  const user = await currentUser();
  if (!user) return fail("Please sign in again.", 401);
  if (Number(req.headers.get("content-length")) > 180000) return fail("Request too large.", 413);
  const input = await req.json().catch(() => null);
  const owner = user.id,
    db = database();
  const { kind, action, id } = input || {};
  if (kind !== "versions" && kind !== "searches") return fail("Unknown collection.");
  const versions = kind === "versions";
  const label = typeof input.label === "string" ? input.label.trim().slice(0, 90) : "";
  if (versions && !membership(owner) && action !== "remove" && action !== "list")
    return fail("Resume Studio requires a plan.", 403);
  if (action === "save") {
    if (!label) return fail("Give this a short name.");
    if (versions) {
      const cv = readResume(input.cv);
      if (!cv || !(cv.experience || cv.education || cv.projects || cv.summary || cv.skills))
        return fail("Add resume content and check field lengths first.");
      if (db.prepare("SELECT count(*) n FROM versions WHERE owner=?").get(owner).n >= 30)
        return fail("Delete a version before saving another (30 maximum).");
      db.prepare("INSERT INTO versions(owner,label,content,stamp) VALUES(?,?,?,?)").run(
        owner,
        label,
        JSON.stringify(cv),
        Date.now(),
      );
    } else {
      const query =
        typeof input.query === "string" && input.query.length <= 3000
          ? cleanQuery(input.query)
          : "";
      if (!query) return fail("Choose a filter or enter a search first.");
      if (db.prepare("SELECT count(*) n FROM searches WHERE owner=?").get(owner).n >= 20)
        return fail("Delete a search before saving another (20 maximum).");
      if (
        !db
          .prepare("INSERT OR IGNORE INTO searches(owner,label,query,alerts) VALUES(?,?,?,?)")
          .run(owner, label, query, Number(input.alerts === true)).changes
      )
        return fail("These filters are already saved.");
    }
  } else if (action !== "list") {
    if (!Number.isSafeInteger(id)) return fail("Invalid selection.");
    if (action === "remove")
      db.prepare(
        versions
          ? "DELETE FROM versions WHERE owner=? AND id=?"
          : "DELETE FROM searches WHERE owner=? AND id=?",
      ).run(owner, id);
    else if (!versions && action === "toggle")
      db.prepare("UPDATE searches SET alerts=? WHERE owner=? AND id=?").run(
        Number(input.alerts === true),
        owner,
        id,
      );
    else if (versions && action === "restore") {
      const row = db.prepare("SELECT content FROM versions WHERE owner=? AND id=?").get(owner, id);
      return row ? reply({ cv: JSON.parse(row.content) }) : fail("Version unavailable.", 404);
    } else return fail("Unknown action.");
  }
  return reply({
    items: db
      .prepare(
        versions
          ? "SELECT id,label,stamp FROM versions WHERE owner=? ORDER BY id DESC"
          : "SELECT id,label,query,alerts FROM searches WHERE owner=? ORDER BY id DESC",
      )
      .all(owner),
  });
}
