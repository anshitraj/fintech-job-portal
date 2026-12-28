import { database } from "./database.mjs";
import { findJob } from "./catalog.ts";

export function historyFor(owner: string) {
  const events = database()
    .prepare(
      `SELECT a.job,a.stage,a.stamp,a.title,a.company,a.location,a.domain
 FROM activity a WHERE a.owner=? ORDER BY a.stamp DESC,a.rowid DESC`,
    )
    .all(owner);
  type Event = {
    job: string;
    stage: string;
    stamp: number;
    title: string;
    company: string;
    location: string;
    domain: string;
  };
  const history = new Map<
    string,
    Omit<Event, "stamp"> & { updated: number; events: { stage: string; stamp: number }[] }
  >();
  for (const { stamp, ...event } of events as Event[]) {
    if (!history.has(event.job)) history.set(event.job, { ...event, updated: stamp, events: [] });
    history.get(event.job)!.events.push({ stage: event.stage, stamp });
  }
  return [...history.values()];
}
export function track(owner: string, id: string, stage: string) {
  const db = database();
  if (!["Saved", "Applied", "Interview", "Offer", "Passed", "remove"].includes(stage)) return false;
  const live = findJob(id);
  const prev = db
    .prepare(
      "SELECT * FROM activity WHERE owner=? AND job=? ORDER BY stamp DESC,rowid DESC LIMIT 1",
    )
    .get(owner, id);
  if (!prev && !live && stage !== "remove") return false;
  if (prev?.stage === stage) return true;
  db.exec("BEGIN IMMEDIATE");
  try {
    if (stage === "remove") {
      db.prepare("DELETE FROM tracker WHERE owner=? AND job=?").run(owner, id);
      db.prepare("DELETE FROM activity WHERE owner=? AND job=?").run(owner, id);
    } else {
      const src = live || prev,
        now = Date.now();
      db.prepare("INSERT OR REPLACE INTO tracker VALUES (?,?,?,?)").run(owner, id, stage, now);
      db.prepare("INSERT INTO activity VALUES (?,?,?,?,?,?,?,?)").run(
        owner,
        id,
        stage,
        now,
        src.title,
        src.company,
        src.location,
        src.domain,
      );
    }
    db.exec("COMMIT");
    return true;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
