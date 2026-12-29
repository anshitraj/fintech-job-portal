"use client";
import { useState, useRef, useEffect } from "react";
import { Copy, Check, FileText, Terminal } from "lucide-react";
import { Modal } from "./Modal";
import { useAccount } from "./Account";
import {
  agents,
  agentPrompt,
  promptExamples,
  type Agent,
  type PromptJob,
} from "../lib/agent-prompt";
import { readProfile, keywords } from "../lib/match";
import { readDocument } from "../lib/read-document";
import { readResume, importText } from "../lib/resume";
import { achievements } from "../lib/playbook";

export function AgentPrompt({
  job,
  role = "",
  label = "Copy agent prompt",
  start = false,
}: {
  start?: boolean;
  job?: PromptJob & { id: string };
  role?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(start);
  const { gate } = useAccount();
  return (
    <>
      <button
        type="button"
        className={job ? "btn plain" : "promptLink"}
        onClick={() => {
          if (!job || gate("prepare a personal prompt", job.id, "prompt")) setOpen(true);
        }}
      >
        <Terminal size={16} />
        {label}
      </button>
      {open && <Editor job={job} role={role} close={() => setOpen(false)} />}
    </>
  );
}
function Editor({
  job,
  role,
  close,
}: {
  job?: PromptJob & { id: string };
  role: string;
  close: () => void;
}) {
  const { user, headline } = useAccount();
  const [agent, setAgent] = useState<Agent>("Muse");
  const [busy, setBusy] = useState(false);
  const [message, status] = useState("");
  const [copied, mark] = useState(false);
  const preview = useRef<HTMLTextAreaElement>(null);
  const [usage, record] = useState<{ limit: number; remaining: number; prepared: boolean }>();
  useEffect(() => {
    if (!job) return;
    const controller = new AbortController();
    fetch("/api/prompts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job: job.id, action: "status" }),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) status(data.error);
        else record(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) status("Could not load your prompt allowance. Try again.");
      });
    return () => controller.abort();
  }, [job]);
  async function prepare() {
    if (!job || busy) return;
    setBusy(true);
    clear();
    try {
      const r = await fetch("/api/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job: job.id, action: "prepare" }),
      });
      const data = await r.json();
      if (data.limit) record(data);
      if (!r.ok) status(data.error);
    } catch {
      status("Could not prepare your prompt. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const [fields, set] = useState(() => {
    const profile = readProfile();
    const cv = user && readResume(JSON.parse(sessionStorage.getItem("cv:" + user.id) || "null"));
    return {
      role:
        job?.title ||
        (!/linkedin|https?:/i.test(role) && role.trim()) ||
        cv?.title ||
        headline ||
        profile.headline ||
        "",
      location: "",
      mode: "Any",
      skills: cv?.skills || profile.terms.join(", "),
      proof: cv ? promptExamples(achievements(cv), job) : "",
    };
  });
  const prompt = agentPrompt(agent, window.location.origin, fields, job);
  function clear() {
    status("");
    mark(false);
  }
  function update(key: keyof typeof fields, value: string) {
    clear();
    set({ ...fields, [key]: value });
  }
  async function load(file: File) {
    clear();
    setBusy(true);
    try {
      const { text } = await readDocument(file);
      const cv = importText(text);
      const proof = promptExamples(achievements(cv), job);
      set((old) => ({
        ...old,
        role: old.role || cv.title,
        skills: cv.skills || keywords(text).join(", "),
        proof,
      }));
      status(
        proof
          ? "Check the imported examples before copying."
          : "No achievement lines found. Add an example below.",
      );
    } catch {
      status("Couldn’t read this file. Enter your details below.");
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    clear();
    try {
      await navigator.clipboard.writeText(prompt);
      mark(true);
      status("Copied. Paste the prompt into " + (agent === "Other" ? "your agent" : agent) + ".");
    } catch {
      preview.current?.focus();
      preview.current?.select();
      status("Select the preview and copy it manually.");
    }
  }
  return (
    <Modal title="Personal agent prompt" close={close} wide>
      <div className="promptEditor">
        <h2>{job ? "Prepare an application" : "Find jobs with your agent"}</h2>
        <p>
          {job
            ? job.title + " · " + job.company
            : "Choose your assistant and add the facts you want it to use."}
        </p>
        <div className="promptGrid">
          <fieldset disabled={busy}>
            <label>
              AI assistant
              <select
                value={agent}
                onChange={(e) => {
                  clear();
                  setAgent(e.target.value as Agent);
                }}
              >
                {agents.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            {!job && (
              <label>
                Target role
                <input
                  value={fields.role}
                  placeholder="Payments analyst"
                  maxLength={200}
                  onChange={(e) => update("role", e.target.value)}
                />
              </label>
            )}
            <div className="promptPair">
              <label>
                Location
                <input
                  value={fields.location}
                  placeholder="Bengaluru"
                  maxLength={130}
                  onChange={(e) => update("location", e.target.value)}
                />
              </label>
              <label>
                Work mode
                <select value={fields.mode} onChange={(e) => update("mode", e.target.value)}>
                  {["Any", "Remote", "Hybrid", "On-site"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Skills
              <input
                value={fields.skills}
                placeholder="SQL, settlements, risk"
                maxLength={1200}
                onChange={(e) => update("skills", e.target.value)}
              />
            </label>
            <label>
              Relevant work
              <textarea
                rows={4}
                maxLength={3000}
                value={fields.proof}
                placeholder="A result or project from your resume"
                onChange={(e) => update("proof", e.target.value)}
              />
            </label>
            <label className="importPrompt">
              <FileText size={15} />
              {busy ? "Reading…" : "Import PDF or DOCX"}
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) load(file);
                  e.target.value = "";
                }}
              />
            </label>
          </fieldset>
          <div className="promptPreview">
            {usage && (
              <small>
                {usage.remaining} of {usage.limit} new job prompts left · Rolling 30 days
              </small>
            )}
            {job && !usage?.prepared ? (
              <div className="promptExplain">
                <strong>Prepare this job with {agent === "Other" ? "your agent" : agent}</strong>
                <p>
                  Your prompt asks the agent to verify the listing, compare your work to the
                  requirements and draft answers for your review.
                </p>
                <small>
                  Preparing a new role uses one prompt. Revisions and switching agents are free for
                  30 days.
                </small>
                {usage?.remaining === 0 ? (
                  <a className="btn blue" href="/pricing">
                    See plans
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !usage}
                    className="btn blue"
                    onClick={prepare}
                  >
                    Prepare prompt
                  </button>
                )}
                <a className="textLink" href={job.url} target="_blank" rel="noopener noreferrer">
                  Apply directly for free ↗
                </a>
              </div>
            ) : (
              <>
                <strong>Prompt preview</strong>
                <textarea aria-label="Prompt preview" ref={preview} readOnly value={prompt} />
                <small>
                  Review the text for private details. Your agent only receives what you paste.
                  Nothing is submitted here.
                </small>
                <button type="button" className="btn blue" disabled={busy} onClick={copy}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
                  {copied ? "Copied" : "Copy for " + (agent === "Other" ? "my agent" : agent)}
                </button>
              </>
            )}
            {message && <small role="status">{message}</small>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
