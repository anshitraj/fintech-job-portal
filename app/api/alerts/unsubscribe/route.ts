import { unsubscribe } from "../../../../lib/unsubscribe";
function screen(done: boolean) {
  return new Response(
    `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Alerts · fintech.jobs</title>
 <body style="font:16px/1.5 Arial;color:#10192b;margin:12vh auto;padding:22px;max-width:480px"><b>fintech.jobs</b>
 ${done ? '<h1>Request processed</h1><p>Any alerts connected to this link have been turned off. You can manage the current settings in your dashboard.</p><a href="/dashboard?panel=alerts">Review alerts</a>' : '<h1>Turn off alerts?</h1><p>Stop job matches and portfolio updates. You’ll still receive account and payment messages.</p><form method="post"><button style="background:#2455ed;color:white;padding:12px 16px;font:inherit;border:0;border-radius:6px;cursor:pointer">Unsubscribe from alerts</button></form>'}</body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private,no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none';style-src 'unsafe-inline';form-action 'self';frame-ancestors 'none'",
      },
    },
  );
}
// Email link scanners may fetch GET. Only an explicit form or one-click POST changes settings.
export function GET() {
  return screen(false);
}
export function POST(request: Request) {
  const key = new URL(request.url).searchParams.get("key") || "";
  return unsubscribe(key) ? screen(true) : new Response("Invalid link", { status: 400 });
}
