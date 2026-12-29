import { read } from "../../../lib/database.mjs";
import { hiringScore, profiles, monitored } from "../../../lib/companies";
import { HiringScore } from "../../../components/HiringScore";
import { companyRoles, hiringStats } from "../../../lib/catalog";
import { notFound } from "next/navigation";
import { Mark } from "../../../components/Jobs";
import { since } from "../../../lib/types";
import { companyPath, jobPath, pageMeta, pageSegment } from "../../../lib/seo";
export async function generateMetadata({ params }: { params: Promise<{ name: string }> }) {
  const name = pageSegment((await params).name);
  return pageMeta(
    companyPath(name),
    name + " careers | Fintech Jobs",
    "Explore current openings at " + name + ", hiring locations and work arrangements.",
  );
}
export const dynamic = "force-dynamic";
export default async function Company({ params }: { params: Promise<{ name: string }> }) {
  const name = pageSegment((await params).name);
  const roles = companyRoles(name);
  const profile = profiles.get(name);
  const employer = profile ?? roles[0];
  if (!employer) notFound();
  const failed = read("refresh")?.failed?.includes(name);
  const rating = hiringScore(hiringStats(name)[0]);
  const cities = [...new Set(roles.map((j) => j.region || j.location).filter(Boolean))];
  const link = "/jobs?company=" + encodeURIComponent(name);
  const modes = [...new Set(roles.map((j) => j.mode).filter(Boolean))];
  return (
    <main className="wrap block library employer">
      <a className="textLink" href="/companies">
        ← All companies
      </a>
      <div className="libActions">
        <Mark job={{ domain: employer.domain }} />
        <div>
          <h1>{name}</h1>
          <p>{[employer.sector, profile?.country, employer.domain].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {profile && (
        <section className="firmFacts">
          <div>
            <small>Backed by Y Combinator</small>
            <a
              className="textLink"
              href={"https://www.ycombinator.com/companies/" + profile.slug}
              target="_blank"
              rel="noreferrer"
            >
              YC {profile.batch} ↗
            </a>
          </div>
          <div>
            <small>YC company stage</small>
            {profile.stage}
          </div>
          <div>
            <small>Reported round · may be historical</small>
            {profile.evidence ? (
              <a className="textLink" href={profile.evidence} target="_blank" rel="noreferrer">
                {profile.round} ↗
              </a>
            ) : (
              "Unconfirmed"
            )}
          </div>
        </section>
      )}
      {profile && (
        <div className="toolLinks">
          <a className="textLink" href={profile.website} target="_blank" rel="noreferrer">
            Company website ↗
          </a>
          {profile.careers ? (
            <a className="textLink" href={profile.careers} target="_blank" rel="noreferrer">
              Careers page ↗
            </a>
          ) : (
            <a
              className="textLink"
              href={"https://www.ycombinator.com/companies/" + profile.slug + "/jobs"}
              target="_blank"
              rel="noreferrer"
            >
              Check jobs on YC ↗
            </a>
          )}
        </div>
      )}
      <div className="companyStats">
        <div>
          <strong>{roles.length}</strong>Open roles
        </div>
        <div>
          <strong>{roles.filter((j) => j.mode === "Remote").length}</strong>Remote roles
        </div>
        <div>
          <strong>{roles.filter((j) => j.low).length}</strong>Salary listed
        </div>
      </div>
      {rating ? (
        <section className="firmRating">
          <div>
            <HiringScore value={rating.value} />
            <div>
              <h3>Hiring score · {rating.value.toFixed(1)}/10</h3>
              <p>
                Based on posting dates and the details provided in {roles.length} open{" "}
                {roles.length === 1 ? "role" : "roles"}.
              </p>
            </div>
          </div>
          {rating.factors.map((f) => (
            <div key={f.label} className="firmMetric">
              <span>
                {f.label} ({f.count}/{roles.length})
              </span>
              <meter min={0} max={f.weight} value={f.points} aria-label={f.label} />
              <strong>
                {f.points.toFixed(1)} / {f.weight}
              </strong>
            </div>
          ))}
          <small>
            Each factor earns its share of the available points. The score measures listing
            freshness and transparency. It does not assess workplace quality or predict your
            chances.
          </small>
        </section>
      ) : (
        <p>
          No confirmed openings right now.{" "}
          {failed
            ? "The last board check failed. Check the employer’s page directly."
            : !monitored.has(name)
              ? "We don’t have a live feed for this company. Check the links above for openings."
              : "A hiring score appears when we can verify an open role."}
        </p>
      )}
      {cities.length > 0 && (
        <p>
          Hiring in {cities.slice(0, 8).join(", ")}
          {cities.length > 8 ? " and " + (cities.length - 8) + " other markets" : ""}.
        </p>
      )}
      {roles.length > 0 && (
        <>
          <div className="toolLinks">
            <a className="btn blue" href={link}>
              All openings ↗
            </a>
            {modes.map((m) => (
              <a key={m} className="btn plain" href={link + "&mode=" + encodeURIComponent(m)}>
                {m}
              </a>
            ))}
          </div>
          <h2>Current openings</h2>
          <small>
            Last checked {since(Math.max(...roles.map((j) => j.checked)), Date.now()).toLowerCase()}
            . Confirm availability on the application page.
          </small>
        </>
      )}
      {roles.slice(0, 12).map((j) => (
        <article key={j.id}>
          <a className="textLink" href={jobPath(j.id)}>
            {j.title} ↗
          </a>
          <small>
            {[j.location || j.region, j.mode, j.type].filter(Boolean).join(" · ")} ·{" "}
            {j.posted ? "Posted" : "First seen"} {since(j.posted || j.first, Date.now())}
          </small>
        </article>
      ))}
      {roles.length > 12 && (
        <a className="textLink" href={link}>
          See all {roles.length} roles →
        </a>
      )}
    </main>
  );
}
