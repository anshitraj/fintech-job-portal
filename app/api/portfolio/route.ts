import { currentUser } from "../../../lib/auth";
import { database } from "../../../lib/database.mjs";
import { randomUUID } from "node:crypto";
export async function POST(req: Request) {
  const user = await currentUser();
  if (
    !user ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  const db = database();
  const input = await req.json().catch(() => null);
  if (input?.action === "remove" && typeof input.id === "string") {
    db.prepare("DELETE FROM showcase WHERE owner=? AND id=?").run(user.id, input.id);
    return Response.json({ ok: true });
  }
  if (
    input?.action !== "publish" ||
    !["title", "body", "url"].every((k) => typeof input[k] === "string") ||
    !input.title.trim() ||
    !input.body.trim() ||
    input.title.length > 120 ||
    input.body.length > 7000 ||
    input.url.length > 500
  )
    return Response.json({ error: "Enter a title and project description." }, { status: 400 });
  let url = "";
  if (input.url) {
    try {
      const parsed = new URL(input.url);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw Error();
      url = parsed.href;
    } catch {
      return Response.json({ error: "Enter an HTTPS link or leave it empty." }, { status: 400 });
    }
  }
  const id = randomUUID();
  db.prepare("INSERT INTO showcase (id,owner,title,body,url,author,created) VALUES(?,?,?,?,?,?,?)").run(
    id,
    user.id,
    input.title.trim(),
    input.body.trim(),
    url,
    user.name,
    Date.now(),
  );
  return Response.json({ id });
}
