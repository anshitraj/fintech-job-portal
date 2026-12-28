"use client";
import { useState } from "react";
import type { Job } from "../lib/types";
import { useAccount, type Tracked } from "./Account";
const normalize = (s?: string) =>
  s
    ?.toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim();
export function duplicate(saved: Tracked[], job: Pick<Job, "title" | "id" | "company">) {
  const rows = saved.filter((s) =>
    s.events.some((e) => ["Applied", "Interview", "Offer"].includes(e.stage)),
  );
  return (
    rows.find((s) => s.job === job.id) ||
    rows.find(
      (s) =>
        normalize(s.company) === normalize(job.company) &&
        normalize(s.title) === normalize(job.title),
    )
  );
}
export function Warning({ job }: { job: Pick<Job, "title" | "id" | "company"> }) {
  const prior = duplicate(useAccount().saved, job);
  if (!prior) return null;
  const event = prior.events.find((e) => ["Applied", "Offer", "Interview"].includes(e.stage))!;
  return (
    <p role="status" className="applicationWarning">
      {prior.job === job.id ? "Already tracked" : "Possible repeat · same title and company"} ·{" "}
      {event.stage} on {new Date(event.stamp).toLocaleDateString()}{" "}
      {prior.location && " · " + prior.location}.{" "}
      <a href="/dashboard?panel=tracker">Check history</a> before reapplying.
    </p>
  );
}
export function Activity({ jobs }: { jobs?: Job[] }) {
  const { saved, stage } = useAccount();
  const [query, set] = useState("");
  const live = new Set(jobs?.map((j) => j.id));
  const rows = saved.filter(
    (s) =>
      (s.stage !== "Saved" || s.events.some((e) => e.stage !== "Saved")) &&
      [s.title, s.company, s.location, s.stage, s.job]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="library activity">
      <h1>Applications</h1>
      <p>Keep tracking interviews and offers even after a posting leaves the board.</p>
      <input
        type="search"
        aria-label="Search applications"
        placeholder="Search applications"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      {rows.length === 0 && (
        <p>
          No applications here yet.{" "}
          <a className="textLink" href="/jobs">
            Explore jobs
          </a>
        </p>
      )}
      {rows.map((r) => (
        <article key={r.job}>
          <div className="libActions">
            <div>
              <strong>{r.title || r.job}</strong>
              <small>{[r.company, r.location].filter(Boolean).join(" · ")}</small>
            </div>
            <select
              aria-label={"Stage for " + r.title}
              value={r.stage}
              onChange={(e) => stage(r.job, e.target.value)}
            >
              {["Saved", "Applied", "Interview", "Offer", "Passed"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="libActions">
            {live.has(r.job) ? (
              <a className="textLink" href={"/jobs?job=" + encodeURIComponent(r.job)}>
                Open posting ↗
              </a>
            ) : (
              <small>{jobs ? "No longer listed" : "Checking listing…"}</small>
            )}
            <button
              className="textLink"
              onClick={() => {
                stage(r.job, "remove");
              }}
            >
              Remove
            </button>
          </div>
          <details>
            <summary>History · {new Date(r.updated).toLocaleDateString()}</summary>
            {r.events.map((e, i) => (
              <p key={i}>
                {e.stage} · {new Date(e.stamp).toLocaleString()}
              </p>
            ))}
          </details>
        </article>
      ))}
    </div>
  );
}
