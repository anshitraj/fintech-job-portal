import { list } from "../../../lib/catalog";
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
  const roles = list().filter((j) => j.company === name);
  if (!roles.length) notFound();
  const employer = roles[0];
  const cities = [...new Set(roles.map((j) => j.region || j.location).filter(Boolean))];
  const link = "/jobs?company=" + encodeURIComponent(name);
  const modes = [...new Set(roles.map((j) => j.mode).filter(Boolean))];
  return (
    <main className="wrap block library employer">
      <a className="textLink" href="/jobs">
        ← Explore jobs
      </a>
      <div className="libActions">
        <Mark job={employer} />
        <div>
          <h1>{name}</h1>
          <p>
            {employer.sector} · {employer.domain}
          </p>
        </div>
      </div>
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
      {cities.length > 0 && (
        <p>
          Hiring in {cities.slice(0, 8).join(", ")}
          {cities.length > 8 ? " and " + (cities.length - 8) + " other markets" : ""}.
        </p>
      )}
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
