import { siteOrigin } from "./emails.ts";

// Cookie-authenticated JSON endpoints only. OAuth callbacks, one-click unsubscribe
// and signed payment webhooks have different protocols and their own checks.
export function portalRequest(req: Request) {
  const headers = req.headers;
  if (headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return false;
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = headers.get("origin");
  if (!origin) return true;
  if (process.env.SITE_URL) return origin === siteOrigin();
  const parsed = URL.parse(origin);
  // Next can use localhost in the internal URL when the browser used 127.0.0.1.
  return (
    origin === new URL(req.url).origin ||
    !!(
      parsed &&
      siteOrigin(origin) === origin &&
      ["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname) &&
      parsed.host === headers.get("host")
    )
  );
}
