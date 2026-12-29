import { endpoint } from "./sources.mjs";
import { clean } from "./normalize.mjs";

// Only follow public job-detail links on the same, configured employer board.
export function jobLinks(source, html) {
  const base = new URL(endpoint(source));
  const prefix =
    source.provider === "m" ? "/jobs/" : source.provider === "y" ? "/" : base.pathname + "/";
  const urls = new Map();
  for (const [, href] of html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)) {
    const url = URL.parse(href, base);
    if (
      !url ||
      url.origin !== base.origin ||
      url.username ||
      url.password ||
      !url.pathname.startsWith(prefix)
    )
      continue;
    const match =
      source.provider === "m"
        ? /^([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.exec(url.pathname.slice(prefix.length))
        : source.provider === "y"
          ? /^([a-zA-Z0-9]{7})$/.exec(url.pathname.slice(1))
          : /^(\d+)-[a-z0-9%-]+$/i.exec(url.pathname.slice(prefix.length));
    if (match) urls.set(match[1], base.origin + url.pathname);
  }
  return urls;
}
export function postings(html) {
  const items = [];
  for (const [, body] of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const data = JSON.parse(body);
      const nodes = Array.isArray(data) ? data : data["@graph"] || [data];
      items.push(...nodes.filter((j) => j?.["@type"] === "JobPosting"));
    } catch {
      /* ignore malformed or unrelated metadata */
    }
  }
  return items;
}
export function fromPage(source, id, url, html) {
  const jobs = postings(html);
  const job =
    source.provider === "m"
      ? jobs.length === 1 &&
        html.includes("/jobs/" + id + "/apply") &&
        url === endpoint(source) + "jobs/" + id
        ? jobs[0]
        : undefined
      : jobs.find((j) => String(j.identifier?.value) === String(id));
  const org = job?.hiringOrganization?.name?.trim()?.toLowerCase();
  if (!job || !job.title || !job.description || job.directApply === false || !org) return;
  if (
    org !== source.company.toLowerCase() &&
    !(source.provider === "k" && org === "cashfree payments india private limited")
  )
    return;
  const places = [job.jobLocation]
    .flat()
    .map((l) => l?.address)
    .filter(Boolean);
  const listedMode =
    source.provider === "m"
      ? html.match(/<\/svg>\s*(On-Site|Hybrid|Remote)\s*<\/li>/i)?.[1]
      : undefined;
  const mode = places.find((a) =>
    /^(?:remote|hybrid|onsite)$/i.test(a.addressLocality),
  )?.addressLocality;
  const countries = new Intl.DisplayNames(["en"], { type: "region" });
  const name = (c) => (/^[A-Z]{2}$/.test(c) ? countries.of(c) : c);
  const location =
    [
      ...new Set(
        places
          .filter((a) => !mode || a.addressLocality !== mode)
          .map((a) =>
            [a.addressLocality, a.addressRegion, name(a.addressCountry)].filter(Boolean).join(", "),
          ),
      ),
    ].join("; ") ||
    name(places[0]?.addressCountry) ||
    "";
  return {
    id,
    title: job.title,
    jobUrl: url,
    descriptionPlain: clean(job.description),
    location,
    country: places[0]?.addressCountry,
    workplaceType: job.jobLocationType === "TELECOMMUTE" ? "Remote" : listedMode || mode || "",
    employmentType: String(job.employmentType || "").replaceAll("_", " "),
    publishedAt: job.datePosted,
    application_deadline: job.validThrough,
  };
}

export async function page(url) {
  const request = () =>
    fetch(url, { redirect: "error", signal: AbortSignal.timeout(12000), cache: "no-store" });
  const r = await request().catch((e) => {
    if (
      e.name === "TimeoutError" ||
      ["ECONNRESET", "ETIMEDOUT", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT"].includes(
        e.cause?.code,
      )
    )
      return request();
    throw e;
  });
  if (r.status === 404 || r.status === 410) return "";
  if (!r.ok) throw Error("HTTP " + r.status);
  return r.text();
}

export async function careerPages(source) {
  const html = await page(endpoint(source));
  if (!html) return [];
  const queue = [...jobLinks(source, html)];
  if (!queue.length) throw Error("No recognizable board links");
  const rows = [];
  async function work() {
    while (queue.length) {
      const [id, url] = queue.shift();
      const detail = await page(url);
      const job = fromPage(source, id, url, detail);
      if (job) rows.push(job);
    }
  }
  await Promise.all([work(), work()]);
  if (!rows.length) throw Error("No job metadata");
  return rows;
}

export async function enrichBreezy(source, data) {
  const rows = breezyJobs(source, data);
  for (const row of rows) {
    const url = URL.parse(row.jobUrl);
    if (
      url?.origin !== "https://" + source.board + ".breezy.hr" ||
      url.username ||
      url.password ||
      !url.pathname.startsWith("/p/" + row.id + "-")
    )
      continue;
    const detail = await page(url.href);
    const meta = fromPage(source, row.id, row.jobUrl, detail);
    if (source.startup) {
      if (!detail.includes('href="' + url.pathname + '/apply"')) row.isListed = false;
      const body = detail.match(
        /<div class="description">([\s\S]*?)<\/div>\s*<div class="apply-container">/,
      );
      if (body) row.descriptionPlain = clean(body[1]);
      if (!meta && !row.descriptionPlain) row.isListed = false;
    }
    if (!detail) row.isListed = false;
    if (meta) {
      row.descriptionPlain = meta.descriptionPlain;
      row.application_deadline = meta.application_deadline;
    }
  }
  return rows;
}
export function workableJobs(data) {
  const jobs = new Map();
  for (const j of data.jobs) {
    if (!/^[A-Za-z0-9]+$/.test(j.shortcode)) continue;
    const row = jobs.get(j.shortcode) ?? {
      id: j.shortcode,
      title: j.title,
      descriptionPlain: clean(j.description || ""),
      country: j.country,
      employmentType: j.employment_type,
      workplaceType: j.telecommuting ? "Remote" : "",
      publishedAt: j.published_on,
      jobUrl: j.url,
      locations: new Set(),
    };
    const places = j.locations?.length ? j.locations : [j];
    for (const loc of places)
      if (!loc.hidden) row.locations.add([loc.city, loc.country].filter(Boolean).join(", "));
    jobs.set(j.shortcode, row);
  }
  return [...jobs.values()].map(({ locations, ...j }) => ({
    ...j,
    location: [...locations].filter(Boolean).join("; "),
  }));
}
export function breezyJobs(source, data) {
  return data
    .filter((j) => j.company?.friendly_id === source.board && /^[a-z0-9]+$/.test(j.id))
    .map((j) => ({
      id: j.id,
      title: j.name,
      jobUrl: j.url,
      publishedAt: j.published_date,
      employmentType: j.type?.name,
      location: j.location?.name || "",
      country: j.location?.country?.id,
      workplaceType: j.location?.remote_details?.value || "",
    }));
}
