"use client";
import { useState } from "react";
import { Flag, ShieldCheck, Check, ScanSearch } from "lucide-react";
import { type Job, date, since } from "../lib/types";
import { keywords, overlap, readProfile } from "../lib/match";
import { useAccount } from "./Account";

export function Trust({ job }: { job: Job & { url: string } }) {
  const posted = since(job.posted, Date.now());
  const [reason, set] = useState("");
  const [status, say] = useState("");
  const [show, expand] = useState(false);
  async function submit() {
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job: job.id, reason }),
      });
      if (!res.ok) throw Error();
      say("Report recorded for review.");
      expand(false);
    } catch {
      say("Could not record your report. Try again later.");
    }
  }
  return (
    <div className="trust">
      <div>
        <ShieldCheck size={17} />
        <span>
          Employer feed ·{" "}
          <a href={job.url} target="_blank" rel="noopener noreferrer">
            {new URL(job.url).hostname}
          </a>
        </span>
        <button className="textLink" onClick={() => expand(!show)}>
          <Flag size={14} />
          Report job
        </button>
      </div>
      <small>
        {job.posted
          ? "Posted " + posted + (posted === date(job.posted) ? "" : " (" + date(job.posted) + ")")
          : "Posting date unavailable · First seen " + date(job.first)}{" "}
        · Last checked {new Date(job.checked).toLocaleString()}
      </small>
      {show && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label>
            What looks wrong?{" "}
            <select required value={reason} onChange={(e) => set(e.target.value)}>
              <option value="">Select reason</option>
              {["Suspicious or fake", "Duplicate", "No longer open", "Incorrect details"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <button className="btn plain">Submit report</button>
        </form>
      )}
      {status && <small role="status">{status}</small>}
    </div>
  );
}
export function Reasons({ job }: { job: Job }) {
  const { headline } = useAccount();
  const local = readProfile().terms;
  const words = local.length ? local : keywords(headline);
  const { hits, found, skills, percent } = overlap(job, words);
  return (
    <section className="reasons">
      <h3>Why you match</h3>
      {words.length ? (
        <>
          <span className="fit">{percent}% keyword match</span>
          <p>
            {hits.length
              ? "This listing matches " + hits.length + " of your " + words.length + " profile keywords."
              : "No matching keywords found in the indexed skills or title."}
          </p>
          <div className="skillTags">
            {hits.map((t) => (
              <span key={t}>
                <Check size={14} />
                {t}
              </span>
            ))}
          </div>
          {!!skills.length && (
            <div className="ats">
              <strong>
                <ScanSearch size={17} /> ATS keyword match ·{" "}
                {Math.round((found.length * 100) / skills.length)}%
              </strong>
              <p>
                {found.length} of {skills.length} indexed job skills appear in your profile. This is a
                keyword comparison, not an employer score.
              </p>
              {skills.length > found.length && (
                <small>
                  Other skills mentioned: {skills.filter((t) => !found.includes(t)).join(", ")}.
                </small>
              )}
            </div>
          )}
          <a className="textLink" href="/#match">
            Update match keywords →
          </a>
        </>
      ) : (
        <p>
          <a href="/#match">Add skills or upload your resume</a> to compare keywords with this posting.
        </p>
      )}
    </section>
  );
}
