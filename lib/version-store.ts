// Server only. Better Auth provides the owner. The browser never chooses an object path.
import { createClient } from "@supabase/supabase-js";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { readResume, type Resume } from "./resume.ts";

export const bucketName = "fintech-private-resumes";
const prefix = "supabase:v1:";
export function storageConfig(env: NodeJS.ProcessEnv = process.env) {
  const url = env.SUPABASE_URL?.trim(),
    secret = env.SUPABASE_SECRET_KEY?.trim(),
    key = env.RESUME_STORAGE_KEY?.trim();
  if (!url && !secret && !key) return;
  if (
    !url ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) ||
    !secret ||
    !key ||
    !/^[a-f0-9]{64}$/i.test(key)
  )
    throw Error("Incomplete private storage settings");
  return { url, secret, key: Buffer.from(key, "hex") };
}
type Settings = NonNullable<ReturnType<typeof storageConfig>>;
export async function privateBucket(settings: Settings, setup = false) {
  const storage = createClient(settings.url, settings.secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(15000),
        }),
    },
  }).storage;
  if (setup) {
    const buckets = await storage.listBuckets();
    if (buckets.error) throw Error("Cannot list storage buckets");
    if (!buckets.data.some((b) => b.id === bucketName)) {
      const create = await storage.createBucket(bucketName, {
        public: false,
        fileSizeLimit: 256000,
        allowedMimeTypes: ["application/octet-stream"],
      });
      if (create.error) throw Error("Cannot create private bucket");
    }
  }
  const { data, error } = await storage.getBucket(bucketName);
  if (error || data?.public !== false) throw Error("Private bucket unavailable");
  return storage.from(bucketName);
}
function pathFor(owner: string, ref: string) {
  const id = ref.slice(prefix.length);
  if (!owner || !ref.startsWith(prefix) || !/^[0-9a-f-]{36}$/.test(id))
    throw Error("Invalid reference");
  return createHash("sha256").update(owner).digest("hex") + "/" + id + ".bin";
}
export function versionStore(settings = storageConfig(), connect = privateBucket) {
  return {
    async save(owner: string, cv: Resume) {
      if (!settings) return JSON.stringify(cv);
      const ref = prefix + randomUUID(),
        path = pathFor(owner, ref);
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", settings.key, iv);
      cipher.setAAD(Buffer.from(path));
      const payload = Buffer.concat([
        iv,
        cipher.update(JSON.stringify(cv), "utf8"),
        cipher.final(),
        cipher.getAuthTag(),
      ]);
      const bucket = await connect(settings);
      const result = await bucket.upload(path, payload, {
        contentType: "application/octet-stream",
        upsert: false,
        cacheControl: "0",
      });
      if (result.error) throw Error("Version upload failed");
      return ref;
    },
    async restore(owner: string, ref: string) {
      if (!ref.startsWith(prefix)) return readResume(JSON.parse(ref));
      if (!settings) throw Error("Storage disabled");
      const path = pathFor(owner, ref);
      const { data, error } = await (await connect(settings)).download(path);
      if (error || !data || data.size > 256000 || data.size < 29) throw Error("Missing version");
      const bytes = Buffer.from(await data.arrayBuffer());
      const reader = createDecipheriv("aes-256-gcm", settings.key, bytes.subarray(0, 12));
      reader.setAAD(Buffer.from(path));
      reader.setAuthTag(bytes.subarray(-16));
      return readResume(
        JSON.parse(
          Buffer.concat([reader.update(bytes.subarray(12, -16)), reader.final()]).toString("utf8"),
        ),
      );
    },
    async remove(owner: string, ref: string) {
      if (!ref.startsWith(prefix)) return;
      if (!settings) throw Error("Storage disabled");
      const path = pathFor(owner, ref);
      const result = await (await connect(settings)).remove([path]);
      if (result.error) throw Error("Version deletion failed");
    },
  };
}
