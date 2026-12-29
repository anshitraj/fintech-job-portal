import { database, maxAge, read } from "./database.mjs";
import type { Job, Report } from "./types";

const columns =
  "id,company,domain,sector,title,location,region,mode,type,level,posted,checked,low,high,currency,skills,visa";
const fields = columns + ",(SELECT first FROM seen WHERE seen.job=jobs.id) AS first";
const active =
  "id NOT IN (SELECT job FROM blocked) AND checked > ? AND (expires IS NULL OR expires > ?)";
const times = () => [Date.now() - maxAge, Date.now()];
export type HiringStats = {
  company: string;
  domain: string;
  sector: string;
  total: number;
  recent: number;
  paid: number;
  mode: number;
  place: number;
  contract: number;
};
export function hiringStats(company?: string): HiringStats[] {
  const now = Date.now();
  return database()
    .prepare(
      `SELECT company,domain,sector,count(*) total,
    count(*) FILTER (WHERE posted BETWEEN ? AND ?) recent,
    count(low) paid, count(nullif(mode,'')) mode, count(nullif(location,'')) place,
    count(nullif(type,'')) contract
    FROM jobs WHERE ${active} ${company ? "AND company = ?" : ""} GROUP BY company`,
    )
    .all(
      now - 30 * 86400000,
      now,
      now - maxAge,
      now,
      ...(company ? [company] : []),
    ) as HiringStats[];
}
export function report(): Report {
  const stats = database()
    .prepare(
      `SELECT count(*) total,count(distinct company) employers,
    count(distinct nullif(region,'')) markets, count(low) paid, count(*) filter (where mode='Remote') remote,
    count(*) filter(where region='India') india, min(checked) checked FROM jobs WHERE ${active}`,
    )
    .get(...times());
  return {
    ...stats,
    fx: read("fx") || { time: 0, rates: { USD: 1 } },
    failed: read("refresh")?.failed?.length || 0,
    enabled: Boolean(
      process.env.STRIPE_SECRET_KEY && process.env.SITE_URL && process.env.STRIPE_WEBHOOK_SECRET,
    ),
  } as Report;
}
export function list(preview = false): Job[] {
  const query = preview
    ? `SELECT ${columns},first FROM (SELECT ${fields},row_number() OVER (PARTITION BY company ORDER BY posted DESC,id) position FROM jobs WHERE ${active} AND posted IS NOT NULL) WHERE position=1 ORDER BY posted DESC LIMIT 6`
    : `SELECT ${fields} FROM jobs WHERE ${active} ORDER BY posted DESC,id`;
  return database()
    .prepare(query)
    .all(...times())
    .map((row: Job) => ({ ...row })) as Job[];
}
export function companyRoles(name: string) {
  return database()
    .prepare(`SELECT ${fields} FROM jobs WHERE ${active} AND company=? ORDER BY posted DESC,id`)
    .all(...times(), name) as Job[];
}
export function findJob(id: string) {
  return database()
    .prepare(`SELECT ${fields},description,url,expires FROM jobs WHERE id=? AND ${active}`)
    .get(id, ...times()) as
    (Job & { description: string; url: string; expires: number | null }) | undefined;
}
