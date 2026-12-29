import he from "he";
import { setTimeout as pause } from "node:timers/promises";
import { endpoint } from "./sources.mjs";

const origin = "https://www.ycombinator.com";
let retryAfter = 0;

async function page(url) {
  if (Date.now() < retryAfter) throw Error("YC paused after rate limit");
  await pause(1000);
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 429) retryAfter = Date.now() + 1800000;
  if (response.status === 404 || response.status === 410 || response.status === 302) return "";
  if (!response.ok) throw Error("YC HTTP " + response.status);
  return response.text();
}

function props(html, source) {
  const data = html.match(/\bdata-page="([^"]+)"/)?.[1];
  if (!data) return;
  const p = JSON.parse(he.decode(data)).props;
  const c = p?.company;
  const host = URL.parse(c?.website)?.hostname;
  if (
    c?.slug === source.board &&
    c.ycdc_status === "Active" &&
    (host === source.domain || host?.endsWith("." + source.domain))
  )
    return p;
}

function valid(j, path) {
  return (
    j &&
    !j.isIncomplete &&
    Number.isSafeInteger(j.id) &&
    j.companyUrl + "/jobs" === path &&
    typeof j.url === "string" &&
    j.url.startsWith(path + "/") &&
    /^[\w-]+$/.test(j.url.slice(path.length + 1)) &&
    ["https://account.ycombinator.com", "https://www.workatastartup.com"].includes(
      URL.parse(j.applyUrl)?.origin,
    )
  );
}

// Accept only the company's own postings, never related jobs, search hits or a hiring flag.
export async function ycOpenings(source, load = page) {
  const board = endpoint(source);
  const path = new URL(board).pathname;
  const info = props(await load(board), source);
  if (!info?.jobPostings) return [];
  const rows = [];
  for (const j of info.jobPostings) {
    if (!valid(j, path)) continue;
    const jobUrl = origin + j.url;
    const html = await load(jobUrl);
    const detail = props(html, source);
    const job = detail?.job;
    if (
      !valid(job, path) ||
      job.id !== j.id ||
      job.url !== j.url ||
      detail.company.id !== info.company.id
    )
      continue;
    const schema = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if (!schema) continue;
    const data = JSON.parse(schema[1]);
    if (
      data["@type"] !== "JobPosting" ||
      data.url !== jobUrl ||
      !data.description ||
      !Date.parse(data.datePosted)
    )
      continue;
    if (data.validThrough && !(Date.parse(data.validThrough) > Date.now())) continue;
    const salary = data.baseSalary;
    rows.push({
      id: job.id,
      jobUrl,
      title: job.title,
      location: job.location,
      employmentType: job.type,
      description: data.description,
      publishedAt: data.datePosted,
      application_deadline: data.validThrough,
      salaryRange:
        salary?.value?.unitText === "YEAR" && /^[A-Z]{3}$/.test(salary.currency)
          ? {
              min: salary.value.minValue,
              max: salary.value.maxValue,
              currency: salary.currency,
              interval: "year",
            }
          : undefined,
    });
  }
  return rows;
}
