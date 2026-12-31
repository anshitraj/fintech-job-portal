"use client";

import { ChevronDown } from "lucide-react";
import { resumeScores } from "../lib/resume-check";
import { weights, type Posting } from "../lib/resume-match";
import { type Resume } from "../lib/resume";
import { audit } from "../lib/resume-playbook";

type Target = Posting & { company: string; title: string };
function scores(cv: Resume, job?: Target) {
  return resumeScores(cv, job ?? { skills: "" });
}

export function Review({ cv, job, before }: { cv: Resume; job?: Target; before?: Resume }) {
  const { ats, match, tests, measured, outcomes, values } = scores(cv, job);
  const previous = before ? scores(before, job).values : null;
  const { issues } = audit(cv, job?.skills);
  const count = ats.notes.length;
  const display = (value: number | null) => (value === null ? "—" : value + "%");
  return (
    <details className="review">
      <summary>
        <div className="resumeScores">
          {(Object.keys(values) as (keyof typeof values)[]).map((key) => (
            <div key={key}>
              {key}
              <strong>
                {previous && <small>{display(previous[key])} → </small>}
                {display(values[key])}
              </strong>
            </div>
          ))}
        </div>
        <small>{previous ? "Before → selected edits" : "How the scores work"}</small>
        <ChevronDown size={16} />
      </summary>
      <p>These are estimates from your resume text. Each employer has its own screening process.</p>
      <h4>ATS readiness</h4>
      <p>
        {ats.checks.filter(([, pass]) => pass).length} of {ats.checks.length} equally weighted
        checks passed.
      </p>
      <ul className="readinessList">
        {ats.checks.map(([label, ok]) => (
          <li key={label} className={ok ? "complete" : ""}>
            {ok ? "✓ " : "○ "}
            {label}
          </li>
        ))}
      </ul>
      <h4>Job match{job ? " · " + job.company + " · " + job.title : ""}</h4>
      {!match.total ? (
        <p>
          {job ? "No recognizable criteria in this posting." : "Choose a job to measure the match."}
        </p>
      ) : (
        <>
          <p>
            {match.earned} of {match.total} points for the primary role.{" "}
            {match.fallback
              ? "Only skill tags are available. Each counts once."
              : "We group alternatives and look for evidence in the resume. Required skills count 3 points, responsibilities 2 and preferred skills 1."}{" "}
            This checks skill mentions, not years of experience, location or eligibility.
          </p>
          <p>Expand a requirement to compare the posting and your evidence.</p>
          {match.items.map((item) => (
            <details className="matchEvidence" key={item.options.join("|")}>
              <summary>
                <span>
                  {item.match ? "✓ " : "○ "}
                  {item.options.join(" or ")}
                </span>
                <small>
                  {item.tier} · {item.match ? weights[item.tier] : 0}/{weights[item.tier]}
                </small>
              </summary>
              <p>
                <b>Posting</b> · {item.source}
              </p>
              <p>
                <b>Resume</b> ·{" "}
                {item.evidence || "No evidence found. Add a real example only if you have one."}
              </p>
            </details>
          ))}
        </>
      )}
      <h4>Impact</h4>
      <p>
        {count
          ? measured +
            " measured results and " +
            outcomes +
            " other recognized outcomes in " +
            count +
            " bullets. Repeated claims earn no extra credit."
          : "Add work or project bullets to see impact and writing scores."}
      </p>
      <h4>Writing quality</h4>
      {!!count && (
        <>
          <p>
            Each check counts equally across all bullets. Open “Review bullets” in the editor for
            suggestions.
          </p>
          <ul>
            {tests.map(([label, n]) => (
              <li key={label}>
                {label} · {n}/{count}
              </li>
            ))}
          </ul>
        </>
      )}
      {!!issues.length && (
        <>
          <h4>Next edits</h4>
          <ul>
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
