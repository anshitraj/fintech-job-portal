import { randomBytes } from "node:crypto";
import { database } from "./database.mjs";
export function unsubscribeKey(owner: string, sent: number) {
  const db = database();
  db.prepare(
    "INSERT INTO alert_links VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET sent=excluded.sent,key=excluded.key WHERE excluded.sent>sent",
  ).run(owner, sent, randomBytes(24).toString("hex"));
  return db.prepare("SELECT key FROM alert_links WHERE owner=? AND sent=?").get(owner, sent)
    ?.key as string | undefined;
}
export function unsubscribe(key: string) {
  if (!/^[a-f0-9]{48}$/.test(key)) return false;
  const db = database();
  db.prepare(
    "DELETE FROM alerts WHERE token IS NULL AND EXISTS (SELECT 1 FROM alert_links l WHERE l.key=? AND l.owner=alerts.owner AND l.sent=alerts.sent)",
  ).run(key);
  db.prepare("DELETE FROM alert_links WHERE key=?").run(key);
  return true;
}
