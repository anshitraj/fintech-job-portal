import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

let connection;
export const maxAge = 2 * 3600000;
export function database() {
  if (connection) return connection;
  const folder = resolve(process.cwd(), ".data");
  mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(
    process.env.NODE_ENV === "test" ? ":memory:" : resolve(folder, "portal.db"),
  );
  db.exec(`
    PRAGMA busy_timeout = 10000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, source TEXT, company TEXT, domain TEXT, sector TEXT,
      title TEXT, location TEXT, region TEXT, mode TEXT, type TEXT, level TEXT,
      posted INTEGER, checked INTEGER, expires INTEGER, url TEXT, description TEXT,
      low REAL, high REAL, currency TEXT, usd REAL, skills TEXT, visa INTEGER
    );
    CREATE INDEX IF NOT EXISTS employer ON jobs(source);
    CREATE INDEX IF NOT EXISTS newest ON jobs(posted DESC);
    CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS profiles (owner TEXT PRIMARY KEY, headline TEXT);
    CREATE TABLE IF NOT EXISTS onboarding (owner TEXT PRIMARY KEY, source TEXT, completed INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tracker (owner TEXT, job TEXT, stage TEXT, updated INTEGER, PRIMARY KEY(owner,job));
    CREATE TABLE IF NOT EXISTS activity (
      owner TEXT NOT NULL, job TEXT NOT NULL, stage TEXT NOT NULL, stamp INTEGER NOT NULL,
      title TEXT, company TEXT, location TEXT, domain TEXT
    );
    CREATE INDEX IF NOT EXISTS by_user_job ON activity(owner,job,stamp);
    INSERT INTO activity SELECT t.owner,t.job,t.stage,t.updated,j.title,j.company,j.location,j.domain
      FROM tracker t LEFT JOIN jobs j ON j.id=t.job
      WHERE NOT EXISTS(SELECT 1 FROM activity a WHERE a.owner=t.owner AND a.job=t.job);
    CREATE TABLE IF NOT EXISTS searches (
      id INTEGER PRIMARY KEY,owner TEXT NOT NULL,label TEXT NOT NULL,query TEXT NOT NULL,
      alerts INTEGER NOT NULL DEFAULT 0, UNIQUE(owner,query)
    );
    CREATE TABLE IF NOT EXISTS versions (
      id INTEGER PRIMARY KEY,owner TEXT NOT NULL,label TEXT NOT NULL, content TEXT NOT NULL, stamp INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS by_user_version ON versions(owner,stamp);
    CREATE TABLE IF NOT EXISTS seen (job TEXT PRIMARY KEY, first INTEGER);
    CREATE TABLE IF NOT EXISTS flags (job TEXT, reporter TEXT, reason TEXT, created INTEGER, PRIMARY KEY(job,reporter));
    CREATE TABLE IF NOT EXISTS blocked (job TEXT PRIMARY KEY);
    INSERT OR IGNORE INTO seen SELECT id,checked FROM jobs;
    CREATE TABLE IF NOT EXISTS memberships (id TEXT PRIMARY KEY, owner TEXT NOT NULL, tier TEXT NOT NULL, until INTEGER, customer TEXT, subscription TEXT);
    CREATE INDEX IF NOT EXISTS member ON memberships(owner);
    CREATE TABLE IF NOT EXISTS job_prompts (
      owner TEXT NOT NULL, job TEXT NOT NULL, stamp INTEGER NOT NULL, PRIMARY KEY(owner,job)
    );
    CREATE INDEX IF NOT EXISTS prompt_window ON job_prompts(owner,stamp);
    CREATE TABLE IF NOT EXISTS usage (owner TEXT, kind TEXT, stamp INTEGER);
    CREATE INDEX IF NOT EXISTS metering ON usage(owner,kind,stamp);
    CREATE TABLE IF NOT EXISTS alerts (owner TEXT PRIMARY KEY, email TEXT, token TEXT, sent INTEGER, lastDigest INTEGER, lastViews INTEGER, views INTEGER);
    CREATE TABLE IF NOT EXISTS alert_links (owner TEXT PRIMARY KEY, sent INTEGER NOT NULL, key TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS receipts (checkout TEXT PRIMARY KEY, owner TEXT NOT NULL, plan TEXT NOT NULL, price TEXT NOT NULL, note TEXT NOT NULL, next INTEGER NOT NULL, retries INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS showcase (id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT, author TEXT, body TEXT, url TEXT, views INTEGER DEFAULT 0, created INTEGER);
    CREATE INDEX IF NOT EXISTS publisher ON showcase(owner);
  `);
  connection = db;
  return db;
}
export function read(key) {
  const row = database().prepare("SELECT value FROM state WHERE key=?").get(key);
  return row ? JSON.parse(row.value) : null;
}
export function write(key, value) {
  database().prepare("INSERT OR REPLACE INTO state VALUES (?,?)").run(key, JSON.stringify(value));
}
