import type { Job } from "./types";
import { sharedOn } from "./discovery.mjs";
export const filters = [
  "q",
  "location",
  "mode",
  "sector",
  "region",
  "company",
  "level",
  "type",
  "days",
  "min",
  "discovery",
  "paid",
  "visa",
];
export function cleanQuery(raw: string) {
  const query = new URLSearchParams(raw),
    out = new URLSearchParams();
  for (const key of [...filters, "currency", "sort"]) {
    const v = query.get(key)?.trim();
    if (v) out.set(key, v);
  }
  return filters.some((k) => out.has(k)) ? out.toString() : "";
}
const place = (s: string) =>
  s.toLowerCase().replaceAll("bangalore", "bengaluru").replaceAll("gurgaon", "gurugram");
export function searchFilter(
  params: URLSearchParams,
  rates: Record<string, number>,
  now = Date.now(),
) {
  const get = (k: string) => params.get(k) || "";
  const q = get("q").toLowerCase().split(/\s+/).filter(Boolean),
    location = place(get("location").trim());
  const keys = (["sector", "company", "mode", "level", "type", "region"] as const).filter((k) =>
    get(k),
  );
  const floor = Number(get("min")),
    days = Number(get("days"));
  const code = get("currency") || "USD";
  return (job: Job) => {
    if (!sharedOn(job.id, get("discovery")) || keys.some((k) => get(k) !== job[k])) return false;
    if (days && (!job.posted || job.posted < now - days * 86400000)) return false;
    if ((get("paid") && !job.low) || (get("visa") && !job.visa)) return false;
    if (
      floor > 0 &&
      (!job.currency ||
        !job.high ||
        !((job.high * (rates[code] || 1)) / rates[job.currency] >= floor))
    )
      return false;
    if (location && !place(job.location + " " + job.region).includes(location)) return false;
    const content = [job.title, job.company, job.sector, job.mode, job.skills]
      .join(" ")
      .toLowerCase();
    return q.every((w) => content.includes(w));
  };
}
