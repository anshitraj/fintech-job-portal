import { database } from "./database.mjs";
import { plans, type Tier } from "./plans.ts";

export function membership(owner: string) {
  const row = database()
    .prepare(
      "SELECT tier,until,subscription,customer FROM memberships WHERE owner=? AND (until IS NULL OR until>?) ORDER BY CASE tier WHEN 'pro' THEN 3 WHEN 'starter' THEN 2 ELSE 1 END DESC,until DESC LIMIT 1",
    )
    .get(owner, Date.now()) as
    | { tier: Tier; until: number | null; subscription: string | null; customer: string | null }
    | undefined;
  return row && Object.hasOwn(plans, row.tier) ? row : null;
}
export function remaining(owner: string, tier: Tier) {
  const now = Date.now() + 19800000;
  const day = now - (now % 86400000) - 19800000;
  const week = day - ((new Date(now).getUTCDay() + 6) % 7) * 86400000;
  const row = database()
    .prepare(
      "SELECT count(*) weekly, count(*) FILTER (WHERE stamp>=?) daily FROM usage WHERE owner=? AND kind='resume' AND stamp>=?",
    )
    .get(day, owner, week)!;
  return Math.max(
    0,
    Math.min(
      plans[tier].reworks - Number(row.daily),
      tier === "basic" ? 5 - Number(row.weekly) : Infinity,
    ),
  );
}
export function consume(owner: string, tier: Tier) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    if (!remaining(owner, tier)) {
      db.exec("ROLLBACK");
      return false;
    }
    db.prepare("INSERT INTO usage VALUES (?,'resume',?)").run(owner, Date.now());
    db.exec("COMMIT");
    return true;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
