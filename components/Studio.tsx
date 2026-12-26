"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ArrowUpRight, Download, Upload, Wand2, Undo2, Check } from "lucide-react";
import { access } from "./Draft";
import { plans, type Tier } from "../lib/plans";
import { date } from "../lib/types";
import { resumeText } from "./Match";
import { empty, type Resume, sections, importText, fields } from "../lib/resume";
import { keywords } from "../lib/match";
type Target = { title: string; company: string; skills: string; url: string; id: string };
const hints: Resume = {
  name: "Full name",
  email: "Email",
  phone: "Phone",
  location: "City and country",
  link: "LinkedIn or website",
  skills: "Skills, separated by commas",
  summary: "Professional summary",
  experience: "Experience",
  education: "Education",
  projects: "Projects",
};
const example = {
  ...empty,
  name: "Asha Mehta",
  email: "asha@example.com",
  location: "Bengaluru, India",
  summary: "Payments analyst with experience in settlement reconciliation and merchant reporting.",
  skills: "SQL, Python, Tableau, Risk analysis",
  experience:
    "Payments analyst · Example Bank · 2023 – Present:\n• Reconciled merchant settlements across three payment rails.\n• Built SQL checks to identify delayed transfers.",
  projects: "Merchant risk dashboard:\n• Visualized chargeback trends by merchant category.",
  education: "B.Com. · Finance · 2023",
};
export function Studio({
  id,
  name,
  email,
  job,
  tier,
  auto,
  count,
  unavailable,
  until,
  billing,
}: {
  id: string;
  name: string;
  email: string;
  job?: Target;
  tier?: Tier;
  auto: boolean;
  count: number;
  unavailable: boolean;
  until?: number | null;
  billing: boolean;
}) {
  const [cv, set] = useState<Resume>(tier ? { ...empty, name, email } : example);
  const [busy, run] = useState(false);
  const [status, notice] = useState("");
  const [left, update] = useState(count);
  const [backup, save] = useState<Resume>();
  const [packet, stage] = useState("");
  const [mode, choose] = useState(auto);
  const file = useRef<HTMLInputElement>(null);
  const key = "cv:" + id;
  useEffect(() => {
    if (tier) {
      const last = sessionStorage.getItem(key);
      if (last) set(JSON.parse(last));
    }
    if (job) sessionStorage.setItem("studioTarget", location.pathname + location.search);
    else sessionStorage.removeItem("studioTarget");
  }, [key, tier, job]);
  function change(value: Resume) {
    set(value);
    stage("");
    notice("");
    sessionStorage.setItem(key, JSON.stringify(value));
  }
  async function upload(f: File) {
    run(true);
    try {
      const imported = importText(await resumeText(f), cv);
      save(cv);
      change(imported);
      notice("Check each section against your original. PDF import may miss lines or headings.");
    } catch {
      notice("Use a text PDF under 10 MB or enter your details below.");
    } finally {
      run(false);
    }
  }
  async function generate(action: "pdf" | "tailor" | "auto") {
    run(true);
    notice("");
    stage("");
    try {
      const response = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cv, job: job?.id, action }),
      });
      if (!response.ok) return notice((await response.json()).error);
      if (action === "tailor") {
        const data = await response.json();
        save(cv);
        change(data.draft);
        update(data.remaining);
        notice("Review the new summary, skill order and bullets. Undo restores your previous version.");
      } else if (action === "auto" && job) {
        const reader = new FileReader();
        reader.onload = () =>
          stage(
            JSON.stringify({
              name: cv.name,
              email: cv.email,
              phone: cv.phone,
              link: cv.link,
              location: cv.location,
              pdf: reader.result,
              url: job.url,
              title: job.title,
              company: job.company,
              expires: Date.now() + 600000,
            }),
          );
        reader.readAsDataURL(await response.blob());
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(await response.blob());
        a.download = "Resume-" + cv.name.replace(/[^\p{L}\p{N}]+/gu, "-") + ".pdf";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        notice("PDF ready. Review your download before sharing.");
      }
    } catch {
      notice("The studio couldn’t complete your request. Please retry.");
    } finally {
      run(false);
    }
  }
  const terms = keywords(job?.skills || "");
  const words = Object.values(cv).join(" ").toLowerCase();
  return (
    <main className="workroom">
      <div className="wrap">
        <a href="/dashboard" className="textLink">
          <ArrowLeft size={16} /> Dashboard
        </a>
        <div className="toolLinks">
          <h1>Resume studio</h1>
          {tier && (
            <small>
              {plans[tier].name} · {until ? "Through " + date(until) : "Lifetime"}
            </small>
          )}
          {billing && (
            <button
              className="textLink"
              onClick={async () => {
                const r = await access({ action: "billing" });
                if (r.url) location.assign(r.url);
                else notice(r.error);
              }}
            >
              Manage billing
            </button>
          )}
        </div>
        {unavailable && (
          <p>This posting is unavailable. Choose a different role to tailor your resume.</p>
        )}
        {job && (
          <div className="toolLinks">
            <strong>
              {job.title} · {job.company}
            </strong>
            <a className="textLink" href={job.url} target="_blank" rel="noreferrer">
              Apply directly for free <ArrowUpRight size={16} />
            </a>
          </div>
        )}
        <div className="studioGrid">
          <div className="workPanel">
            {!tier ? (
              <>
                <h2>{mode ? "Auto-apply" : "Build your resume"}</h2>
                <p>
                  Basic includes a resume builder, PDF exports, two tailored reworks a day (five a week)
                  and assisted form filling in Chrome. You review and submit each application.
                </p>
                <p>
                  Only these tools require a paid plan. Your matches, saved jobs, emails and direct
                  applications stay free.
                </p>
                <a className="btn blue" href="/#pricing">
                  See plans from ₹199 <ArrowUpRight size={16} />
                </a>
                <a className="btn plain" href="/jobs">
                  Browse jobs
                </a>
              </>
            ) : (
              <>
                <div className="switch">
                  <button aria-pressed={!mode} onClick={() => choose(false)}>
                    Resume
                  </button>
                  <button aria-pressed={mode} onClick={() => choose(true)}>
                    Auto-apply
                  </button>
                </div>
                {mode ? (
                  <>
                    <h2>Fill an application</h2>
                    <p>
                      The Chrome extension can fill blank contact fields and attach your PDF on the
                      selected posting. Review all fields and submit on the employer’s site.
                    </p>
                    {!job ? (
                      <a className="btn blue" href="/jobs">
                        Choose a job
                      </a>
                    ) : (
                      <>
                        <details>
                          <summary>Install the Chrome extension</summary>
                          <p>
                            <a className="textLink" href="/api/extension">
                              Download extension ZIP
                            </a>{" "}
                            and extract it. Open chrome://extensions in desktop Chrome. Enable developer
                            mode, choose Load unpacked and select the extracted folder. Pin Fintech Jobs.
                          </p>
                        </details>
                        <p>
                          1. Check your details on the Resume tab. Prepare the PDF, then click the
                          extension here to load this job for ten minutes.
                        </p>
                        <button className="btn blue" onClick={() => generate("auto")} disabled={busy}>
                          <Wand2 size={16} />
                          Prepare auto-apply
                        </button>
                        {packet && (
                          <>
                            <input id="application-packet" type="hidden" readOnly value={packet} />
                            <strong role="status">Ready to load in the extension.</strong>
                            <button className="textLink" onClick={() => stage("")}>
                              Clear prepared data
                            </button>
                          </>
                        )}
                        <p>
                          2. Open the posting and click the extension there to confirm filling.
                          Redirects, embedded forms and custom questions may require manual entry.
                        </p>
                        <a className="btn plain" href={job.url} target="_blank" rel="noreferrer">
                          Open job posting <ArrowUpRight size={16} />
                        </a>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <div className="toolLinks">
                      <button
                        className="btn plain"
                        onClick={() => file.current?.click()}
                        disabled={busy}
                      >
                        <Upload size={15} /> Import PDF
                      </button>
                      <input
                        type="file"
                        accept=".pdf"
                        hidden
                        ref={file}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) upload(f);
                          e.target.value = "";
                        }}
                      />
                      {backup && (
                        <button
                          className="textLink"
                          onClick={() => {
                            change(backup);
                            save(undefined);
                          }}
                        >
                          <Undo2 size={15} />
                          Undo
                        </button>
                      )}
                      <button
                        className="textLink"
                        onClick={() => {
                          if (confirm("Clear this tab’s resume?")) {
                            change({ ...empty, name, email });
                            save(undefined);
                            sessionStorage.removeItem(key);
                          }
                        }}
                      >
                        Clear
                      </button>
                    </div>
                    <p>
                      Edits stay in this tab. Import reads up to 12 pages locally. Tailoring and PDF
                      creation process your text on the server without saving it.
                    </p>
                    {fields.map((field) => (
                      <label key={field}>
                        {hints[field]}
                        {sections.some((s) => s === field) ? (
                          <textarea
                            rows={field === "experience" ? 7 : 3}
                            value={cv[field]}
                            placeholder={
                              field === "experience"
                                ? "Role · Company · Dates:\n- What you built and its impact"
                                : ""
                            }
                            onChange={(e) => change({ ...cv, [field]: e.target.value })}
                          />
                        ) : (
                          <input
                            value={cv[field]}
                            onChange={(e) => change({ ...cv, [field]: e.target.value })}
                          />
                        )}
                      </label>
                    ))}
                  </>
                )}
              </>
            )}
          </div>
          <div className="previewPane">
            {tier && !mode && (
              <>
                <div className="toolLinks">
                  {job ? (
                    <button
                      className="btn blue"
                      disabled={!left || busy}
                      onClick={() => generate("tailor")}
                    >
                      <Wand2 size={16} />
                      Tailor to job · {left} left
                    </button>
                  ) : (
                    <a href="/jobs" className="textLink">
                      Choose a job to tailor
                    </a>
                  )}
                  <button className="btn dark" onClick={() => generate("pdf")} disabled={busy}>
                    <Download size={16} /> Download PDF
                  </button>
                </div>
                {job && (
                  <p>
                    Tailoring uses one rework. It adds a target summary and prioritizes relevant skills
                    and bullets within each role.
                  </p>
                )}
                {terms.length > 0 && (
                  <div className="termList">
                    {terms.map((t) => (
                      <span className={keywords(words).includes(t) ? "matchTerm" : ""} key={t}>
                        {keywords(words).includes(t) && <Check size={13} />}
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
            {(status || busy) && (
              <p role="status" className="statusNote">
                {busy ? "Working…" : status}
              </p>
            )}
            {!tier && <small>Sample resume · Fictional applicant</small>}
            <article className="paper">
              <h2>{cv.name || "Your name"}</h2>
              <small>{[cv.email, cv.phone, cv.location, cv.link].filter(Boolean).join("   |   ")}</small>
              {sections.map((k) =>
                cv[k] ? (
                  <div key={k}>
                    <h3>{k === "summary" ? "Profile" : k}</h3>
                    <p>{cv[k]}</p>
                  </div>
                ) : null,
              )}
            </article>
          </div>
        </div>
      </div>
    </main>
  );
}
