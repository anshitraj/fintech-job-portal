import { notFound } from "next/navigation";
import { cache } from "react";
import { findJob } from "../../../lib/catalog";
import { companyPath, jobPath, jobSchema, pageMeta, pageSegment, safeJson } from "../../../lib/seo";
import { date } from "../../../lib/types";
import { Mark } from "../../../components/Jobs";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
const getRole = cache((id: string) => {
  const job = findJob(pageSegment(id));
  if (!job || URL.parse(job.url)?.protocol !== "https:") notFound();
  return job;
});
export async function generateMetadata({ params }: Props) {
  const job = getRole((await params).id);
  return pageMeta(
    jobPath(job.id),
    job.title + " at " + job.company + " | Fintech Jobs",
    [job.title, job.company, job.location, job.mode, job.type].filter(Boolean).join(" · ") +
      ". Review the posting and apply on the employer’s site.",
  );
}
export default async function Opening({ params }: Props) {
  const job = getRole((await params).id);
  const schema = jobSchema(job);
  return (
    <main className="wrap block library employer listingPage">
      {schema && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(schema) }} />
      )}
      <a className="textLink" href="/jobs">
        ← Browse jobs
      </a>
      <div className="libActions">
        <Mark job={{ domain: job.domain }} />
        <div>
          <h1>{job.title}</h1>
          <a className="textLink" href={companyPath(job.company)}>
            {job.company} ↗
          </a>
        </div>
      </div>
      <p>{[job.location, job.mode, job.type].filter(Boolean).join(" · ")}</p>
      <small>
        {job.posted
          ? "Posted " + date(job.posted)
          : job.first
            ? "First seen " + date(job.first)
            : "Checked " + date(job.checked)}
        {job.expires ? " · Closes " + date(job.expires) : ""}
      </small>
      {job.low && job.high && job.currency ? (
        <p>
          {job.currency} {job.low.toLocaleString("en-US")}–{job.high.toLocaleString("en-US")} per
          year
        </p>
      ) : null}
      <div className="toolLinks">
        <a href={job.url} className="btn blue" target="_blank" rel="noopener noreferrer">
          Apply on employer site ↗
        </a>
        <a href={"/jobs?job=" + encodeURIComponent(job.id)} className="btn plain">
          Save or draft a message
        </a>
      </div>
      <h2>Job description</h2>
      <div className="jobCopy">
        {job.description || "See the employer’s posting for responsibilities and requirements."}
      </div>
    </main>
  );
}
