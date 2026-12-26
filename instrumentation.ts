export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.SMTP_URL) {
    const { sendReceipts } = await import("./lib/receipts");
    const { notifySubscribers } = await import("./lib/alerts");
    setInterval(
      () =>
        Promise.all([notifySubscribers(), sendReceipts()]).catch(() =>
          console.warn("Notification check failed"),
        ),
      5 * 60000,
    ).unref();
  }
  if (process.env.FINTECH_AUTO_SYNC !== "off") {
    const { refresh } = await import("./lib/refresh.mjs");
    const check = () => refresh().catch((error) => console.error("Job sync failed", error));
    check();
    setInterval(check, 5 * 60000).unref();
  }
}
