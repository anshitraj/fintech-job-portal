import { ycOpenings } from "./yc.mjs";
import { directOpenings } from "./direct.mjs";
import { careerPages, enrichBreezy, workableJobs, fromPage } from "./career-pages.mjs";
import { database, read, write, maxAge } from "./database.mjs";
import { normalize } from "./normalize.mjs";
import { sources, endpoint } from "./sources.mjs";
import { setTimeout as pause } from "node:timers/promises";

async function get(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return response.json();
}

async function postings(source) {
  if (source.provider === "yc") return ycOpenings(source);
  if (source.provider === "d") return directOpenings(source);
  if (["k", "t", "y", "m"].includes(source.provider)) return careerPages(source);
  if (source.provider === "w") {
    const [domain, site] = source.board.split("/");
    const url =
      "https://" +
      domain +
      ".myworkdayjobs.com/wday/cxs/" +
      domain.split(".")[0] +
      "/" +
      site +
      "/jobs";
    const rows = [];
    for (let offset = 0; offset < 2000; offset += 20) {
      await pause(1100);
      const { jobPostings, total } = await get(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ offset, limit: 20, searchText: "", appliedFacets: {} }),
      });
      rows.push(...jobPostings);
      if (offset + 20 >= total || jobPostings.length < 20) break;
    }
    return rows;
  }
  const data = await get(endpoint(source));
  if (source.provider === "b") return enrichBreezy(source, data);
  if (source.provider === "u") return workableJobs(data);
  if (source.key === "g-stripe") {
    // Some Greenhouse listings use the literal placeholder LOCATION.
    const missing = data.jobs.filter((j) => j.location?.name === "LOCATION");
    for (const job of missing.slice(0, 12)) {
      try {
        const url = new URL(job.absolute_url);
        if (url.origin !== "https://stripe.com") continue;
        const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6500) });
        if (!r.ok || new URL(r.url).origin !== url.origin) continue;
        const verified = fromPage(source, job.id, job.absolute_url, await r.text());
        if (verified?.location) {
          job.location = { name: verified.location };
          job.country = verified.country;
          job.employmentType = verified.employmentType;
        }
      } catch {
        /* Use the board's office information when published. */
      }
    }
  }
  if (source.provider === "s") {
    const rows = data.content;
    for (let offset = rows.length; offset < data.totalFound; offset += 100) {
      if (!offset) throw Error("Empty first page");
      const page = await get(endpoint(source, offset));
      if (!page.content.length) throw Error("Incomplete board");
      rows.push(...page.content);
    }
    return rows;
  }
  return data.jobs || data;
}

export function replaceBoard(source, raw, rates) {
  const now = Date.now();
  const db = database();
  const rows = raw.map((j) => normalize(source, j, rates, now)).filter(Boolean);
  if (source.key === "l-paytmpayments") rows.sort((a, b) => b[11] - a[11]);
  const insert = db.prepare(
    "INSERT OR IGNORE INTO jobs VALUES (" + Array(22).fill("?").join(",") + ")",
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    // Retain the original check time only on transient fetch errors. A closed page
    // (404/410), a disabled form or an expired deadline removes its row immediately.
    const keep = source.provider === "d" ? raw.unavailable || [] : [];
    const except = keep.length ? " AND id NOT IN (" + keep.map(() => "?").join(",") + ")" : "";
    db.prepare("DELETE FROM jobs WHERE source=?" + except).run(source.key, ...keep);
    const seen = db.prepare("INSERT OR IGNORE INTO seen(job,first) VALUES(?,?)");
    const links = new Set();
    const copies = new Set();
    for (const row of rows) {
      const [title, location] = row.slice(5, 7);
      const content =
        source.key === "l-paytmpayments"
          ? [title, location, row[8], row[9]].join("\u0000").toLowerCase().replace(/\s+/g, " ")
          : row[15]
            ? [title, location, row[8], row[9], row[15]]
                .join("\u0000")
                .toLowerCase()
                .replace(/\s+/g, " ")
            : row[14];
      seen.run(row[0], now);
      // YeNo uses a single role picker for all of its advertised positions.
      const link = source.key === "d-yeno" ? row[14] + "\u0000" + title : row[14];
      if (!links.has(link) && !copies.has(content)) insert.run(...row);
      copies.add(content);
      links.add(link);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export async function refresh(force = false) {
  const start = Date.now();
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  if (!force && start - (read("started") || 0) < 30 * 60000) {
    db.exec("COMMIT");
    return;
  }
  write("started", start);
  db.exec("COMMIT");
  const fx = read("fx");
  if (!fx || fx.next < start) {
    try {
      const data = await get("https://open.er-api.com/v6/latest/USD");
      if (data.rates?.INR)
        write("fx", {
          rates: data.rates,
          time: data.time_last_update_unix * 1000,
          next: data.time_next_update_unix * 1000,
        });
    } catch (error) {
      console.warn("Exchange rates unavailable", error.message);
    }
  }
  const rates = read("fx")?.rates || { USD: 1 };
  const failed = [];
  async function consume(queue) {
    while (queue.length) {
      const source = queue.shift();
      try {
        const raw = await postings(source);
        replaceBoard(source, raw, rates);
        if (raw.unavailable?.length) failed.push(source.company);
      } catch (e) {
        if (source.startup || e.message === "HTTP 404" || e.message === "HTTP 410")
          replaceBoard(source, [], rates);
        if (source.provider === "yc" && e.message === "YC HTTP 429") write("ycNext", source.key);
        failed.push(source.company);
        console.warn(source.company, e.message);
      }
    }
  }
  // Resume at the first deferred board after a rate limit so later employers
  // are not perpetually skipped on subsequent scheduled refreshes.
  const yc = sources.filter((s) => s.provider === "yc");
  const cursor = read("ycNext");
  const next = yc.findIndex((s) => s.key === cursor);
  if (next > 0) yc.push(...yc.splice(0, next));
  write("ycNext", null);
  const queue = sources.filter((s) => !["w", "yc"].includes(s.provider));
  await Promise.all([
    consume(sources.filter((s) => s.provider === "w")),
    consume(yc),
    ...Array.from({ length: 5 }, () => consume(queue)),
  ]);
  const end = Date.now();
  db.prepare("DELETE FROM jobs WHERE checked < ? OR expires <= ?").run(start - maxAge, end);
  write("refresh", { start, end, failed });
  console.log(
    "Job sync complete",
    db.prepare("SELECT count(*) as jobs,count(distinct company) as companies FROM jobs").get(),
    failed.length,
    "failed sources",
  );
}
