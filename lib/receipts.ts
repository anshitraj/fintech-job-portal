import { database } from "./database.mjs";
import { mail, mailEnabled } from "./mail.ts";

export async function sendReceipts(checkout: string | null = null, deliver = mail) {
  if (!mailEnabled()) return;
  const db = database(),
    now = Date.now();
  if (!db.prepare("SELECT 1 FROM receipts LIMIT 1").get()) return;
  const due = db
    .prepare(
      "SELECT r.checkout,r.plan,r.price,r.note,u.email FROM receipts r JOIN user u ON u.id=r.owner WHERE r.next<=? AND r.retries<6 AND (? IS NULL OR r.checkout=?) ORDER BY r.next LIMIT 20",
    )
    .all(now, checkout, checkout);
  for (const r of due) {
    if (
      !db
        .prepare("UPDATE receipts SET next=?, retries=retries+1 WHERE checkout=? AND next<=?")
        .run(Date.now() + 300000, r.checkout, now).changes
    )
      continue;
    try {
      await deliver(String(r.email), {
        kind: "payment",
        plan: String(r.plan),
        price: String(r.price),
        note: String(r.note),
      });
      db.prepare("DELETE FROM receipts WHERE checkout=?").run(r.checkout);
    } catch {
      console.warn("Payment email delivery failed");
    }
  }
}
