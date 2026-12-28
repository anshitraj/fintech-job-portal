import nextEnv from "@next/env";
import { privateBucket, storageConfig, versionStore } from "../lib/version-store.ts";
import { empty } from "../lib/resume.ts";
import { randomUUID } from "node:crypto";

nextEnv.loadEnvConfig(process.cwd());
try {
  const config = storageConfig();
  if (!config) throw Error("No storage configuration");
  const bucket = await privateBucket(config, true);
  const store = versionStore(config, async () => bucket);
  const owner = randomUUID();
  const ref = await store.save(owner, { ...empty, name: "Private storage check" });
  try {
    if ((await store.restore(owner, ref))?.name !== "Private storage check")
      throw Error("Check failed");
  } finally {
    await store.remove(owner, ref);
  }
  console.log("Private storage passed save, restore and removal checks.");
} catch {
  console.error(
    "Private storage setup failed. Check SUPABASE_URL, SUPABASE_SECRET_KEY, RESUME_STORAGE_KEY and the bucket’s privacy settings.",
  );
  process.exitCode = 1;
}
