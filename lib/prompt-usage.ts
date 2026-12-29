import { database } from "./database.mjs";
import { membership } from "./membership.ts";
import { promptLimit } from "./plans.ts";

const windowMs = 30 * 86400000;
// Count only distinct openings. Browser edits, switching agents and copying do not restart the window.
export function promptUsage(owner: string, job: string, prepare = false, now = Date.now()) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const limit = promptLimit(membership(owner)?.tier);
    const since = now - windowMs;
    const existing = !!db
      .prepare("SELECT 1 FROM job_prompts WHERE owner=? AND job=? AND stamp>?")
      .get(owner, job, since);
    const count = Number(
      db.prepare("SELECT count(*) n FROM job_prompts WHERE owner=? AND stamp>?").get(owner, since)
        .n,
    );
    const add = prepare && !existing && count < limit;
    if (add) {
      db.prepare("DELETE FROM job_prompts WHERE owner=? AND stamp<=?").run(owner, since);
      db.prepare("INSERT INTO job_prompts VALUES(?,?,?)").run(owner, job, now);
    }
    db.exec("COMMIT");
    return {
      limit,
      remaining: Math.max(0, limit - count - Number(add)),
      prepared: existing || add,
    };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
