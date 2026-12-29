import { directory, profiles } from "../../lib/companies";
import { companyPath, pageMeta } from "../../lib/seo";
import { Mark } from "../../components/Jobs";
import { HiringScore } from "../../components/HiringScore";
import { ArrowUpRight, Search } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = pageMeta(
  "/companies",
  "Fintech company directory | Fintech Jobs",
  "Find fintech and crypto employers by country, YC batch, company stage, reported funding and hiring score.",
);

type Query = Record<string, string | string[] | undefined>;
export default async function Companies({ searchParams }: { searchParams: Promise<Query> }) {
  const raw = await searchParams;
  const get = (k: string) => (typeof raw[k] === "string" ? raw[k].trim() : "");
  const q = get("q").toLowerCase();
  const all = directory();
  const options = (key: "country" | "stage" | "sector" | "round") =>
    [...new Set(all.map((c) => c[key]).filter(Boolean))].sort();
  const filters = ["country", "sector", "stage", "round"] as const;
  const labels = {
    country: "All countries",
    sector: "All sectors",
    stage: "All YC stages",
    round: "All funding rounds",
  };
  const sort = get("sort");
  const filtered = all
    .filter(
      (c) =>
        (!q ||
          [c.name, c.domain, c.batch, c.country, c.sector].join(" ").toLowerCase().includes(q)) &&
        filters.every((k) => !get(k) || get(k) === c[k]) &&
        (!get("yc") || c.batch) &&
        (!get("hiring") || c.total > 0),
    )
    .sort(
      (a, b) =>
        (sort === "name"
          ? 0
          : sort === "score"
            ? (b.score ?? -1) - (a.score ?? -1)
            : b.total - a.total) || a.name.localeCompare(b.name),
    );
  const pages = Math.max(1, Math.ceil(filtered.length / 24));
  const page = Math.max(1, Math.min(pages, parseInt(get("page")) || 1));
  function link(p: number) {
    const params = new URLSearchParams();
    for (const k of ["q", ...filters, "sort", "yc", "hiring"]) if (get(k)) params.set(k, get(k));
    params.set("page", String(p));
    return "/companies?" + params + "#employers";
  }
  return (
    <main className="wrap block library firms">
      <div className="firmHeading">
        <div>
          <h1>Fintech companies</h1>
          <p>
            {all.length} companies · {profiles.size} YC startup profiles ·{" "}
            {all.filter((c) => c.total).length} hiring now
          </p>
        </div>
        <a className="textLink" href="/jobs">
          Search all jobs →
        </a>
      </div>
      <form action="/companies" className="firmFilters">
        <div className="firmQuery">
          <label>
            <Search size={18} />
            <input
              type="search"
              aria-label="Search companies"
              name="q"
              defaultValue={get("q")}
              placeholder="Company, website or YC batch"
            />
          </label>
          <select name="sort" aria-label="Sort by" defaultValue={sort}>
            <option value="">Most openings</option>
            <option value="score">Highest hiring score</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <div className="firmSelects">
          {filters.map((k) => (
            <select
              key={k}
              aria-label={k === "country" ? "Company country" : labels[k]}
              name={k}
              defaultValue={get(k)}
            >
              <option value="">{labels[k]}</option>
              {options(k).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          ))}
        </div>
        <div className="firmChecks">
          <label className="tick">
            <input type="checkbox" name="hiring" defaultChecked={!!get("hiring")} />
            Hiring now
          </label>
          <label className="tick">
            <input type="checkbox" name="yc" defaultChecked={!!get("yc")} />
            YC-backed
          </label>
          <a className="textLink" href="/companies">
            Reset
          </a>
          <button className="btn blue" type="submit">
            Find companies
          </button>
        </div>
      </form>
      <div className="firmHeading" id="employers">
        <strong>
          {filtered.length} {filtered.length === 1 ? "company" : "companies"}
        </strong>
        <details>
          <summary>How hiring scores work</summary>
          <p>
            Each company earns up to 10 points based on the share of its current jobs posted in the
            last 30 days (3), listing annual pay (3), specifying work arrangement (2), location (1)
            and job type (1). Missing details earn no points. Companies without confirmed openings
            are unrated.
          </p>
          <p>
            Country and stage come from YC profiles. Early and Growth describe company maturity.
            Reported funding rounds are linked to sources and may have been followed by later
            rounds.
          </p>
        </details>
      </div>
      <div className="firmGrid">
        {filtered.slice((page - 1) * 24, page * 24).map((c) => (
          <a href={companyPath(c.name)} className="firmTile" key={c.name}>
            <div>
              <Mark job={{ domain: c.domain }} />
              <HiringScore value={c.score} />
            </div>
            <h3>{c.name}</h3>
            <p>{[c.sector, c.country].filter(Boolean).join(" · ")}</p>
            <small>
              {[c.batch && "YC " + c.batch, c.stage, c.round].filter(Boolean).join(" · ") ||
                c.domain}
            </small>
            <div className="firmBottom">
              <span>
                {c.total
                  ? c.total + (c.total === 1 ? " opening" : " openings")
                  : "No confirmed openings"}
              </span>
              <ArrowUpRight size={17} />
            </div>
          </a>
        ))}
      </div>
      {!filtered.length && (
        <p>
          No companies match these filters.{" "}
          <a className="textLink" href="/companies">
            Clear filters
          </a>
        </p>
      )}
      {pages > 1 && (
        <nav className="firmPager" aria-label="Company pages">
          {page > 1 && (
            <a className="btn plain" href={link(page - 1)}>
              ← Previous
            </a>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <a className="btn plain" href={link(page + 1)}>
              Next →
            </a>
          )}
        </nav>
      )}
      <small>
        Company profiles from{" "}
        <a className="textLink" href="https://www.ycombinator.com/companies">
          Y Combinator
        </a>{" "}
        via{" "}
        <a className="textLink" href="https://github.com/yc-oss/api">
          YC-OSS
        </a>
        . Logos belong to their respective companies. Openings come from employers’ own hiring
        pages.
      </small>
    </main>
  );
}
