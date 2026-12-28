"use client";
import { useEffect, useState } from "react";
import type { Job } from "../lib/types";
import { keywords, score } from "../lib/match";
export function Alerts() {
  const [state, change] = useState("");
  const [msg, set] = useState("");
  const [code, type] = useState("");
  const [busy, run] = useState(false);
  async function request(action: string) {
    run(true);
    try {
      const r = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, code: code.trim() }),
      });
      const data = await r.json();
      change(data.state);
      set(data.message);
    } catch {
      set("Couldn’t update alerts. Please retry.");
    } finally {
      run(false);
    }
  }
  useEffect(() => {
    request("status");
  }, []);
  return (
    <>
      <h2>Email alerts</h2>
      <p>
        Receive a morning digest at 8 am IST when new roles match your selected searches or profile.
        Portfolio views are grouped into hourly updates.
      </p>
      {msg && <p role="status">{msg}</p>}
      {state === "active" && <strong>Alerts are on</strong>}
      {state === "pending" && (
        <>
          <label>
            Confirmation code
            <input
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <button className="btn blue" disabled={busy} onClick={() => request("verify")}>
            Confirm email
          </button>
        </>
      )}
      <div className="toolLinks">
        {(state === "off" || state === "pending") && (
          <button className="btn plain" disabled={busy} onClick={() => request("request")}>
            {state === "off" ? "Email me a code" : "Resend code"}
          </button>
        )}
        {(state === "active" || state === "pending") && (
          <button className="btn plain" disabled={busy} onClick={() => request("stop")}>
            Turn off
          </button>
        )}
      </div>
    </>
  );
}
export function JobChat({
  jobs,
  terms,
  select,
}: {
  jobs: Job[];
  terms: string[];
  select: (id: string) => void;
}) {
  const [input, edit] = useState("");
  const [history, set] = useState<{ q: string; message: string; jobs: Job[] }[]>([]);
  function answer(q: string) {
    const text = q
      .toLowerCase()
      .replace(/bangalore/g, "bengaluru")
      .replace(/engineers\b/g, "engineer")
      .replace(/analysts\b/g, "analyst");
    const mode = text.match(/\b(remote|hybrid|on-site)\b/)?.[0];
    const location = text
      .match(/\bin ([a-z ]+?)(?:\s+(?:with|at|from|for|posted|this|that)\b|[^a-z ]|$)/)?.[1]
      ?.trim();
    const company = jobs.find(
      (j) =>
        j.company.length > 2 && (" " + text + " ").includes(" " + j.company.toLowerCase() + " "),
    )?.company;
    const words = keywords(text);
    const search = words.length ? words : /my (?:profile|skills|matches)/.test(text) ? terms : [];
    const week = /this week|past week/.test(text);
    const paid = /salary|pay range/.test(text);
    const supported = mode || location || company || search.length || week || paid;
    const rows = supported
      ? jobs
          .filter(
            (j) =>
              (!location ||
                (j.location + " " + j.region)
                  .toLowerCase()
                  .replaceAll("bangalore", "bengaluru")
                  .includes(location)) &&
              (!mode || j.mode.toLowerCase() === mode) &&
              (!week || (j.posted && j.posted > Date.now() - 604800000)) &&
              (!paid || j.high) &&
              (!company || j.company === company),
          )
          .map((j) => ({ j, s: score(j, search) }))
          .filter((r) => !search.length || r.s > 0)
          .sort((a, b) => b.s - a.s)
      : [];
    const filters = [
      ...search,
      mode,
      location,
      company,
      week && "past week",
      paid && "salary listed",
    ]
      .filter(Boolean)
      .join(" · ");
    set(
      [
        {
          q,
          message: supported
            ? rows.length + " results ranked for " + filters + "."
            : "Try a title or skill, a work mode, or a location such as “in Mumbai”.",
          jobs: rows.slice(0, 5).map((r) => r.j),
        },
        ...history,
      ].slice(0, 4),
    );
    edit("");
  }
  return (
    <>
      <h2>Job chat</h2>
      <p>
        Search the current index by keyword. Try “Remote backend engineer in India” or “My matches
        this week”.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          answer(input);
        }}
      >
        <label>
          What are you looking for?
          <input required maxLength={200} value={input} onChange={(e) => edit(e.target.value)} />
        </label>
        <button className="btn blue" disabled={!jobs.length}>
          Search jobs
        </button>
      </form>
      <div aria-live="polite">
        {history.map((h, i) => (
          <section className="chatEntry" key={i}>
            <strong>{h.q}</strong>
            <p>{h.message}</p>
            {h.jobs.map((j) => (
              <button key={j.id} onClick={() => select(j.id)}>
                {j.title} · {j.company} ↗
              </button>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
