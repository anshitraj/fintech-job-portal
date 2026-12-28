import { searchFilter } from "./search.ts";
import { database, read } from "./database.mjs";
import { list } from "./catalog.ts";
import { keywords, score } from "./match.ts";
import { mail, mailEnabled } from "./mail.ts";
import { unsubscribeKey } from "./unsubscribe.ts";
let running = false;
export async function notifySubscribers(now = Date.now(), deliver = mail) {
  if (!mailEnabled() || running) return;
  running = true;
  try {
    const db = database();
    const local = now + 19800000;
    const morning = local - (local % 86400000) - 19800000 + 8 * 3600000;
    const users = db
      .prepare(
        "SELECT alerts.*,profiles.headline,(SELECT coalesce(sum(views),0) FROM showcase WHERE owner=alerts.owner) AS total FROM alerts LEFT JOIN profiles USING (owner) WHERE token IS NULL",
      )
      .all();
    if (!users.length) return;
    const jobs = list();
    for (const user of users) {
      const digest = now >= morning && Number(user.lastDigest) < morning;
      const views = Number(user.total) - Number(user.views);
      const sendViews = views > 0 && Number(user.lastViews) < now - 3600000;
      let matches: ReturnType<typeof list> = [];
      if (digest) {
        const rates = read("fx")?.rates || { USD: 1 };
        const filters = db
          .prepare("SELECT query FROM searches WHERE owner=? AND alerts=1")
          .all(user.owner)
          .map((row: { query: string }) =>
            searchFilter(new URLSearchParams(row.query), rates, now),
          );
        const applied = new Set(
          db
            .prepare(
              "SELECT DISTINCT job FROM activity WHERE owner=? AND stage IN ('Applied','Interview','Offer')",
            )
            .all(user.owner)
            .map((r: { job: string }) => r.job),
        );

        const terms = keywords(String(user.headline || ""));
        const top = jobs
          .filter((j) => j.first > Math.max(now - 86400000, Number(user.lastDigest)))
          .map((j) => ({ j, s: score(j, terms) }))
          .filter(
            ({ j, s }) =>
              !applied.has(j.id) &&
              (filters.length ? filters.some((f: (job: typeof j) => boolean) => f(j)) : s > 0),
          )
          .sort((a, b) => b.s - a.s)
          .slice(0, 8);
        matches = top.map(({ j }) => j);
      }
      if (matches.length || sendViews) {
        const active = db
          .prepare("SELECT 1 FROM alerts WHERE owner=? AND email=? AND token IS NULL")
          .get(user.owner, user.email);
        if (!active) continue;
        try {
          const unsubscribe = unsubscribeKey(String(user.owner), Number(user.sent));
          if (!unsubscribe) continue;
          await deliver(String(user.email), {
            kind: "updates",
            jobs: matches,
            views: sendViews ? views : 0,
            unsubscribe,
          });
        } catch {
          console.warn("Alert delivery failed");
          continue;
        }
      }
      db.prepare("UPDATE alerts SET lastDigest=?,lastViews=?,views=? WHERE owner=? AND sent=?").run(
        digest ? now : user.lastDigest,
        sendViews ? now : user.lastViews,
        sendViews || views < 0 ? user.total : user.views,
        user.owner,
        user.sent,
      );
    }
  } finally {
    running = false;
  }
}
