import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { empty } from "../lib/resume.ts";
import { privateBucket, bucketName, storageConfig, versionStore } from "../lib/version-store.ts";
const cv = {
  ...empty,
  name: "Fictional owner",
  email: "owner@example.test",
  experience: "Reconciled payouts.",
};
test("Supabase setup creates only a private bucket and refuses a public one", async (t) => {
  const settings = storageConfig({
    SUPABASE_URL: "https://offline.supabase.co",
    SUPABASE_SECRET_KEY: "fake",
    RESUME_STORAGE_KEY: "a".repeat(64),
  });
  let created;
  let isPublic = false;
  t.mock.method(globalThis, "fetch", async (input, opts) => {
    const path = new URL(input).pathname;
    if (path.endsWith("/bucket") && opts.method === "POST") {
      created = JSON.parse(opts.body);
      return Response.json({ name: bucketName });
    }
    if (path.endsWith("/bucket/" + bucketName))
      return Response.json({ id: bucketName, public: isPublic });
    if (path.endsWith("/bucket")) return Response.json([]);
    throw Error("Unexpected request");
  });
  const bucket = await privateBucket(settings, true);
  assert.equal(typeof bucket.upload, "function");
  assert.equal(created.name, bucketName);
  assert.equal(created.public, false);
  isPublic = true;
  await assert.rejects(privateBucket(settings), /Private bucket unavailable/);
});
test("storage defaults to local, preserves legacy data and rejects partial configuration", async () => {
  assert.equal(storageConfig({}), undefined);
  assert.throws(() => storageConfig({ SUPABASE_URL: "https://test.supabase.co" }));
  assert.throws(() =>
    storageConfig({
      SUPABASE_URL: "https://example.org",
      SUPABASE_SECRET_KEY: "private",
      RESUME_STORAGE_KEY: "a".repeat(64),
    }),
  );
  const store = versionStore(null);
  const ref = await store.save("user", cv);
  assert.deepEqual(await store.restore("user", ref), cv);
  await assert.rejects(store.restore("user", "supabase:v1:invalid"));
});
test("private versions are encrypted, bound to the owner and deleted in storage", async () => {
  const settings = { key: randomBytes(32) };
  const blobs = new Map();
  const connect = async () => ({
    upload: async (path, bytes, opts) => {
      assert.equal(opts.upsert, false);
      blobs.set(path, bytes);
      return { error: null };
    },
    download: async (path) => ({ data: blobs.has(path) ? new Blob([blobs.get(path)]) : null }),
    remove: async ([path]) => {
      blobs.delete(path);
      return { error: null };
    },
  });
  const store = versionStore(settings, connect);
  const ref = await store.save("owner", cv);
  assert.ok(!ref.includes(cv.name));
  const [[path, bytes]] = blobs;
  assert.equal(bytes.includes(cv.email), false);
  assert.equal(path.includes("owner"), false);
  assert.deepEqual(await store.restore("owner", ref), cv);
  assert.deepEqual(await store.restore("owner", JSON.stringify(cv)), cv);
  await assert.rejects(store.restore("someone", ref));
  await assert.rejects(store.restore("owner", "supabase:v1:../file"));
  await assert.rejects(versionStore({ key: randomBytes(32) }, connect).restore("owner", ref));
  await assert.rejects(
    versionStore(settings, async () => ({ remove: async () => ({ error: true }) })).remove(
      "owner",
      ref,
    ),
  );
  assert.equal(blobs.size, 1);
  bytes[20] ^= 1;
  await assert.rejects(store.restore("owner", ref));
  await store.remove("owner", ref);
  assert.equal(blobs.size, 0);
});
