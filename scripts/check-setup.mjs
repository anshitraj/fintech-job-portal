import nextEnv from "@next/env";
import { storageConfig, privateBucket } from "../lib/version-store.ts";
import { siteOrigin } from "../lib/emails.ts";
nextEnv.loadEnvConfig(process.cwd());
const env = process.env;
const origin = siteOrigin();
let missing = 0;
function check(label, ok, help) {
  console.log((ok ? "[ready] " : "[setup] ") + label + (ok ? "" : " — " + help));
  if (!ok) missing++;
}
check(
  "Production discovery",
  origin?.startsWith("https://") && origin === env.SITE_URL,
  "set SITE_URL to your public HTTPS origin",
);
check(
  "Authentication",
  origin &&
    (!env.BETTER_AUTH_URL || origin === env.BETTER_AUTH_URL) &&
    env.BETTER_AUTH_SECRET?.length >= 32,
  "use one origin and a stable BETTER_AUTH_SECRET",
);
for (const provider of ["GOOGLE", "LINKEDIN"]) {
  check(
    provider + " OAuth settings",
    env[provider + "_CLIENT_ID"] && env[provider + "_CLIENT_SECRET"],
    "set " + provider + "_CLIENT_ID and " + provider + "_CLIENT_SECRET",
  );
  console.log(
    "        Callback  " +
      (origin || "<SITE_URL>") +
      "/api/auth/callback/" +
      provider.toLowerCase(),
  );
}
check(
  "Email settings",
  origin && /^smtps?:$/.test(URL.parse(env.SMTP_URL || "")?.protocol) && env.MAIL_FROM,
  "set SMTP_URL, MAIL_FROM and SITE_URL",
);
check(
  "Gemini configuration",
  env.VERTEX_AI_PROJECT || env.VERTEX_AI_API_KEY,
  "set VERTEX_AI_PROJECT with ADC or VERTEX_AI_API_KEY",
);
try {
  const storage = storageConfig();
  if (storage) {
    await privateBucket(storage);
    console.log("[ready] Supabase bucket is private");
  } else console.log("[local] Resume versions use SQLite");
} catch {
  check("Private storage", false, "check all three settings and run npm run storage:setup");
}
console.log(
  "No messages sent. Provider sign-in, mail delivery and Gemini credentials require separate live checks.",
);
if (missing) process.exitCode = 1;
