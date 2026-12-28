import { portalRequest } from "../../../lib/request";
import { versionStore } from "../../../lib/version-store";
import { currentUser } from "../../../lib/auth";
import { database } from "../../../lib/database.mjs";
import { membership } from "../../../lib/membership";
import { readResume } from "../../../lib/resume";
import { cleanQuery } from "../../../lib/search";

export async function POST(req: Request) {
  const reply = (data: object, status = 200) =>
    Response.json(data, { status, headers: { "Cache-Control": "private,no-store" } });
  const fail = (error: string, status = 400) => reply({ error }, status);
  if (!portalRequest(req)) return fail("Invalid request.", 403);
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
      try {
        const store = versionStore();
        const ref = await store.save(owner, cv);
        let inserted = false;
        try {
          inserted = !!db
            .prepare(
              "INSERT INTO versions(owner,label,content,stamp) SELECT ?,?,?,? WHERE (SELECT count(*) FROM versions WHERE owner=?)<30",
            )
            .run(owner, label, ref, Date.now(), owner).changes;
        } finally {
          if (!inserted) await store.remove(owner, ref);
        }
        if (!inserted) return fail("Delete a version before saving another (30 maximum).");
      } catch {
        return fail("Private storage unavailable. Your edits are still in this tab.", 503);
      }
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
    if (versions && (action === "restore" || action === "remove")) {
      const row = db.prepare("SELECT content FROM versions WHERE owner=? AND id=?").get(owner, id);
      if (!row) return fail("Version unavailable.", 404);
      try {
        const store = versionStore();
        if (action === "restore") {
          const cv = await store.restore(owner, row.content);
          return cv ? reply({ cv }) : fail("Version unavailable.", 404);
        }
        await store.remove(owner, row.content);
        db.prepare("DELETE FROM versions WHERE owner=? AND id=? AND content=?").run(
          owner,
          id,
          row.content,
        );
      } catch {
        return fail("Couldn’t access private storage. Try again later.", 503);
      }
    } else if (!versions && action === "remove")
      db.prepare("DELETE FROM searches WHERE owner=? AND id=?").run(owner, id);
    else if (!versions && action === "toggle")
      db.prepare("UPDATE searches SET alerts=? WHERE owner=? AND id=?").run(
        Number(input.alerts === true),
        owner,
        id,
      );
    else return fail("Unknown action.");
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
