"use client";
import { useState, useEffect } from "react";
import { BookmarkPlus } from "lucide-react";
import { useAccount } from "./Account";
import { Modal } from "./Modal";
import { cleanQuery } from "../lib/search";
import type { Resume } from "../lib/resume";

type Item = { id: number; label: string; stamp: number; query: string; alerts: number };
function useLibrary(kind: string) {
  const [items, set] = useState<Item[]>([]),
    [busy, run] = useState(false),
    [message, say] = useState("");
  async function request(action: string, values: object = {}) {
    run(true);
    say("");
    try {
      const r = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, action, ...values }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      if (data.items) set(data.items);
      if (action === "save") say(kind === "versions" ? "Version saved." : "Search saved.");
      return data;
    } catch (e) {
      say(e instanceof Error ? e.message : "Please retry.");
    } finally {
      run(false);
    }
  }
  useEffect(() => {
    request("list");
  }, []);
  return { items, busy, request, message };
}
export function SearchLibrary({ query }: { query: string }) {
  const { gate } = useAccount();
  const [visible, show] = useState(false);
  const clean = cleanQuery(query);
  return (
    <>
      <button
        className="btn plain"
        onClick={() => {
          if (gate("save searches", "", "searches")) show(true);
        }}
      >
        <BookmarkPlus size={16} />
        {clean ? "Save search" : "Saved searches"}
      </button>
      {visible && (
        <Modal title="Saved searches" close={() => show(false)}>
          <Searches query={clean} />
        </Modal>
      )}
    </>
  );
}
export function Searches({ query = "" }: { query?: string }) {
  const { items, busy, request, message } = useLibrary("searches");
  const [label, name] = useState(
    [...new URLSearchParams(query)]
      .filter(([k]) => !["currency", "sort"].includes(k))
      .map(([k, v]) => (["paid", "visa"].includes(k) ? k : v))
      .join(" · ")
      .slice(0, 90),
  );
  const [alerts, enable] = useState(false);
  return (
    <div className="library">
      <h2>Saved searches</h2>
      {query && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            request("save", { query, label, alerts });
          }}
        >
          <label>
            Search name
            <input required maxLength={90} value={label} onChange={(e) => name(e.target.value)} />
          </label>
          <label className="tick">
            <input type="checkbox" checked={alerts} onChange={(e) => enable(e.target.checked)} />
            Include new matches in my digest
          </label>
          <button className="btn blue" disabled={busy}>
            Save filters
          </button>
        </form>
      )}
      <p>
        Your daily digest uses searches with alerts on. When none are on, it uses your profile.{" "}
        <a className="textLink" href="/dashboard?panel=alerts">
          Confirm email or manage delivery
        </a>
      </p>
      {message && <p role="status">{message}</p>}
      {items.map((i) => (
        <article key={i.id}>
          <a className="textLink" href={"/jobs?" + i.query}>
            {i.label} ↗
          </a>
          <div className="libActions">
            <label className="tick">
              <input
                type="checkbox"
                checked={!!i.alerts}
                disabled={busy}
                onChange={(e) => request("toggle", { id: i.id, alerts: e.target.checked })}
              />
              Daily alerts
            </label>
            <button
              className="textLink"
              disabled={busy}
              onClick={() => request("remove", { id: i.id })}
            >
              Remove
            </button>
          </div>
        </article>
      ))}
      {!busy && !items.length && !query && (
        <a href="/jobs" className="btn plain">
          Choose filters in Explore jobs
        </a>
      )}
    </div>
  );
}
export function Versions({
  cv,
  title,
  restore,
  canSave = true,
}: {
  cv: Resume;
  title: string;
  restore: (cv: Resume) => void;
  canSave?: boolean;
}) {
  const { items, busy, request, message } = useLibrary("versions");
  const [label, name] = useState(title.slice(0, 90));
  return (
    <details className="library">
      <summary>Resume history ({items.length})</summary>
      <p>
        Saved versions include your contact details and resume text. They stay in your account until
        you delete them. Other edits stay in this tab.
      </p>
      {canSave && (
        <>
          <label>
            Version name
            <input maxLength={90} value={label} onChange={(e) => name(e.target.value)} />
          </label>
          <button
            className="btn plain"
            disabled={busy || !label.trim()}
            onClick={() => request("save", { cv, label })}
          >
            Save this version
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {items.map((i) => (
        <article key={i.id}>
          <strong>{i.label}</strong>
          <small>{new Date(i.stamp).toLocaleString()}</small>
          <div className="libActions">
            {canSave && (
              <button
                className="textLink"
                disabled={busy}
                onClick={async () => {
                  if (confirm("Replace the current draft with this version?")) {
                    const result = await request("restore", { id: i.id });
                    if (result?.cv) restore(result.cv);
                  }
                }}
              >
                Restore
              </button>
            )}
            <button
              className="textLink"
              disabled={busy}
              onClick={() => {
                if (confirm("Permanently delete this version?")) request("remove", { id: i.id });
              }}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </details>
  );
}
