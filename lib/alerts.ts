import { database } from "./database.mjs";
import { list } from "./catalog";
import { keywords, score } from "./match";
import nodemailer from "nodemailer";

export function mailEnabled() {
  return !!(process.env.SMTP_URL && process.env.MAIL_FROM && process.env.SITE_URL);
}
export async function mail(to: string, subject: string, text: string) {
  const smtp = nodemailer.createTransport(process.env.SMTP_URL!);
  await smtp.sendMail({ from: process.env.MAIL_FROM, to, subject: "Fintech Jobs · " + subject, text });
}
let running = false;
export async function notifySubscribers() {
  if (!mailEnabled() || running) return;
  running = true;
  try {
    const db = database();
    const now = Date.now();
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
      let text = "";
      if (digest && user.headline) {
        const terms = keywords(String(user.headline));
        const top = jobs
          .filter((j) => j.first > Math.max(now - 86400000, Number(user.lastDigest)))
          .map((j) => ({ j, s: score(j, terms) }))
          .filter((t) => t.s > 0)
          .sort((a, b) => b.s - a.s)
          .slice(0, 8);
        if (top.length)
          text =
            "New matches since your last check\n\n" +
            top
              .map(
                ({ j }) =>
                  j.title +
                  " · " +
                  j.company +
                  "\n" +
                  process.env.SITE_URL +
                  "/jobs?job=" +
                  encodeURIComponent(j.id),
              )
              .join("\n\n") +
            "\n\n";
      }
      if (sendViews)
        text += "Your portfolio received " + views + " new page view" + (views === 1 ? "" : "s") + ".\n";
      if (text) {
        const active = db
          .prepare("SELECT 1 FROM alerts WHERE owner=? AND email=? AND token IS NULL")
          .get(user.owner, user.email);
        if (!active) continue;
        try {
          await mail(
            String(user.email),
            "Your updates",
            text +
              "\nManage or disable these notifications in Dashboard → Alerts at " +
              process.env.SITE_URL +
              "/dashboard",
          );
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
