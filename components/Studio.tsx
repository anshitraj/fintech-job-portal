"use client";
import { BulletCoach } from "./BulletCoach";
import { Review } from "./ResumeScores";
import { TailoringReview } from "./SkillReview";
import { jobMatch } from "../lib/resume-match";
import { metricPrompts } from "../lib/resume-check";
import {
  allLinks,
  formats,
  formatOf,
  orderFor,
  separateContacts,
  showSummary,
  type Format,
} from "../lib/resume-design";
import { useAccount } from "./Account";
import { duplicate, Warning } from "./Activity";
import { Versions } from "./SearchLibrary";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ArrowUpRight, Download, Upload, Wand2, Undo2 } from "lucide-react";
import { AddEntry, PostingPicker, type Entry } from "./ResumeGuide";
import { levels, groupSkills, type Level } from "../lib/resume-playbook";
import { type Job } from "../lib/types";
import { Modal } from "./Modal";
import { type Evidence } from "../lib/ai-tailor";
import { access } from "./Draft";
import { plans, type Tier } from "../lib/plans";
import { date } from "../lib/types";
import { readDocument, type SourceText } from "../lib/read-document";
import {
  empty,
  type Resume,
  sections,
  importText,
  fields,
  type Layout,
  labels,
  limits,
} from "../lib/resume";
import { Changes, PdfPreview, Paste, FitReview, type Proof, type Overflow } from "./ResumeTools";
type Target = {
  title: string;
  company: string;
  skills: string;
  description: string;
  url: string;
  id: string;
};
const hints: Resume = {
  name: "Full name",
  title: "Professional title · Optional",
  achievements: "Achievements, awards or publications",
  email: "Email",
  phone: "Phone",
  location: "City and country",
  github: "GitHub profile URL",
  linkedin: "LinkedIn profile URL",
  link: "Portfolio or additional links",
  skills: "Skills, separated by commas",
  summary: "Summary · Optional, 2–3 lines",
  experience: "Experience",
  education: "Education · Degree, school, years and optional GPA",
  projects: "Projects",
  certifications: "Certifications",
  additional: "Additional information",
};
const example = {
  ...empty,
  name: "Anika Rao",
  title: "Backend Engineer",
  email: "anika@example.com",
  phone: "+1 415 555 0142",
  location: "Bengaluru, India",
  github: "github.com/anika-example",
  linkedin: "linkedin.com/in/anika-example",
  summary: "Backend engineer building payment APIs and settlement tools in Go and Python.",
  skills: "Languages: Go, Python, SQL\nInfrastructure: Kafka, Redis, PostgreSQL",
  experience:
    "Backend Engineer | Cedar Lane Payments | Jul 2024 to Present\n• Cut p95 checkout latency from 840 ms to 310 ms by batching PostgreSQL reads.\n• Prevented repeat charges by adding idempotency keys to an API handling 2 million requests a day.\n• Reduced daily reconciliation from 95 to 30 minutes with a Python job that flags unmatched transfers.",
  projects:
    "Ledger Replay | Go, PostgreSQL\n• Replayed 100,000 synthetic transactions to check balances after worker restarts.",
  education: "B.Tech. in Computer Science | Example Institute of Technology | 2018 to 2022",
};
export function Studio({
  id,
  name,
  email,
  job,
  tier,
  ai,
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
  ai: boolean;
  auto: boolean;
  count: number;
  unavailable: boolean;
  until?: number | null;
  billing: boolean;
}) {
  const account = useAccount();
  const [cv, set] = useState<Resume>(tier ? { ...empty, name, email } : example);
  const [busy, run] = useState(false);
  const [status, notice] = useState("");
  const [left, update] = useState(count);
  const [entry, openEntry] = useState<Entry>();
  const [level, setLevel] = useState<Level>("unset");
  const [targets, selectTargets] = useState<Pick<Job, "id" | "title" | "company" | "skills">[]>([]);
  const [master, keepMaster] = useState<Resume>();
  const [layout, arrange] = useState<Layout>("experience");
  const [pages, limit] = useState(1);
  const [format, setFormat] = useState<Format>("classic");
  const [summaryChoice, pickSummary] = useState<boolean>();
  const includeSummary = showSummary(level, summaryChoice);
  const visible = includeSummary ? cv : { ...cv, summary: "" };
  const order = orderFor(layout, format).filter((k) => includeSummary || k !== "summary");
  const links = allLinks(cv).join(" | ");
  const lookKey = "resumeLook:" + id;
  function setLook(next: Format, summary: boolean | undefined) {
    setFormat(next);
    pickSummary(summary);
    stage("");
    preview(undefined);
    sessionStorage.setItem(lookKey, JSON.stringify({ format: next, summary }));
  }
  const [paste, pasting] = useState<SourceText>();
  const [draft, propose] = useState<{
    draft: Resume;
    evidence?: Evidence[];
    skipped?: number;
  }>();
  const [confirmAI, askAI] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [before, setBefore] = useState<Resume>();
  const [generating, setGenerating] = useState("");
  const [overflow, reviewFit] = useState<Overflow>();
  const [proof, preview] = useState<Proof>();
  const [backup, save] = useState<Resume>();
  const [packet, stage] = useState("");
  const [mode, choose] = useState(auto);
  const file = useRef<HTMLInputElement>(null);
  const key = "cv:" + id;
  const masterKey = "master:" + id;
  function markMaster(value: Resume) {
    keepMaster(value);
    sessionStorage.setItem(masterKey, JSON.stringify(value));
  }
  useEffect(() => {
    if (tier) {
      const look = JSON.parse(sessionStorage.getItem(lookKey) || "{}");
      setFormat(formatOf(look.format));
      pickSummary(typeof look.summary === "boolean" ? look.summary : undefined);
      const prefs = JSON.parse(sessionStorage.getItem("resumePrefs:" + id) || "null");
      if (prefs && Object.hasOwn(levels, prefs.level)) {
        setLevel(prefs.level);
        arrange(prefs.level === "student" ? "education" : "experience");
        limit(prefs.level === "experienced" && prefs.pages === 2 ? 2 : 1);
      }
      const original = sessionStorage.getItem(masterKey);
      if (original) keepMaster({ ...empty, ...JSON.parse(original) });
      const last = sessionStorage.getItem(key);
      if (last) set(separateContacts({ ...empty, ...JSON.parse(last) }));
    }
    if (job) sessionStorage.setItem("studioTarget", location.pathname + location.search);
    else sessionStorage.removeItem("studioTarget");
  }, [key, tier, job, id, masterKey, lookKey]);
  function change(value: Resume) {
    set(value);
    stage("");
    notice("");
    preview(undefined);
    sessionStorage.setItem(key, JSON.stringify(value));
  }
  function replace(value: Resume) {
    save(cv);
    change(separateContacts(value));
    propose(undefined);
    reviewFit(undefined);
  }
  function startTailoring() {
    if (
      !cv.name.trim() ||
      !/^\S+@\S+\.\S+$/.test(cv.email.trim()) ||
      !(cv.experience.trim() || cv.projects.trim() || cv.education.trim())
    )
      return notice(
        "Add your name, email and at least one role, project or school before tailoring.",
      );
    setBefore(undefined);
    if (
      job &&
      (jobMatch(visible, job).items.some((item) => !item.match) || metricPrompts(cv).length)
    )
      setReviewing(true);
    else continueTailoring();
  }
  function continueTailoring(confirmed?: Resume) {
    setReviewing(false);
    const value = confirmed ? { ...confirmed, summary: cv.summary } : cv;
    if (confirmed) {
      setBefore(visible);
      replace(value);
    }
    if (ai) askAI(true);
    else generate("tailor", value, pages, value !== cv);
  }
  function parse(text: string) {
    const imported = separateContacts(importText(text));
    replace(imported);
    if (!master) markMaster(imported);
    pasting(undefined);
    notice("Review all fields before exporting. Some headings, dates and columns can be misread.");
  }
  async function upload(f: File) {
    run(true);
    try {
      const data = await readDocument(f);
      if (data.extra) pasting(data);
      else parse(data.text);
    } catch {
      notice(
        "Use a text PDF of up to 12 pages or a DOCX under 10 MB. For scans, paste the text instead.",
      );
    } finally {
      run(false);
    }
  }
  function download(blob: Blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = cv.name.trim().replace(/[^\p{L}\p{N}]+/gu, "-") + "-Resume.pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    notice("PDF ready. Review your download before sharing.");
  }
  async function generate(
    action: "pdf" | "tailor" | "tailor-ai" | "auto" | "preview",
    value = cv,
    target = pages,
    savedEvidence = false,
  ) {
    if (!value.name.trim() || !/^\S+@[^\s@]+\.[^\s@]+$/.test(value.email.trim()))
      return notice("Check the name and email address first.");
    run(true);
    setGenerating(
      {
        "tailor-ai": "Gemini is comparing your resume with the job description…",
        tailor: "Prioritizing relevant experience and checking your edits…",
        preview: "Checking page fit and preparing your PDF…",
        pdf: "Preparing your PDF…",
        auto: "Preparing your application…",
      }[action],
    );
    notice("");
    stage("");
    try {
      const response = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cv: includeSummary ? value : { ...value, summary: "" },
          includeSummary,
          format,
          job: job?.id,
          action: action === "preview" ? "pdf" : action,
          layout,
          level,
          targets: targets.map((t) => t.id),
          pages: target,
        }),
      });
      if (!response.ok) {
        const detail = await response.json();
        if (detail.overflow) {
          choose(false);
          reviewFit(detail);
        } else notice(detail.error);
        return;
      }
      if (action === "tailor" || action === "tailor-ai") {
        const data = await response.json();
        if (data.unchanged && savedEvidence) {
          propose({ draft: includeSummary ? value : { ...value, summary: "" } });
          return;
        }
        if (data.unchanged)
          return notice(
            "Your current skills and bullet order already fit this role. No rework used.",
          );
        update(data.remaining);
        propose(data);
        return;
      }
      const blob = await response.blob();
      const rendered = Number(response.headers.get("X-Resume-Pages"));
      if (action === "auto" && job) {
        const reader = new FileReader();
        const pdf = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        stage(
          JSON.stringify({
            name: value.name,
            email: value.email,
            phone: value.phone,
            link: allLinks(value).join(" | "),
            location: value.location,
            pdf,
            url: job.url,
            title: job.title,
            company: job.company,
            expires: Date.now() + 600000,
          }),
        );
      } else if (action === "preview")
        preview({
          blob,
          pages: rendered,
          fill: Number(response.headers.get("X-Resume-Fill")),
          size: response.headers.get("X-Resume-Type-Size") || "",
        });
      else download(blob);
    } catch {
      notice("The studio couldn’t complete your request. Please retry.");
    } finally {
      run(false);
      setGenerating("");
    }
  }
  const length = Object.values(visible).join(" ").trim().split(/\s+/).filter(Boolean).length;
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
                <Versions cv={cv} restore={replace} title="" canSave={false} />
                <h2>{mode ? "Auto-apply" : "Build your resume"}</h2>
                <p>
                  Paid plans include a resume builder, PDF exports, tailored reworks and assisted
                  form filling in Chrome. Import PDF or Word, then build a one-page resume or allow
                  two pages for longer careers. You review and submit each application.
                </p>
                <p>
                  Only these tools require a paid plan. Your matches, saved jobs, emails and direct
                  applications stay free.
                </p>
                <a className="btn blue" href="/pricing">
                  See plans from ₹{plans.monthlyPro.inr} <ArrowUpRight size={16} />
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
                <Versions
                  cv={visible}
                  restore={replace}
                  title={job ? job.title + " · " + job.company : "My resume"}
                />
                {mode ? (
                  <>
                    <h2>Review and apply</h2>
                    {job && <Warning job={job} />}
                    <p>
                      The Chrome extension can fill blank contact fields and attach your PDF on the
                      selected posting. You approve each submission.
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
                            and extract it. Open chrome://extensions in desktop Chrome. Enable
                            developer mode, choose Load unpacked and select the extracted folder.
                            Pin Fintech Jobs.
                          </p>
                        </details>
                        <p>
                          1. Check your details on the Resume tab. Prepare the PDF, then click the
                          extension here to load this job for ten minutes.
                        </p>
                        <button
                          className="btn blue"
                          onClick={() => {
                            if (
                              !duplicate(account.saved, job) ||
                              confirm(
                                "You’ve tracked an application for this job or a similar posting. Prepare another application anyway?",
                              )
                            )
                              generate("auto");
                          }}
                          disabled={busy || !account.ready}
                        >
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
                          2. Open the posting and click the extension there to confirm filling. 3.
                          Review every field and attachment, then reopen the extension. Choose
                          Submit application on supported forms or finish on the employer site.
                          Check the employer’s confirmation before marking as applied.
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
                        <Upload size={15} /> Import PDF or DOCX
                      </button>
                      <input
                        type="file"
                        accept=".pdf,.docx"
                        hidden
                        ref={file}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) upload(f);
                          e.target.value = "";
                        }}
                      />
                      <button
                        className="textLink"
                        disabled={busy}
                        onClick={() => pasting({ text: "", extra: "" })}
                      >
                        Paste text
                      </button>
                      {backup && (
                        <button
                          className="textLink"
                          disabled={busy}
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
                        disabled={busy}
                        onClick={() => {
                          if (confirm("Clear this tab’s resume and master copy?")) {
                            change({ ...empty, name, email });
                            save(undefined);
                            sessionStorage.removeItem(key);
                            keepMaster(undefined);
                            sessionStorage.removeItem(masterKey);
                          }
                        }}
                      >
                        Clear
                      </button>
                    </div>
                    <p className="docNote">
                      Files are read on this device. Your text goes to the server only for
                      tailoring, PDF preview, export or auto-apply.
                    </p>
                    <PostingPicker
                      primary={job}
                      targets={targets}
                      select={selectTargets}
                      disabled={busy}
                    />
                    <div className="layoutOptions">
                      <label>
                        Experience level
                        <select
                          value={level}
                          disabled={busy}
                          onChange={(e) => {
                            const next = e.target.value as Level;
                            setLevel(next);
                            setLook(format, undefined);
                            arrange(next === "student" ? "education" : "experience");
                            limit(1);
                            stage("");
                            sessionStorage.setItem(
                              "resumePrefs:" + id,
                              JSON.stringify({ level: next, pages: 1 }),
                            );
                          }}
                        >
                          {Object.entries(levels).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Page limit
                        <select
                          value={pages}
                          disabled={busy || level !== "experienced"}
                          onChange={(e) => {
                            limit(Number(e.target.value));
                            sessionStorage.setItem(
                              "resumePrefs:" + id,
                              JSON.stringify({
                                level,
                                pages: Number(e.target.value),
                              }),
                            );
                            stage("");
                          }}
                        >
                          <option value="1">One page</option>
                          <option value="2">Up to two pages</option>
                        </select>
                      </label>
                    </div>
                    <small>
                      {level === "unset"
                        ? "Choose a level to set section order and length."
                        : level === "student"
                          ? "Education and projects lead the student format."
                          : "Your format sets the section order."}{" "}
                      {level === "experienced"
                        ? "Allow a second page only for relevant work."
                        : level === "unset"
                          ? ""
                          : "One page for under five years of experience."}
                    </small>
                    <fieldset className="formatPick" disabled={busy}>
                      <legend>Resume format</legend>
                      <div>
                        {(Object.keys(formats) as Format[]).map((f) => (
                          <button
                            key={f}
                            className={"formatTile style-" + f}
                            type="button"
                            aria-pressed={format === f}
                            onClick={() => setLook(f, summaryChoice)}
                          >
                            <b>{formats[f][0]}</b>
                            <small>
                              {layout === "education" && ["technical", "projects"].includes(f)
                                ? formats[f][1].split(" · ")[0] + " · education first"
                                : formats[f][1]}
                            </small>
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset className="summaryPick" disabled={busy}>
                      <legend>Include a professional summary?</legend>
                      <div>
                        {[true, false].map((v) => (
                          <label key={String(v)}>
                            <input
                              type="radio"
                              name="includeSummary"
                              checked={includeSummary === v}
                              onChange={() => setLook(format, v)}
                            />
                            {v ? "Yes" : "No"}
                          </label>
                        ))}
                      </div>
                      <small>
                        {includeSummary
                          ? "Tailoring can suggest a short summary from your work. Review it before export."
                          : cv.summary
                            ? "Your draft is kept in this tab and left out of the export."
                            : "The resume starts with your first section."}
                      </small>
                    </fieldset>
                    <details className="targetList">
                      <summary>Master resume {master ? "· saved in this tab" : ""}</summary>
                      <p>Keep a complete copy before making changes for a particular job.</p>
                      <div className="toolLinks">
                        <button
                          className="btn plain"
                          disabled={busy}
                          onClick={() => {
                            if (!master || confirm("Replace your master copy with this version?")) {
                              markMaster(cv);
                              notice("Master saved in this tab.");
                            }
                          }}
                        >
                          Save as master
                        </button>
                        {master && (
                          <button
                            className="textLink"
                            disabled={busy}
                            onClick={() => replace(master)}
                          >
                            Restore master
                          </button>
                        )}
                      </div>
                    </details>
                    {[...fields.filter((f) => !sections.some((s) => s === f)), ...order].map(
                      (field) => (
                        <div className="resumeInput" key={field}>
                          <div className="entryHead">
                            <label htmlFor={"cv-" + field}>{hints[field]}</label>
                            {field === "experience" && (
                              <span className="entryActions">
                                <button
                                  className="textLink"
                                  type="button"
                                  disabled={busy}
                                  onClick={() => openEntry("Role")}
                                >
                                  + Role
                                </button>
                                <button
                                  type="button"
                                  className="textLink"
                                  disabled={busy}
                                  onClick={() => openEntry("Career break")}
                                >
                                  + Career break
                                </button>
                              </span>
                            )}
                            {field === "education" && (
                              <button
                                type="button"
                                className="textLink"
                                disabled={busy}
                                onClick={() => openEntry("Education")}
                              >
                                + Education
                              </button>
                            )}
                            {field === "projects" && (
                              <button
                                type="button"
                                className="textLink"
                                disabled={busy}
                                onClick={() => openEntry("Project")}
                              >
                                + Project
                              </button>
                            )}
                            {field === "skills" && cv.skills.trim() && !cv.skills.includes(":") && (
                              <button
                                type="button"
                                className="textLink"
                                disabled={busy}
                                onClick={() =>
                                  replace({
                                    ...cv,
                                    skills: groupSkills(cv.skills),
                                  })
                                }
                              >
                                Group skills
                              </button>
                            )}
                          </div>
                          {cv[field].length > limits[field] && (
                            <strong className="error">
                              {" "}
                              {cv[field].length - limits[field]} characters over the limit
                            </strong>
                          )}
                          {sections.some((s) => s === field) ? (
                            <textarea
                              id={"cv-" + field}
                              rows={field === "experience" ? 7 : 3}
                              disabled={busy}
                              value={cv[field]}
                              placeholder={
                                field === "experience"
                                  ? "Title | Jan 2024 to Present\nCompany, City\n- What changed, by how much and how you did it"
                                  : ""
                              }
                              onChange={(e) => change({ ...cv, [field]: e.target.value })}
                            />
                          ) : (
                            <input
                              id={"cv-" + field}
                              placeholder={
                                field === "github"
                                  ? "github.com/username"
                                  : field === "linkedin"
                                    ? "linkedin.com/in/username"
                                    : undefined
                              }
                              disabled={busy}
                              value={cv[field]}
                              onChange={(e) => change({ ...cv, [field]: e.target.value })}
                            />
                          )}
                          {(field === "experience" ||
                            field === "projects" ||
                            field === "achievements") && (
                            <BulletCoach
                              key={cv[field]}
                              cv={cv}
                              section={field}
                              apply={replace}
                              disabled={busy}
                            />
                          )}
                        </div>
                      ),
                    )}
                  </>
                )}
              </>
            )}
          </div>
          <div className="previewPane studioPreview">
            {tier && !mode && (
              <>
                <div className="toolLinks">
                  {job ? (
                    <button
                      className="btn blue"
                      title={
                        ai
                          ? "Review with Google Gemini"
                          : "Basic tailoring prioritizes existing skills and achievements"
                      }
                      disabled={!left || busy}
                      onClick={startTailoring}
                    >
                      <Wand2 size={16} />
                      {ai ? "Tailor with AI" : "Tailor to job"} · {left} left
                    </button>
                  ) : (
                    <a href="/jobs" className="textLink">
                      Choose a job to tailor
                    </a>
                  )}
                  <button className="btn plain" onClick={() => generate("preview")} disabled={busy}>
                    Preview PDF
                  </button>
                  <button className="btn dark" onClick={() => generate("pdf")} disabled={busy}>
                    <Download size={16} /> Download PDF
                  </button>
                </div>
                <Review cv={visible} job={job} />
                <div className="draftStats">
                  <span>
                    {length} words · {pages === 1 ? "One-page target" : "Two pages max"}
                  </span>
                  <small>Preview PDF to check the exact fit.</small>
                </div>
              </>
            )}
            {(status || busy) && (
              <p role="status" className="statusNote">
                {busy ? generating || "Reading your resume…" : status}
              </p>
            )}
            {!tier && <small>Sample resume · Fictional applicant</small>}
            <article className={"paper style-" + format}>
              <h2>{cv.name || "Your name"}</h2>
              {cv.title && <span>{cv.title}</span>}
              <small>
                {[cv.location, cv.email, cv.phone].filter(Boolean).join("   |   ")}
                {links && (
                  <>
                    <br />
                    {links}
                  </>
                )}
              </small>
              {order.map((k) =>
                cv[k] ? (
                  <div key={k}>
                    <h3>{labels[k]}</h3>
                    <p>{cv[k]}</p>
                  </div>
                ) : null,
              )}
            </article>
          </div>
        </div>
      </div>
      {entry && (
        <AddEntry
          kind={entry}
          close={() => openEntry(undefined)}
          add={(text) => {
            const field =
              entry === "Project" ? "projects" : entry === "Education" ? "education" : "experience";
            replace({
              ...cv,
              [field]: [cv[field].trim(), text].filter(Boolean).join("\n"),
            });
            openEntry(undefined);
          }}
        />
      )}
      {paste && <Paste source={paste} close={() => pasting(undefined)} add={parse} />}
      {reviewing && job && (
        <TailoringReview
          cv={visible}
          master={master}
          ai={ai}
          job={job}
          close={() => setReviewing(false)}
          proceed={continueTailoring}
        />
      )}
      {confirmAI && job && (
        <Modal title="Tailor with Gemini" close={() => askAI(false)}>
          <h2>Tailor with Gemini</h2>
          <p>
            Compare your experience with the {job.title} posting at {job.company}
            {targets.map((t) => " and " + t.title + " at " + t.company).join("")}. Review the
            supporting evidence, gaps and proposed edits before keeping any changes.
          </p>
          <p>
            Google Vertex AI will receive the selected job descriptions and your resume sections. We
            exclude the contact fields. Remove sensitive details from the remaining text first.
          </p>
          <p>
            Either option uses one rework if it suggests edits, even if you decline them. Basic
            tailoring runs without sharing text with Google.
          </p>
          <div className="toolLinks">
            <button
              className="btn blue"
              onClick={() => {
                askAI(false);
                generate("tailor-ai");
              }}
            >
              Continue with Gemini
            </button>
            <button
              className="btn plain"
              onClick={() => {
                askAI(false);
                generate("tailor", cv, pages, !!before);
              }}
            >
              Use basic tailoring
            </button>
          </div>
        </Modal>
      )}
      {draft && (
        <Changes
          cv={visible}
          before={before ?? visible}
          job={job}
          {...draft}
          apply={(value) => {
            if (value === visible) propose(undefined);
            else {
              if (!master) markMaster(cv);
              replace(includeSummary ? value : { ...value, summary: cv.summary });
            }
            generate("preview", value);
          }}
          close={() => propose(undefined)}
        />
      )}
      {overflow && (
        <FitReview
          result={overflow}
          limit={pages}
          cv={visible}
          close={() => reviewFit(undefined)}
          apply={(value) => {
            if (!master) markMaster(cv);
            replace(includeSummary ? value : { ...value, summary: cv.summary });
            generate("preview", value);
          }}
          allowTwo={
            level !== "experienced"
              ? undefined
              : () => {
                  sessionStorage.setItem("resumePrefs:" + id, JSON.stringify({ level, pages: 2 }));
                  limit(2);
                  reviewFit(undefined);
                  generate("preview", cv, 2);
                }
          }
        />
      )}
      {proof && (
        <PdfPreview
          proof={proof}
          close={() => preview(undefined)}
          download={() => download(proof.blob)}
        />
      )}
    </main>
  );
}
