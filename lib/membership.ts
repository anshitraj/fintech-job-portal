import { database } from "./database.mjs";
import { plans, type Tier } from "./plans.ts";

export function membership(owner: string) {
  const row = database()
    .prepare(
      "SELECT tier,until,subscription,customer FROM memberships WHERE owner=? AND (until IS NULL OR until>?) ORDER BY CASE tier WHEN 'lifetime' THEN 5 WHEN 'monthlyPro' THEN 4 WHEN 'pro' THEN 3 WHEN 'starter' THEN 2 ELSE 1 END DESC,until DESC LIMIT 1",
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
      "SELECT count(*) weekly, count(*) FILTER (WHERE stamp>=?) daily FROM usage WHERE owner=? AND (kind='resume' OR (kind='resume-pending' AND stamp>=?)) AND stamp>=?",
    )
    .get(day, owner, Date.now() - 120000, week)!;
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
// Reserve before contacting a metered provider. Do not keep SQLite locked
// over the network. A crashed worker's reservation expires after two minutes.
export function reserveAI(owner: string, tier: Tier) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const now = Date.now();
    const recent = db
      .prepare(
        "SELECT count(*) AS attempts, max(CASE WHEN kind='resume-pending' THEN stamp ELSE 0 END) AS pending FROM usage WHERE owner=? AND kind IN ('resume-pending','resume-retry') AND stamp>=?",
      )
      .get(owner, now - 3600000)!;
    if (
      Number(recent.pending) > now - 120000 ||
      Number(recent.attempts) >= 6 ||
      !remaining(owner, tier)
    ) {
      db.exec("ROLLBACK");
      return;
    }
    db.prepare(
      "DELETE FROM usage WHERE owner=? AND kind IN ('resume-retry','resume-pending') AND stamp<?",
    ).run(owner, now - 3600000);
    const { lastInsertRowid } = db
      .prepare("INSERT INTO usage VALUES (?, 'resume-pending', ?)")
      .run(owner, now);
    db.exec("COMMIT");
    return (used: boolean) => {
      db.prepare("UPDATE usage SET kind=? WHERE owner=? AND rowid=? AND kind='resume-pending'").run(
        used ? "resume" : "resume-retry",
        owner,
        lastInsertRowid,
      );
    };
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
