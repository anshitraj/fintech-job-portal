import { date, type Job } from "./types.ts";

type Listing = Pick<Job, "title" | "company" | "id" | "location" | "mode"> &
  Partial<Pick<Job, "posted" | "first" | "currency" | "low" | "high">>;
export type Notice =
  | { kind: "welcome" }
  | { kind: "verify" | "reset"; url: string }
  | { kind: "changed" }
  | { kind: "code"; code: string }
  | { kind: "updates"; jobs: Listing[]; views: number; unsubscribe: string }
  | { kind: "payment"; plan: string; price: string; note: string };

export function siteOrigin(value = process.env.SITE_URL) {
  const u = URL.parse(value || "");
  if (
    !u ||
    u.username ||
    u.password ||
    (u.protocol !== "https:" &&
      !(u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)))
  )
    return;
  return u.origin;
}

const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export function email(notice: Notice, site: string) {
  const origin = siteOrigin(site);
  if (!origin) throw Error("Invalid mail origin");
  let subject = "",
    intro = "",
    action = "",
    path = "/dashboard",
    foot = "",
    detail = "",
    extra = "",
    unsubscribe = "";
  switch (notice.kind) {
    case "verify":
      subject = "Welcome to fintech.jobs";
      intro =
        "Confirm your email address, then add your preferred role and skills to see jobs that fit your experience.";
      action = "Verify my email";
      path = notice.url;
      foot =
        "This link expires in one hour. If you didn’t create this account, you can ignore this email.";
      break;
    case "welcome":
      subject = "Welcome to fintech.jobs";
      intro =
        "Your dashboard is ready. Save roles, keep track of applications and add your skills to find jobs that fit your experience.";
      action = "Open my dashboard";
      foot = "You can turn on job alerts in your dashboard whenever you’re ready.";
      break;
    case "reset":
      subject = "Reset your fintech.jobs password";
      intro = "Use this link within 30 minutes to choose a new password. It works once.";
      path = notice.url;
      action = "Choose a new password";
      foot =
        "If you didn’t request a reset, you can ignore this email. Your password hasn’t changed.";
      break;
    case "changed":
      subject = "Your password was changed";
      intro =
        "Your fintech.jobs password has been reset. You’ll need to sign in again on your devices.";
      action = "Sign in";
      path = "/signin";
      foot =
        "If you didn’t make this change, reset your password immediately and check access to your email account.";
      break;
    case "code":
      subject = "Confirm your job alerts";
      intro =
        "Enter this code in Dashboard → Alerts within 15 minutes to turn on job matches and portfolio updates.";
      detail = notice.code;
      foot = "If you didn’t request alerts, ignore this email. Alerts stay off until you confirm.";
      break;
    case "updates": {
      const { jobs, views } = notice;
      if (!jobs.length && !views) throw Error("Empty digest");
      if (!/^[0-9a-f]{48}$/.test(notice.unsubscribe)) throw Error("Invalid alert link");
      unsubscribe = origin + "/api/alerts/unsubscribe?key=" + notice.unsubscribe;
      const viewsText =
        views > 0
          ? "Your portfolio received " + views + " new page " + (views === 1 ? "view." : "views.")
          : "";
      subject = jobs.length
        ? jobs.length +
          " new fintech " +
          (jobs.length === 1 ? "job matches" : "jobs match") +
          " your preferences"
        : "New views on your portfolio";
      intro = [
        jobs.length
          ? "These openings match your searches or profile. Open a job to check the details and apply directly."
          : "",
        viewsText,
      ]
        .filter(Boolean)
        .join(" ");
      path = jobs.length ? "/jobs" : "/dashboard";
      action = jobs.length ? "Browse all jobs" : "Open my dashboard";
      foot = "You confirmed job and portfolio alerts in your dashboard.";
      for (const j of jobs) {
        const url = origin + "/jobs?job=" + encodeURIComponent(j.id);
        const stamp = j.posted
          ? "Posted " + date(j.posted)
          : j.first
            ? "First seen " + date(j.first)
            : "";
        const pay =
          j.currency && j.low && j.high
            ? j.currency +
              " " +
              j.low.toLocaleString("en-US") +
              "–" +
              j.high.toLocaleString("en-US") +
              " / year"
            : "";
        const line = [j.company, j.location, j.mode, stamp, pay].filter(Boolean).join(" · ");
        detail += [j.title, line, url].join("\n") + "\n\n";
        extra +=
          '<div style="border-top:1px solid #e1e6ee;padding:15px 0"><a style="color:#1445bd;font-weight:bold;text-decoration:none" href="' +
          escape(url) +
          '">' +
          escape(j.title) +
          '</a><br><span style="font-size:14px;color:#505a70">' +
          escape(line) +
          "</span></div>";
      }
      break;
    }
    case "payment":
      subject = "Payment received for " + notice.plan;
      intro =
        "We received your payment for the " +
        notice.plan +
        " plan. Your résumé tools are available in the studio.";
      detail = notice.price + " · " + notice.note;
      action = "Open résumé studio";
      path = "/studio";
      foot = "You’re receiving this confirmation because you purchased a fintech.jobs plan.";
      break;
  }
  const url = new URL(path, origin);
  if (url.origin !== origin || url.username || url.password) throw Error("Untrusted email link");
  const link = url.href;
  const text = [
    subject,
    intro,
    detail.trim(),
    action && action + "\n" + link,
    foot,
    unsubscribe && "Unsubscribe from alerts\n" + unsubscribe,
    "fintech.jobs",
  ]
    .filter(Boolean)
    .join("\n\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
  <body style="margin:0;background:#f3f5f9;color:#10192b;font:16px/1.55 Arial,Helvetica,sans-serif">
  <div style="display:none;max-height:0;overflow:hidden">${escape(intro)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f5f9"><tr><td align="center" style="padding:30px 10px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:white;border:1px solid #dfe5ee;border-top:4px solid #2455ed"><tr><td style="padding:28px 28px 0;font:bold 22px Arial;letter-spacing:-1px"><img src="cid:mark@fintech.jobs" alt="" width="30" height="30" style="vertical-align:middle;margin-right:8px">fintech<span style="color:#2455ed">.jobs</span></td></tr>
  <tr><td style="padding:28px;overflow-wrap:anywhere"><h1 style="font:normal 32px/1.1 Georgia,serif;letter-spacing:-1px;margin:0 0 16px">${escape(subject)}</h1>
  <p style="margin:0 0 20px;color:#424e63">${escape(intro)}</p>
  ${extra || (detail ? '<div style="padding:16px;background:#f0f4ff;color:#143994;font:bold ' + (notice.kind === "code" ? "24px monospace;letter-spacing:2px" : "17px Arial") + '">' + escape(detail) + "</div>" : "")}
  ${action ? '<p style="margin:20px 0 4px"><a style="display:inline-block;padding:12px 20px;background:#2455ed;color:white;text-decoration:none;border-radius:6px;font-weight:bold" href="' + escape(link) + '">' + escape(action) + "</a></p>" : ""}
  </td></tr>
  <tr><td style="padding:20px 28px;color:#5e687d;border-top:1px solid #e1e6ee;font:13px/1.55 Arial,sans-serif">${escape(foot)}
  ${unsubscribe ? '<br><a href="' + escape(unsubscribe) + '" style="color:#344c84">Unsubscribe from alerts</a>' : ""}</td></tr></table>
  </td></tr></table></body></html>`;
  return {
    html,
    text,
    subject,
    ...(unsubscribe
      ? {
          headers: {
            "List-Unsubscribe": "<" + unsubscribe + ">",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      : {}),
  };
}
