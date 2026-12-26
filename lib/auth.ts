import { accountNotice, mailEnabled } from "./mail";
import { betterAuth } from "better-auth";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { database } from "./database.mjs";

function secret() {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  const path = ".data/auth.secret";
  try {
    writeFileSync(path, randomBytes(48).toString("base64url"), { mode: 0o600, flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return readFileSync(path, "utf8").trim();
}
const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET } =
  process.env;
export const providers = {
  google: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET),
  linkedin: Boolean(LINKEDIN_CLIENT_ID && LINKEDIN_CLIENT_SECRET),
};
function configure() {
  return betterAuth({
    appName: "Fintech Jobs",
    database: database(),
    secret: secret(),
    baseURL: process.env.BETTER_AUTH_URL ||
      process.env.SITE_URL || { allowedHosts: ["127.0.0.1:*", "localhost:*"], protocol: "http" },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      ...(mailEnabled()
        ? {
            resetPasswordTokenExpiresIn: 1800,
            revokeSessionsOnPasswordReset: true,
            sendResetPassword: async ({ user, url }) =>
              accountNotice(user.email, { kind: "reset", url }),
            onPasswordReset: async ({ user }) => accountNotice(user.email, { kind: "changed" }),
          }
        : {}),
    },
    ...(mailEnabled()
      ? {
          emailVerification: {
            sendOnSignUp: true,
            expiresIn: 3600,
            sendVerificationEmail: async ({ user, url }) =>
              accountNotice(user.email, { kind: "verify", url }),
          },
          databaseHooks: {
            user: {
              create: {
                after: async (user) => {
                  if (user.emailVerified) await accountNotice(user.email, { kind: "welcome" });
                },
              },
            },
          },
        }
      : {}),
    session: { expiresIn: 604800, updateAge: 86400 },
    rateLimit: { enabled: true, window: 60, max: 100 },
    account: { accountLinking: { enabled: false }, encryptOAuthTokens: true },
    socialProviders: {
      ...(providers.google
        ? { google: { clientId: GOOGLE_CLIENT_ID!, clientSecret: GOOGLE_CLIENT_SECRET! } }
        : {}),
      ...(providers.linkedin
        ? { linkedin: { clientId: LINKEDIN_CLIENT_ID!, clientSecret: LINKEDIN_CLIENT_SECRET! } }
        : {}),
    },
  });
}
let ready: Promise<ReturnType<typeof configure>> | undefined;
export function getAuth() {
  if (!ready) {
    ready = (async () => {
      const auth = configure();
      const context = await auth.$context;
      await context.runMigrations();
      return auth;
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  }
  return ready;
}

export async function currentUser() {
  const requestHeaders = await headers();
  if (!requestHeaders.get("cookie")?.includes("better-auth.session_token")) return null;
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  return session?.user || null;
}
