"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  FileText,
  ListChecks,
  LogOut,
  Mail,
  Bell,
  MessageSquare,
  Search,
  UserRound,
  Check,
  Upload,
  Settings2,
} from "lucide-react";
import { Activity, Warning } from "./Activity";
import { Recommendations } from "./Recommendations";
import { Searches } from "./SearchLibrary";
import { Sparkles, BookmarkPlus } from "lucide-react";
import { useAccount } from "./Account";
import { useSaved, Detail, Mark } from "./Jobs";
import { JobChat, Alerts } from "./Extras";
import { Modal } from "./Modal";
import { resume } from "./Match";
import { keywords, overlap, readProfile, score } from "../lib/match";
import { type Job, type Report, since } from "../lib/types";

export function Dashboard() {
  const account = useAccount();
  const state = useSaved();
  const [data, setData] = useState<{ jobs: Job[]; report: Report }>();
  const [error, fail] = useState("");
  const [local, update] = useState<string[]>([]);
  const [view, switchTo] = useState("Jobs");
  const [selected, pick] = useState("");
  const [dialog, open] = useState("");
  const [draft, write] = useState(false);
  const [promptJob, setPromptJob] = useState("");
  const [profile, set] = useState("");
  const [query, search] = useState("");
  const [limit, more] = useState(20);
  const [message, notice] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("panel") === "alerts") open("alerts");
    if (new URLSearchParams(location.search).get("panel") === "tracker") switchTo("Tracker");
    update(readProfile().terms);
    let live = true;
    function load() {
      fetch("/api/jobs")
        .then((r) => r.json())
        .then((result) => {
          if (live) setData(result);
        })
        .catch(() => fail("Couldn’t refresh jobs. Reload the page to retry."));
    }
    load();
    const timer = setInterval(load, 300000);
    window.addEventListener("job-closed", load);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("job-closed", load);
    };
  }, []);
  useEffect(() => {
    if (!account.ready || !account.user) return;
    const raw = sessionStorage.getItem("pending");
    if (!raw) return;
    sessionStorage.removeItem("pending");
    const { job, action } = JSON.parse(raw);
    if (!job) {
      if (action === "pricing") {
        location.assign("/pricing#pricing");
        return;
      }
      if (action === "searches") open("searches");
      else if (!action) switchTo("Saved");
      return;
    }
    if (action === "studio" || action === "auto") {
      location.assign(
        "/studio?job=" + encodeURIComponent(job) + (action === "auto" ? "&auto=1" : ""),
      );
      return;
    }
    pick(job);
    if (action === "save" || action === "apply") {
      const current = account.saved.find((r) => r.job === job);
      if (!current || current.stage === "Saved")
        account.stage(job, action === "save" ? "Saved" : "Applied");
      switchTo(action === "save" ? "Saved" : "Tracker");
    }
    if (action === "draft") write(true);
    if (action === "prompt") setPromptJob(job);
    open("job");
  }, [account]);
  const terms = useMemo(
    () => (local.length ? local : keywords(account.headline)),
    [local, account.headline],
  );
  const stages = useMemo(
    () => new Map(account.saved.map((x) => [x.job, x.stage])),
    [account.saved],
  );
  const ranked = useMemo(() => {
    const list = [];
    for (const job of data?.jobs || []) {
      const stage = stages.get(job.id);
      if (view === "Saved" && !stage) continue;
      if (
        query &&
        ![job.title, job.location, job.company, job.region, job.mode]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim())
      )
        continue;
      const weight = terms.length ? score(job, terms) : 0;
      if (terms.length && !weight && view === "Jobs") continue;
      list.push({ job, weight, stage, match: terms.length ? overlap(job, terms).percent : 0 });
    }
    return list.sort((a, b) => b.match - a.match || b.weight - a.weight);
  }, [data, view, stages, query, terms]);
  const current = ranked.find((r) => r.job.id === selected)?.job || ranked[0]?.job;
  const job =
    dialog === "job" && selected ? data?.jobs.find((j) => j.id === selected) || current : current;
  const match = job ? overlap(job, terms) : null;
  function edit() {
    set(local.length ? local.join(", ") : account.headline);
    notice("");
    open("profile");
  }
  function details(email = false) {
    if (current) pick(current.id);
    write(email);
    open("job");
  }
  function setView(name: string) {
    document.querySelector(".scrollJobs")?.scrollTo(0, 0);
    switchTo(name);
    more(20);
    pick("");
    search("");
  }
  async function upload(pdf: File) {
    notice("Reading file on this device…");
    try {
      const words = await resume(pdf);
      if (!words.length) throw Error();
      set(words.join(", "));
      notice("Review the keywords below. Only these words will be saved.");
    } catch {
      notice("Use a text PDF or DOCX under 10 MB, or enter your own keywords.");
    }
  }
  if (!account.ready || !account.user)
    return (
      <main className="wrap block">
        Loading account… <a href="/signin">Sign in</a>
      </main>
    );
  return (
    <main className="workspace">
      <div className="dash">
        <aside className="rail">
          <div className="who">
            <span>{account.user.name.slice(0, 1).toUpperCase()}</span>
            <strong>{account.user.name}</strong>
          </div>
          {(
            [
              ["Jobs", BriefcaseBusiness],
              ["Saved", Bookmark],
              ["Tracker", ListChecks],
            ] as const
          ).map(([name, Icon]) => (
            <button
              className={view === name ? "active" : ""}
              key={name}
              onClick={() => setView(name)}
            >
              <Icon size={18} />
              {name}
            </button>
          ))}
          <button onClick={() => open("ai")}>
            <Sparkles size={18} />
            AI matches
          </button>
          <button onClick={() => open("searches")}>
            <BookmarkPlus size={18} />
            Saved searches
          </button>
          <button onClick={() => open("chat")}>
            <MessageSquare size={18} />
            Job chat
          </button>
          <button onClick={() => open("alerts")}>
            <Bell size={18} />
            Alerts
          </button>
          <a href="/jobs">
            <Search size={18} />
            Search
          </a>
          <a href={job ? "/studio?job=" + encodeURIComponent(job.id) : "/studio"}>
            <FileText size={18} />
            Resume
          </a>
          <a href="/portfolio">
            <UserRound size={18} />
            Portfolio
          </a>
          <button onClick={edit}>
            <UserRound size={18} />
            Profile
          </button>
          <button onClick={account.signOut}>
            <LogOut size={18} />
            Sign out
          </button>
        </aside>
        {view === "Tracker" ? (
          <Activity jobs={data?.jobs} />
        ) : (
          <div className="board">
            <div className="boardList">
              <div className="boardHeader">
                <div>
                  <h1>
                    {view === "Jobs"
                      ? terms.length
                        ? "Matched jobs"
                        : "Latest jobs"
                      : view === "Saved"
                        ? "Saved jobs"
                        : "Applications"}
                  </h1>
                  <p>
                    {view === "Jobs"
                      ? terms.length
                        ? "Ranked by your skills and role."
                        : "Add skills to personalize your matches."
                      : "Active postings in your account."}
                  </p>
                </div>
                <button className="btn blue" onClick={edit}>
                  <Settings2 size={16} /> Find matches
                </button>
              </div>
              <label className="dashSearch">
                <Search size={17} />
                <input
                  placeholder="Filter these jobs"
                  aria-label="Filter these jobs"
                  type="search"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    pick("");
                  }}
                />
              </label>
              {error && <p className="error">{error}</p>}
              {data && !ranked.length && (
                <section className="empty">
                  <p>No jobs in this view yet.</p>
                  <a className="btn plain" href="/jobs">
                    Browse jobs
                  </a>
                </section>
              )}
              <div className="scrollJobs">
                {ranked.slice(0, limit).map(({ job: j, stage }) => (
                  <button
                    key={j.id}
                    className={"dashJob " + (j.id === current?.id ? "chosen" : "")}
                    aria-pressed={j.id === current?.id}
                    onClick={() => {
                      pick(j.id);
                      if (window.innerWidth <= 900 || j.id === selected) {
                        write(false);
                        open("job");
                      }
                    }}
                  >
                    <Mark job={j} />
                    <span>
                      <strong>{j.title}</strong>
                      <small>{[j.company, j.location, j.mode].filter(Boolean).join(" · ")}</small>
                      <small>
                        {j.posted
                          ? "Posted " + since(j.posted, Date.now())
                          : "First seen " + since(j.first, Date.now())}{" "}
                        {stage && <b>{stage}</b>}
                      </small>
                    </span>
                    {!!terms.length && <em>{overlap(j, terms).percent}%</em>}
                  </button>
                ))}
                {ranked.length > limit && (
                  <button className="btn plain center" onClick={() => more(limit + 20)}>
                    Show more
                  </button>
                )}
              </div>
            </div>
            <aside className="focus">
              {job && match ? (
                <>
                  <div className="sectionTop">
                    <Mark job={job} />
                    {terms.length > 0 && (
                      <div
                        className="meter"
                        style={{
                          background: "conic-gradient(#10b981 " + match.percent + "%,#e9edf1 0)",
                        }}
                      >
                        <b>{match.percent}%</b>
                      </div>
                    )}
                  </div>
                  <h2>{job.title}</h2>
                  <Warning job={job} />
                  <a className="textLink" href={"/companies/" + encodeURIComponent(job.company)}>
                    Company profile ↗
                  </a>
                  <p>{[job.company, job.location, job.mode].filter(Boolean).join(" · ")}</p>
                  <h3>{terms.length ? "Why you match" : "Skills mentioned"}</h3>
                  {(terms.length ? match.hits : match.skills).slice(0, 6).map((t) => (
                    <div className="matched" key={t}>
                      <Check size={15} />
                      {t}
                    </div>
                  ))}
                  <p>
                    {terms.length
                      ? match.hits.length + " of " + terms.length + " profile keywords found."
                      : "Add a role or resume to see your score."}
                  </p>
                  <label>
                    Application stage
                    <select
                      value={stages.get(job.id) || ""}
                      onChange={(e) => account.stage(job.id, e.target.value || "remove")}
                    >
                      <option value="">Not tracked</option>
                      {["Saved", "Applied", "Interview", "Offer", "Passed"].map((stage) => (
                        <option key={stage}>{stage}</option>
                      ))}
                    </select>
                  </label>
                  <button className="btn blue" onClick={() => details()}>
                    View job <ArrowUpRight size={17} />
                  </button>
                  <a className="btn plain" href={"/studio?job=" + encodeURIComponent(job.id)}>
                    <FileText size={16} /> Rework resume
                  </a>
                  <button className="btn plain" onClick={() => details(true)}>
                    <Mail size={16} /> Write email
                  </button>
                </>
              ) : (
                <p>Select a job to see its details.</p>
              )}
            </aside>
          </div>
        )}
      </div>
      {dialog === "ai" && (
        <Modal title="AI matches" close={() => open("")}>
          <Recommendations jobs={data?.jobs || []} initial={account.headline || terms.join(", ")} />
        </Modal>
      )}
      {dialog === "searches" && (
        <Modal title="Saved searches" close={() => open("")}>
          <Searches />
        </Modal>
      )}
      {dialog === "chat" && (
        <Modal title="Job chat" close={() => open("")}>
          <JobChat
            jobs={data?.jobs || []}
            terms={terms}
            select={(id) => {
              pick(id);
              write(false);
              open("job");
            }}
          />
        </Modal>
      )}
      {dialog === "alerts" && (
        <Modal title="Email alerts" close={() => open("")}>
          <Alerts />
        </Modal>
      )}
      {dialog === "profile" && (
        <Modal title="Your matching profile" close={() => open("")}>
          <h2>Your profile</h2>
          <p>{account.user.email}</p>
          <button className="btn plain" onClick={() => file.current?.click()}>
            <Upload size={16} />
            Read PDF or DOCX
          </button>
          <input
            ref={file}
            type="file"
            accept=".pdf,.docx"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
              e.target.value = "";
            }}
          />
          {message && <p role="status">{message}</p>}
          <label>
            Job title and skills
            <textarea
              rows={4}
              value={profile}
              maxLength={400}
              onChange={(e) => set(e.target.value)}
              placeholder="Frontend engineer, React, JavaScript"
            />
          </label>
          <p>Save this text to your account for matching. The file stays on your device.</p>
          <button
            className="btn blue"
            onClick={async () => {
              if (profile.trim() && !keywords(profile).length)
                return notice(
                  "Add a recognized skill or title, such as analyst, SQL or marketing.",
                );
              if (await account.setHeadline(profile.trim())) {
                update([]);
                sessionStorage.removeItem("profile");
                setView("Jobs");
                open("");
              }
            }}
          >
            Save and find matches
          </button>
        </Modal>
      )}
      {dialog === "job" && data && selected && (
        <Detail
          key={selected}
          id={selected}
          startPrompt={promptJob === selected}
          close={() => {
            setPromptJob("");
            open("");
          }}
          state={state}
          code="USD"
          fx={data.report.fx}
          startDraft={draft}
        />
      )}
    </main>
  );
}
