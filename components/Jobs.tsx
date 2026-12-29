"use client";
import { AgentPrompt } from "./AgentPrompt";
import { useEffect, useMemo, useState } from "react";
import { discovery } from "../lib/discovery.mjs";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  FilePenLine,
  MapPin,
  Share2,
  FileText,
  Wand2,
} from "lucide-react";
import { convert, date, since, type PayRates, type Job } from "../lib/types";
import { Modal } from "./Modal";
import { useAccount } from "./Account";
import { Trust, Reasons } from "./Trust";
import { Warning } from "./Activity";
import { Draft } from "./Draft";

export function useSaved() {
  const { saved: records, stage, gate } = useAccount();
  const saved = useMemo(() => records.map((r) => r.job), [records]);
  function toggle(id: string) {
    if (!gate("save this job", id, "save")) return;
    const current = records.find((r) => r.job === id);
    stage(id, current ? "remove" : "Saved");
  }
  return { saved, toggle, gate };
}
type Saved = ReturnType<typeof useSaved>;
export function Mark({ job }: { job: Pick<Job, "domain"> }) {
  return (
    <span className="mark">
      <img alt="" loading="lazy" src={"/marks/" + job.domain + ".png"} />
    </span>
  );
}
export function Currency({
  code,
  onChange,
  fx,
}: {
  code: string;
  onChange: (c: string) => void;
  fx: PayRates;
}) {
  return (
    <select
      className="currency"
      value={code}
      aria-label="Salary currency"
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="Original">Original pay</option>
      {[...new Set(["USD", "INR", "GBP", "EUR", "SGD", "AED", ...Object.keys(fx.rates).sort()])]
        .filter((key) => fx.rates[key])
        .map((c) => (
          <option key={c}>{c}</option>
        ))}
    </select>
  );
}
export function Save({ id, state }: { id: string; state: Saved }) {
  const yes = state.saved.includes(id);
  return (
    <button
      className={"save" + (yes ? " selected" : "")}
      title={yes ? "Remove from saved" : "Save job"}
      aria-label={yes ? "Remove from saved" : "Save job"}
      aria-pressed={yes}
      onClick={() => state.toggle(id)}
    >
      <Bookmark size={19} fill={yes ? "currentColor" : "none"} />
    </button>
  );
}
type ListProps = {
  jobs: Job[];
  state: Saved;
  code: string;
  fx: PayRates;
  open: (id: string) => void;
  now: number;
};
export function Rows({ jobs, state, code, fx, open, now }: ListProps) {
  return (
    <div className="rows">
      {jobs.map((job) => {
        const pay = convert(job, fx, code);
        return (
          <article className="jobRow" key={job.id}>
            <button className="jobMain" onClick={() => open(job.id)}>
              <Mark job={job} />
              <span className="jobName">
                <strong>{job.title}</strong>
                <span>
                  {job.company}
                  {job.type ? "  ·  " + job.type : ""}
                  {discovery(job.id).length > 0 && (
                    <span className="sharedOn"> · {discovery(job.id).join(" + ")}</span>
                  )}
                </span>
              </span>
              <span className="place">
                <span>{job.location || job.region || "Location unspecified"}</span>
                {job.mode && <small>{job.mode}</small>}
              </span>
              <span className="pay">
                {pay ? (
                  <>
                    {pay.label} <small>per year</small>
                  </>
                ) : (
                  <small>{job.sector}</small>
                )}
              </span>
              <span
                className="age"
                title={job.posted ? "Posted " + date(job.posted) : "Publication date unavailable"}
              >
                {job.posted
                  ? "Posted " + since(job.posted, now)
                  : "First seen " + since(job.first, now)}
              </span>
            </button>
            <Save state={state} id={job.id} />
          </article>
        );
      })}
    </div>
  );
}
function overview(description: string) {
  const lines = description
    .split("\n")
    .map((t) => t.trim())
    .filter((t) => t.length > 65);
  const text =
    lines.find((t) =>
      /you will|you’ll|you'll|we are seeking|we are looking|we’re looking|in this role|as a |we're hiring/i.test(
        t,
      ),
    ) ||
    lines[0] ||
    description;
  const clean = text.replace(/^role overview\s*/i, "").replace(/([.?!])([A-Z][a-z])/g, "$1 $2");
  if (clean.length <= 340) return clean;
  const cut = clean.lastIndexOf(". ", 340);
  return cut > 95 ? clean.slice(0, cut + 1) : clean.slice(0, 336).replace(/\s+\S*$/, "") + "…";
}

export function Detail({
  startDraft = false,
  startPrompt = false,
  id,
  close,
  state,
  code,
  fx,
}: {
  startDraft?: boolean;
  startPrompt?: boolean;
  id: string;
  close: () => void;
  state: Saved;
  code: string;
  fx: PayRates;
}) {
  const [job, set] = useState<
    Job & { url: string; description: string; hiringScore?: number; batch?: string; round?: string }
  >();
  const [error, fail] = useState("");
  const [sharing, share] = useState("");
  const [draft, prepare] = useState(startDraft);
  const account = useAccount();
  const status = account.saved.find((r) => r.job === id)?.stage;
  const applied = !!status && status !== "Saved";
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/jobs/" + encodeURIComponent(id), { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          fail(data.error);
          window.dispatchEvent(new CustomEvent("job-closed", { detail: id }));
        } else set(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail("Couldn’t load this role. Please try again.");
      });
    return () => controller.abort();
  }, [id]);
  const original = job && convert(job, fx, "Original");
  const pay = job && convert(job, fx, code);
  return (
    <Modal title={job?.title || "Job details"} close={close} wide drawer>
      {!job ? (
        <p role="status">{error || "Loading job…"}</p>
      ) : draft ? (
        <Draft job={job} back={() => prepare(false)} />
      ) : (
        <>
          <div className="companyLabel">
            <Mark job={job} />
            <a className="textLink" href={"/companies/" + encodeURIComponent(job.company)}>
              {job.company}
              {job.hiringScore != null && " · Hiring score " + job.hiringScore.toFixed(1) + "/10"} ↗
            </a>{" "}
            · {[job.sector, job.batch && "YC " + job.batch, job.round].filter(Boolean).join(" · ")}
          </div>
          <h2>{job.title}</h2>
          <Warning job={job} />
          {discovery(job.id).length > 0 && (
            <p className="sharedOn">
              Shared on {discovery(job.id).join(" and ")} · Listed on the employer’s hiring board
            </p>
          )}
          <p className="meta">
            <MapPin size={16} />
            {[job.location || job.region, job.mode, job.type].filter(Boolean).join(" · ") ||
              "See employer for details"}
          </p>
          {original && (
            <p className="salary">
              {original.label} per year{" "}
              {pay && pay.label !== original.label && <span>({pay.label})</span>}
            </p>
          )}
          {original && (
            <small>
              Published range across applicable pay bands. Check the employer’s location and
              eligibility terms.
            </small>
          )}
          <div className="detailActions">
            <button
              className="btn blue"
              onClick={() => {
                if (account.gate("draft an email", id, "draft")) prepare(true);
              }}
            >
              <FilePenLine size={16} /> Draft cold email
            </button>
            {applied ? (
              <select
                className="stagePicker"
                aria-label="Change application stage"
                value={status}
                onChange={(e) => account.stage(id, e.target.value)}
              >
                {["Saved", "Applied", "Interview", "Offer", "Passed"].map((stage) => (
                  <option key={stage}>{stage}</option>
                ))}
              </select>
            ) : (
              <button
                className="btn plain"
                onClick={() => {
                  if (account.gate("track applications", id, "apply")) account.stage(id, "Applied");
                }}
              >
                <Check size={16} />
                Mark as applied
              </button>
            )}
            <a href={job.url} className="btn plain" target="_blank" rel="noopener noreferrer">
              Open job posting <ArrowUpRight size={16} />
            </a>
            <Save state={state} id={job.id} />
            <button
              className="save"
              aria-label="Copy job link"
              title="Copy job link"
              onClick={async () => {
                const url = window.location.origin + "/jobs?job=" + encodeURIComponent(id);
                try {
                  await navigator.clipboard.writeText(url);
                  share("Copied");
                } catch {
                  share(url);
                }
              }}
            >
              {sharing === "Copied" ? <Check size={18} /> : <Share2 size={18} />}
            </button>
          </div>
          {sharing && <small role="status">{sharing === "Copied" ? "Link copied" : sharing}</small>}
          <Trust job={job} />
          <h3>Overview</h3>
          <p className="overview">
            {job.description
              ? overview(job.description)
              : job.title + " at " + job.company + ". See the employer page for requirements."}
          </p>
          <Reasons job={job} />
          <div className="toolLinks">
            <AgentPrompt start={startPrompt} job={job} label="Personal agent prompt" />
          </div>
          <div className="toolLinks">
            <button
              className="btn plain"
              onClick={() => {
                if (account.gate("tailor your resume", id, "studio"))
                  location.assign("/studio?job=" + encodeURIComponent(id));
              }}
            >
              <FileText size={16} />
              Rework resume
            </button>
            <button
              className="btn plain"
              onClick={() => {
                if (account.gate("use auto-apply", id, "auto"))
                  location.assign("/studio?job=" + encodeURIComponent(id) + "&auto=1");
              }}
            >
              <Wand2 size={16} />
              Auto-apply
            </button>
            <small>Paid tools</small>
          </div>
          <h3>Full job description</h3>
          <div className="description">
            {job.description ||
              "Read the full job description and requirements on the employer’s website."}
          </div>
          <a className="btn dark" href={job.url} target="_blank" rel="noopener noreferrer">
            View original posting <ArrowUpRight size={16} />
          </a>
        </>
      )}
    </Modal>
  );
}
export function Latest({ jobs, fx, now }: { jobs: Job[]; fx: PayRates; now: number }) {
  const state = useSaved();
  const [id, open] = useState("");
  const [code, set] = useState("USD");
  const router = useRouter();
  const [rows, update] = useState(jobs);
  useEffect(() => {
    update(jobs);
    const timer = setInterval(
      () => {
        if (document.visibilityState === "visible") router.refresh();
      },
      jobs.length ? 300000 : 12000,
    );
    return () => clearInterval(timer);
  }, [jobs, router]);
  useEffect(() => {
    const remove = (event: Event) =>
      update((old) => old.filter((job) => job.id !== (event as CustomEvent).detail));
    window.addEventListener("job-closed", remove);
    return () => window.removeEventListener("job-closed", remove);
  }, []);
  return (
    <section id="openings" className="wrap block latest">
      <div className="sectionTop">
        <h2>Latest openings</h2>
        <Currency fx={fx} code={code} onChange={set} />
      </div>
      {rows.length ? (
        <Rows jobs={rows} state={state} code={code} fx={fx} now={now} open={open} />
      ) : (
        <p>
          Checking employer feeds. <a href="/">Refresh listings</a>
        </p>
      )}
      <a className="btn plain center" href="/jobs">
        See all jobs <ArrowUpRight size={18} />
      </a>
      {id && <Detail key={id} id={id} close={() => open("")} state={state} code={code} fx={fx} />}
    </section>
  );
}
