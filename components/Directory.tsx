"use client";
import { useState, useEffect, useMemo } from "react";
import {
  Search,
  MapPin,
  SlidersHorizontal,
  Bookmark,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { count, date, type Job, type Report } from "../lib/types";
import { useSaved, Currency, Rows, Detail } from "./Jobs";
import { sharedOn } from "../lib/discovery.mjs";
import { readProfile, score } from "../lib/match";

const limit = 20;
const filters = [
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
function unique(items: string[]) {
  return [...new Set(items.filter(Boolean))].sort();
}
export function Directory() {
  const state = useSaved();
  const [data, setData] = useState<{ jobs: Job[]; report: Report }>();
  const [params, setParams] = useState(new URLSearchParams());
  const [terms, setTerms] = useState<string[]>([]);
  const [show, setShow] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const update = () => {
      setParams(new URLSearchParams(location.search));
      setTerms(readProfile().terms);
    };
    update();
    window.addEventListener("popstate", update);
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      fetch("/api/jobs")
        .then((r) => r.json())
        .then((result) => {
          if (live) {
            setData(result);
            setError(false);
            timer = setTimeout(refresh, result.jobs.length ? 300000 : 12000);
          }
        })
        .catch(() => {
          if (live) {
            setError(true);
            timer = setTimeout(refresh, 30000);
          }
        });
    }
    window.addEventListener("job-closed", refresh);
    refresh();
    return () => {
      window.removeEventListener("job-closed", refresh);
      live = false;
      clearTimeout(timer);
      window.removeEventListener("popstate", update);
    };
  }, []);
  const get = (key: string) => params.get(key) || "";
  function change(key: string, value: string, history = false) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page" && key !== "job") next.delete("page");
    if (key === "match") next.delete("sort");
    window.history[history ? "pushState" : "replaceState"](
      null,
      "",
      "/jobs" + (next.size ? "?" + next : ""),
    );
    setParams(next);
  }
  const all = data?.jobs;
  const choices = useMemo(
    () => ({
      region: unique(all?.map((j) => j.region) || []),
      sector: unique(all?.map((j) => j.sector) || []),
      company: unique(all?.map((j) => j.company) || []),
      type: unique(all?.map((j) => j.type) || []),
      level: unique(all?.map((j) => j.level) || []),
      mode: ["Remote", "Hybrid", "On-site"],
    }),
    [all],
  );
  const match = !!get("match");
  const saved = !!get("saved");
  const code = get("currency") || "USD";
  const sort = get("sort") || (match ? "Best match" : "Newest");
  const filtered = useMemo(() => {
    if (!data) return [];
    const q = get("q").toLowerCase().trim().split(/\s+/).filter(Boolean);
    const location = get("location").trim().toLowerCase();
    const choices = ["sector", "company", "mode", "level", "type", "region"].filter((k) =>
      get(k),
    ) as (keyof Job)[];
    const rates = data.report.fx.rates;
    const floor = Number(get("min")) || 0;
    const days = Number(get("days"));
    const ranked = [];
    for (const job of data.jobs) {
      if (!sharedOn(job.id, get("discovery"))) continue;
      if (saved && !state.saved.includes(job.id)) continue;
      if (choices.some((k) => get(k) !== job[k])) continue;
      if (days && (!job.posted || job.posted < Date.now() - days * 86400000)) continue;
      if ((get("paid") && !job.low) || (get("visa") && !job.visa)) continue;
      const pay = job.currency && job.high ? job.high / rates[job.currency] || 0 : 0;
      if (floor > 0 && pay * (rates[code] || 1) < floor) continue;
      if (location) {
        const places = (job.location + " " + job.region)
          .toLowerCase()
          .replaceAll("bangalore", "bengaluru")
          .replaceAll("gurgaon", "gurugram");
        if (
          !places.includes(
            location.replaceAll("bangalore", "bengaluru").replaceAll("gurgaon", "gurugram"),
          )
        )
          continue;
      }
      const content = [job.title, job.company, job.sector, job.mode, job.skills].join(" ").toLowerCase();
      if (!q.every((word) => content.includes(word))) continue;
      const points = match ? score(job, terms) : 0;
      if (match && points === 0) continue;
      ranked.push({ job, pay, points });
    }
    if (sort === "Best match") ranked.sort((a, b) => b.points - a.points);
    if (sort === "Highest salary") ranked.sort((a, b) => b.pay - a.pay);
    return ranked.map((r) => r.job);
  }, [params, terms, state.saved, data]);

  const pages = Math.ceil(filtered.length / limit);
  const page = Math.min(pages || 1, Math.max(1, parseInt(get("page")) || 1));
  const savedCount = useMemo(
    () => all?.reduce((n, job) => n + Number(state.saved.includes(job.id)), 0) || 0,
    [all, state.saved],
  );
  const title = match ? "Your matches" : saved ? "Saved jobs" : "Explore jobs";
  function select(key: string, label: string, values: string[], value = get(key)) {
    return (
      <select
        aria-label={label}
        className={get(key) ? "chosen" : ""}
        value={value}
        onChange={(e) => change(key, e.target.value)}
      >
        {key !== "sort" && <option value="">{label}</option>}
        {values.map((v) => (
          <option key={v} value={v}>
            {key === "days"
              ? "Past " + v + " days"
              : key === "discovery" && v === "Social"
                ? "X + LinkedIn"
                : v}
          </option>
        ))}
      </select>
    );
  }
  const reset = "/jobs" + (saved ? "?saved=1" : match ? "?match=1" : "");
  const active = filters.filter((k) => get(k));
  const extra = active.filter(
    (k) => !["mode", "q", "sector", "location", "region", "discovery"].includes(k),
  ).length;
  function move(page: number) {
    change("page", String(page), true);
    document.getElementById("list")?.scrollIntoView({ block: "start" });
  }
  return (
    <main className="directory wrap">
      <div className="sectionTop">
        <h1>{title}</h1>
        {saved || match ? (
          <a className="btn plain" href="/jobs">
            <ArrowLeft size={16} />
            All jobs
          </a>
        ) : (
          <a
            className="btn plain"
            href="/jobs?saved=1"
            onClick={(event) => {
              if (!state.gate("see saved jobs")) event.preventDefault();
            }}
          >
            <Bookmark size={16} />
            Saved ({savedCount})
          </a>
        )}
      </div>
      {match && (
        <div className="terms">
          {terms.length ? (
            <>
              <span>Ranked by</span>
              {terms.map((t, i) => (
                <button
                  key={i}
                  className="chip"
                  onClick={() => {
                    const updated = terms.filter((_, n) => n !== i);
                    setTerms(updated);
                    sessionStorage.setItem(
                      "profile",
                      JSON.stringify({ ...readProfile(), terms: updated }),
                    );
                  }}
                >
                  {t} <X size={13} />
                </button>
              ))}
            </>
          ) : (
            <span>No matching skills in this tab.</span>
          )}
          <a href="/#match">Update profile</a>
        </div>
      )}
      <div className="filters">
        <div className="searchBar">
          <label>
            <Search size={19} />
            <input
              aria-label="Search jobs"
              placeholder="Job title, skill or company"
              value={get("q")}
              onChange={(e) => change("q", e.target.value)}
              type="search"
            />
          </label>
          <label>
            <MapPin size={18} />
            <input
              aria-label="Location"
              placeholder="City or country"
              value={get("location")}
              onChange={(e) => change("location", e.target.value)}
              type="search"
            />
          </label>
          <button className="btn dark" onClick={() => setShow(!show)} aria-expanded={show}>
            <SlidersHorizontal size={17} />
            Filters {extra || ""}
          </button>
        </div>
        <div className="filterRow">
          {select("mode", "Work setup", choices.mode)}
          {select("sector", "Sector", choices.sector)}
          {select("region", "Country / region", choices.region)}
          {select("discovery", "All sources", ["Social", "X", "LinkedIn"])}
          {data && <Currency code={code} onChange={(v) => change("currency", v)} fx={data.report.fx} />}
          {!!active.length && (
            <a className="clear" href={reset}>
              Clear all <X size={14} />
            </a>
          )}
        </div>
        {show && (
          <div className="advanced">
            {select("company", "Company", choices.company)}
            {select("type", "Job type", choices.type)}
            {select("level", "Experience", choices.level)}
            {select("days", "Date posted", ["3", "7", "14", "30"])}
            <label>
              Minimum salary ({code === "Original" ? "USD" : code}){" "}
              <input
                aria-label="Minimum annual salary"
                min="0"
                type="number"
                placeholder="Annual"
                value={get("min")}
                onChange={(e) => change("min", e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!get("paid")}
                onChange={(e) => change("paid", e.target.checked ? "1" : "")}
              />
              Salary disclosed
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!get("visa")}
                onChange={(e) => change("visa", e.target.checked ? "1" : "")}
              />
              Visa sponsorship
            </label>
            <small>
              Minimum pay compares the top of the published annual range. Experience is inferred from
              titles. Unspecified fields are excluded when filtering.
            </small>
          </div>
        )}
      </div>
      {get("discovery") && (
        <p className="discoveryNote">
          Found on {get("discovery") === "Social" ? "X or LinkedIn" : get("discovery")}. Only roles still
          listed on company hiring boards appear here. Dates come from those boards.
        </p>
      )}
      {error && (
        <p className="error">
          Unable to refresh listings. <a href={reset}>Try again</a>
        </p>
      )}
      {!data && !error && (
        <div className="loader" role="status">
          <RefreshCw size={18} /> Loading jobs…
        </div>
      )}
      {data && (
        <>
          <div className="sectionTop resultsBar" id="list">
            <strong aria-live="polite">
              {count(filtered.length)} {filtered.length === 1 ? "job" : "jobs"}
            </strong>
            {select(
              "sort",
              "Sort by",
              match ? ["Best match", "Newest", "Highest salary"] : ["Newest", "Highest salary"],
              sort,
            )}
          </div>
          {filtered.length ? (
            <Rows
              jobs={filtered.slice((page - 1) * limit, page * limit)}
              state={state}
              fx={data.report.fx}
              code={code}
              now={Date.now()}
              open={(id) => change("job", id, true)}
            />
          ) : (
            <div className="empty">
              <h2>
                {saved && !savedCount
                  ? "No saved jobs yet"
                  : !all?.length
                    ? "Checking employer feeds"
                    : "No jobs found"}
              </h2>
              <p>
                {saved
                  ? "Bookmark openings to keep them in your account. Closed roles drop out automatically."
                  : "Try another role or broaden your filters."}
              </p>
              <a href="/jobs" className="btn dark">
                Browse all jobs
              </a>
            </div>
          )}
          {pages > 1 && (
            <div className="pagination">
              <button aria-label="Previous page" onClick={() => move(page - 1)} disabled={page <= 1}>
                <ChevronLeft size={18} />
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button aria-label="Next page" onClick={() => move(page + 1)} disabled={page >= pages}>
                <ChevronRight size={18} />
              </button>
            </div>
          )}
          <p className="attribution">
            {data.report.checked && (
              <>Employer feeds checked since {new Date(data.report.checked).toLocaleString()}. </>
            )}
            Approximate conversions via <a href="https://www.exchangerate-api.com/">ExchangeRate-API</a>
            {data.report.fx.time ? " on " + date(data.report.fx.time) : ""}.{" "}
            <a href="/results">View coverage</a>
          </p>
          {get("job") && (
            <Detail
              key={get("job")}
              id={get("job")}
              close={() => change("job", "")}
              state={state}
              code={code}
              fx={data.report.fx}
            />
          )}
        </>
      )}
    </main>
  );
}
