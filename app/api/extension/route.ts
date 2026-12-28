import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { zipSync, strToU8 } from "fflate";
import { currentUser } from "../../../lib/auth";
import { membership } from "../../../lib/membership";
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || !membership(user.id)) return new Response(null, { status: 403 });
  const host = req.headers.get("host") || "";
  const origin = process.env.SITE_URL
    ? new URL(process.env.SITE_URL).origin
    : /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)
      ? "http://" + host
      : new URL(req.url).origin;
  const manifest = {
    name: "Fintech Jobs",
    version: "1.1.0",
    manifest_version: 3,
    description: "Fill a reviewed Fintech Jobs application on the selected job page.",
    action: { default_popup: "popup.html" },
    permissions: ["activeTab", "scripting", "storage"],
  };
  const popup = await readFile(join(process.cwd(), "extension/popup.js"), "utf-8");
  const html = await readFile(join(process.cwd(), "extension/popup.html"));
  const data = zipSync({
    "manifest.json": strToU8(JSON.stringify(manifest)),
    "popup.js": strToU8(popup.replace('"__PORTAL_ORIGIN__"', JSON.stringify(origin))),
    "popup.html": html,
  });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": "attachment; filename=fintech-jobs.zip",
      "Cache-Control": "private, no-store",
    },
  });
}
