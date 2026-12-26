export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.FINTECH_AUTO_SYNC !== "off") {
    const { refresh } = await import("./lib/refresh.mjs");
    const check = () => refresh().catch((error) => console.error("Job sync failed", error));
    const {notifySubscribers}=await import("./lib/alerts")
    setInterval(()=>notifySubscribers().catch(()=>console.warn("Notification check failed")),5*60000).unref()
    check();
    setInterval(check, 5 * 60000).unref();
  }
}
