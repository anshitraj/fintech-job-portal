import { mailEnabled } from "./mail.ts";
import { sendReceipts } from "./receipts.ts";
import type Stripe from "stripe";
import { database } from "./database.mjs";
import { offer } from "./plans.ts";
function end(sub: Stripe.Subscription) {
  return sub.status === "active" ? (sub.items.data[0]?.current_period_end || 0) * 1000 : 0;
}
export async function confirm(stripe: Stripe, session: Stripe.Checkout.Session, owner: string) {
  const meta = session.metadata;
  const plan = offer(meta?.tier, meta?.currency, meta?.cycle);
  if (
    !owner ||
    session.client_reference_id !== owner ||
    !plan ||
    meta?.product !== "fintech-jobs" ||
    session.payment_status !== "paid" ||
    session.amount_total !== plan.amount ||
    session.currency !== plan.currency ||
    session.mode !== (plan.recurring ? "subscription" : "payment")
  )
    return false;
  const sub = typeof session.subscription === "string" ? session.subscription : null;
  const customer = typeof session.customer === "string" ? session.customer : null;
  let until: number | null = null;
  if (plan.recurring) {
    if (!sub || !customer) return false;
    until = end(await stripe.subscriptions.retrieve(sub));
  } else if (plan.pass) {
    const dt = new Date(session.created * 1000);
    const day = dt.getUTCDate();
    dt.setUTCMonth(dt.getUTCMonth() + 3, 1);
    dt.setUTCDate(
      Math.min(day, new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate()),
    );
    until = dt.getTime();
  }
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const created = db
      .prepare("INSERT OR IGNORE INTO memberships VALUES (?,?,?,?,?,?)")
      .run(session.id, owner, plan.tier, until, customer, sub);
    if (created.changes && mailEnabled() && (until === null || until > Date.now()))
      db.prepare(
        "INSERT OR IGNORE INTO receipts (checkout,owner,plan,price,note,next) VALUES(?,?,?,?,?,0)",
      ).run(session.id, owner, plan.name, plan.label, plan.note);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  if (mailEnabled())
    await sendReceipts(session.id).catch(() => console.warn("Payment email queued"));
  return true;
}
export async function refreshSubscription(stripe: Stripe, id: string) {
  const sub = await stripe.subscriptions.retrieve(id);
  database().prepare("UPDATE memberships SET until=? WHERE subscription=?").run(end(sub), id);
}
