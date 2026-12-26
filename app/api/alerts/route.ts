import { randomBytes } from "node:crypto";
import { currentUser } from "../../../lib/auth";
import { database } from "../../../lib/database.mjs";
import { mail, mailEnabled } from "../../../lib/alerts";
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
  const alert = db.prepare("SELECT * FROM alerts WHERE owner=? AND email=?").get(user.id, user.email);
  const now = Date.now();
  const status = (state: string, message = "") => Response.json({ state, message });
  if (input?.action === "stop") {
    db.prepare("DELETE FROM alerts WHERE owner=?").run(user.id);
    return status("off", "Alerts disabled.");
  }
  if (!mailEnabled())
    return status(
      "disabled",
      "Email delivery is not configured. Your dashboard will still refresh automatically.",
    );
  if (alert && alert.token === null) return status("active");
  if (input?.action === "request") {
    if (alert && Number(alert.sent) > now - 300000)
      return status("pending", "Check your inbox or wait five minutes before requesting another code.");
    const code = randomBytes(6).toString("hex");
    db.prepare(
      "INSERT OR REPLACE INTO alerts VALUES(?,?,?,?,0,0,(SELECT coalesce(sum(views),0) FROM showcase WHERE owner=?))",
    ).run(user.id, user.email, code, now, user.id);
    try {
      await mail(
        user.email,
        "Confirm alerts",
        "Enter this code in your Fintech Jobs dashboard within 15 minutes to activate job and portfolio alerts.\n\n" +
          code +
          "\n\nIf you didn’t request this, ignore this email.",
      );
    } catch {
      return status("pending", "Could not deliver your email. Retry in five minutes.");
    }
    return status("pending", "Enter the code from your email.");
  }
  if (alert && Number(alert.sent) > now - 900000) {
    if (input?.action === "verify") {
      if (alert.token !== input.code) return status("pending", "Invalid code.");
      db.prepare("UPDATE alerts SET token=NULL WHERE owner=? AND token=?").run(user.id, alert.token);
      return status("active", "Email confirmed.");
    }
    return status("pending");
  }
  return status("off");
}
