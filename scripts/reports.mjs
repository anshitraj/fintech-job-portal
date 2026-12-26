import { database } from "../lib/database.mjs";
const db = database();
const [action, id] = process.argv.slice(2);
if (action) {
  if (!["block", "unblock"].includes(action) || !id)
    throw Error("Use npm run reports -- block JOB_ID or npm run reports -- unblock JOB_ID");
  if (action === "block") {
    if (!db.prepare("SELECT 1 FROM seen WHERE job=?").get(id)) throw Error("Unknown job");
    db.prepare("INSERT OR IGNORE INTO blocked VALUES (?)").run(id);
  } else db.prepare("DELETE FROM blocked WHERE job=?").run(id);
}
console.table(
  db
    .prepare(
      "SELECT flags.job, jobs.company, jobs.title, flags.reason,count(*) reports, max(flags.created) latest, blocked.job IS NOT NULL blocked FROM flags LEFT JOIN jobs ON flags.job=jobs.id LEFT JOIN blocked ON blocked.job=flags.job GROUP BY flags.job,flags.reason ORDER BY latest DESC",
    )
    .all(),
);
