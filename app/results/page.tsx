import { Results } from "../../components/Results";
import { report } from "../../lib/catalog";
import { database, maxAge } from "../../lib/database.mjs";
import { count } from "../../lib/types";
import { ArrowUpRight } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Results | Fintech Jobs" };
export default function Page() {
  const stats = report();
  const companies = database()
    .prepare(
      "SELECT company,domain,sector,count(*) n FROM jobs WHERE id NOT IN (SELECT job FROM blocked) AND checked>? AND (expires IS NULL OR expires>?) GROUP BY company ORDER BY n DESC",
    )
    .all(Date.now() - maxAge, Date.now()) as {
    company: string;
    domain: string;
    sector: string;
    n: number;
  }[];
  return (
    <main>
      <Results stats={stats} full />
      <section className="wrap breakdown">
        <h2>Who’s hiring</h2>
        <a className="textLink" href="/companies">Compare companies and hiring scores →</a>
        <p>
          {count(stats.markets)} markets · {count(stats.paid)} listings with published annual pay
        </p>
        <div className="companyGrid">
          {companies.map((c) => (
            <a key={c.company} href={"/jobs?company=" + encodeURIComponent(c.company)}>
              <img alt="" src={"/marks/" + c.domain + ".png"} loading="lazy" />
              <div>
                <strong>{c.company}</strong>
                <small>
                  {c.n} {c.n === 1 ? "opening" : "openings"} · {c.sector}
                </small>
              </div>
              <ArrowUpRight size={17} />
            </a>
          ))}
        </div>
        <p className="attribution">
          Coverage reflects participating public job boards, not the entire market. Feeds refresh every
          30 minutes while this server is running. Listings are removed after two hours without
          confirmation.{" "}
          {stats.checked ? "Oldest check: " + new Date(stats.checked).toUTCString() + ". " : ""}
          {stats.failed ? stats.failed + " feeds could not be refreshed on the last run." : ""}
        </p>
      </section>
    </main>
  );
}
