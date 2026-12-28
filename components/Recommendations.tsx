"use client";
import { useState } from "react";
import type { Job } from "../lib/types";
import { useAccount } from "./Account";
export function Recommendations({ jobs, initial }: { jobs: Job[]; initial: string }) {
  const { aiOutreach } = useAccount();
  const [profile, set] = useState(initial),
    [busy, run] = useState(false),
    [msg, say] = useState("");
  const [matches, update] = useState<{ id: string; skill: string; evidence: string }[]>([]);
  async function find() {
    run(true);
    say("");
    update([]);
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, confirm: true }),
      });
      const data = await res.json();
      if (!res.ok) return say(data.error);
      update(data.matches);
      say(
        data.matches.length
          ? "Top matches from " +
              data.count +
              " shortlisted roles. Check requirements before applying."
          : "No clear fit. Add a specific project or target role.",
      );
    } catch {
      say("Unable to rank jobs. Please retry.");
    } finally {
      run(false);
    }
  }
  return (
    <div className="library">
      <h2>AI job matches</h2>
      <p>
        Start with a role, where you can work and one example of what you’ve done. We shortlist up
        to 18 current jobs, then Gemini ranks them by fit.
      </p>
      <label>
        Your experience and preferences
        <textarea
          rows={5}
          maxLength={1200}
          disabled={busy}
          placeholder="Payments analyst in Bengaluru. I built SQL checks for daily settlement failures."
          value={profile}
          onChange={(e) => {
            set(e.target.value);
            update([]);
            say("");
          }}
        />
      </label>
      <small>
        {aiOutreach
          ? "Only this text and job details go to Google Vertex AI when you click below. Leave out contact and private details."
          : "Gemini isn’t configured. Keyword matching is still available."}
      </small>
      <button
        className="btn blue"
        disabled={!aiOutreach || busy || profile.trim().length < 3}
        onClick={find}
      >
        {busy ? "Comparing roles…" : "Rank with Gemini"}
      </button>
      <p role="status">{msg}</p>
      {matches.map((m, i) => {
        const j = jobs.find((j) => j.id === m.id);
        return (
          j && (
            <article key={j.id}>
              <a className="textLink" href={"/jobs?job=" + encodeURIComponent(j.id)}>
                {i + 1}. {j.title} ↗
              </a>
              <small>
                {j.company} · {j.location} {j.mode}
              </small>
              <p>Your experience · {m.skill}</p>
              <p>From the posting · “{m.evidence}”</p>
            </article>
          )
        );
      })}
    </div>
  );
}
