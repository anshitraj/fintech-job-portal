"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileText, Upload, X } from "lucide-react";
import { readDocument } from "../lib/read-document";
import { importText, type Resume } from "../lib/resume";
import { keywords, readProfile } from "../lib/match";
import { sources, profileHeadline } from "../lib/onboarding";

const titles = ["Add your resume", "What role are you looking for?", "How did you hear about us?"];
const ideas = [
  "Payments analyst",
  "Software engineer",
  "Risk analyst",
  "Product manager",
  "Compliance specialist",
];
export function Onboarding({ uid }: { uid: string }) {
  const [step, move] = useState(0);
  const [cv, setCV] = useState<Resume>();
  const [fileName, file] = useState("");
  const [skills, update] = useState<string[]>([]);
  const [role, select] = useState("");
  const [source, choose] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [saving, save] = useState(false);
  const [warning, warn] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  function remove() {
    file("");
    setCV(undefined);
    update([]);
    warn("");
    fail("");
  }
  async function load(f: File) {
    if (busy || saving) return;
    remove();
    wait(true);
    try {
      const parsed = await readDocument(f);
      const draft = importText(parsed.text);
      setCV(draft);
      file(f.name);
      update(keywords(parsed.text, 10));
      if (parsed.extra)
        warn("We found a separate column or notes. Check your imported details before using them.");
    } catch {
      fail("Choose a text PDF or DOCX under 10 MB, or skip this step.");
    } finally {
      wait(false);
    }
  }
  async function finish(skipAll = false) {
    const headline = skipAll ? "" : profileHeadline(role, skills);
    save(true);
    fail("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headline, source: skipAll ? "" : source }),
      });
      if (!response.ok) throw Error();
      if (!skipAll && cv) sessionStorage.setItem("cv:" + uid, JSON.stringify(cv));
      if (headline)
        sessionStorage.setItem(
          "profile",
          JSON.stringify({ ...readProfile(), terms: keywords(headline), headline }),
        );
      location.replace("/dashboard");
    } catch {
      fail("We couldn’t finish setup. Retry or go straight to your dashboard.");
      save(false);
    }
  }
  function advance() {
    fail("");
    if (step < 2) move(step + 1);
    else finish();
  }
  return (
    <main className="authPage setup">
      <form
        className="setupCard"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !saving) advance();
        }}
      >
        <div className="setupMeta">
          <span>Step {step + 1} of 3</span>
          <button type="button" disabled={busy || saving} onClick={() => finish(true)}>
            Skip setup
          </button>
        </div>
        <div className="setupProgress" aria-hidden="true">
          {titles.map((t, i) => (
            <span key={t} className={i <= step ? "active" : ""} />
          ))}
        </div>
        <h1 tabIndex={-1} ref={heading}>
          {titles[step]}
        </h1>
        {step === 0 && (
          <>
            <p>
              Find relevant jobs and reuse your experience in outreach. Your resume stays in this tab.
            </p>
            <input
              hidden
              type="file"
              ref={input}
              accept=".pdf,.docx"
              aria-label="Upload resume"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) load(f);
                e.target.value = "";
              }}
            />
            {cv ? (
              <div className="setupFile">
                <FileText size={21} />
                <strong>{fileName}</strong>
                <button type="button" aria-label="Remove resume" onClick={remove}>
                  <X size={18} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="setupDrop"
                onClick={() => input.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files[0];
                  if (f) load(f);
                }}
                disabled={busy || saving}
              >
                <Upload size={23} />
                <strong>{busy ? "Reading resume…" : "Upload your resume"}</strong>
                <small>Choose or drop a PDF or DOCX · Up to 10 MB</small>
              </button>
            )}
            {warning && <p role="status">{warning}</p>}
            {cv && (
              <div className="setupReview">
                <small>
                  {skills.length
                    ? "We’ll save these skills for job matching. Click any to remove it."
                    : "No skills selected. You can still choose a role."}
                </small>
                <div className="setupSkills">
                  {skills.map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => update(skills.filter((s) => s !== t))}
                      aria-label={"Remove " + t}
                    >
                      {t}
                      <X size={13} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        {step === 1 && (
          <>
            <p>Choose a suggestion or enter a job title. You can change it in your profile anytime.</p>
            <label className="setupLabel">
              Target role
              <input
                type="text"
                placeholder="e.g. Fraud analyst"
                maxLength={120}
                value={role}
                onChange={(e) => select(e.target.value)}
              />
            </label>
            <div className="setupSkills">
              {ideas.map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={role === t}
                  onClick={() => select(role === t ? "" : t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <p>This helps us understand where job seekers find us.</p>
            <div className="setupSources" role="group" aria-label="How you found us">
              {sources.map((t) => (
                <button
                  type="button"
                  key={t}
                  aria-pressed={source === t}
                  onClick={() => choose(t === source ? "" : t)}
                >
                  {t}
                  {source === t && <Check size={16} />}
                </button>
              ))}
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}{" "}
            {step === 2 && (
              <a className="textLink" href="/dashboard">
                Open dashboard
              </a>
            )}
          </p>
        )}
        <div className="setupActions">
          {step > 0 && (
            <button
              type="button"
              className="btn plain"
              disabled={saving}
              onClick={() => {
                fail("");
                move(step - 1);
              }}
            >
              <ArrowLeft size={16} />
              Back
            </button>
          )}
          <button type="submit" className="btn blue" disabled={busy || saving}>
            {saving
              ? "Saving…"
              : step === 2
                ? "Finish setup"
                : (step === 0 ? !!cv : !!role.trim())
                  ? "Continue"
                  : "Skip this step"}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </main>
  );
}
