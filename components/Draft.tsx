"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Copy } from "lucide-react";
import { PlaybookWriter } from "./PlaybookWriter";
import { useAccount } from "./Account";
import { readProfile } from "../lib/match";
import {
  channels,
  compose,
  countLabel,
  checkDraft,
  checkInputs,
  isNote,
  isDM,
  gmailDraft,
  validUrl,
  followUp,
  type Channel,
  type Inputs,
  type Thread,
} from "../lib/outreach";
import type { Job } from "../lib/types";

export async function access(body: object) {
  try {
    const r = await fetch("/api/access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (r.ok) return await r.json();
  } catch {}
  return { error: "Unable to connect. Please try again." };
}

type Posting = Job & { url: string; description: string };
type SavedDraft = { subject: string; body: string };
const blankThread: Thread = { sent: [], lastFact: "", closed: false };

function ThreadReview({ storageKey, copy }: { storageKey: string; copy: (s: string) => void }) {
  const [thread, set] = useState<Thread>(
    () => JSON.parse(localStorage.getItem(storageKey) || "null") ?? blankThread,
  );
  const [fact, edit] = useState("");
  const [now, refresh] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => refresh(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  function save(value: Thread) {
    set(value);
    localStorage.setItem(storageKey, JSON.stringify(value));
    edit("");
  }
  function mark() {
    save({ sent: [...thread.sent, Date.now()], lastFact: fact, closed: false });
  }
  const next = followUp(thread, fact, now);
  const day = (time: number) =>
    new Date(time).toLocaleDateString("en-GB", { month: "short", day: "numeric" });
  return (
    <div className="threadReview">
      <strong>Follow-up</strong>
      {!thread.sent.length ? (
        <>
          <p>
            After sending it yourself, record the date here. Aim for a weekday morning in their time
            zone.
          </p>
          <button className="textLink" onClick={mark}>
            I sent this today
          </button>
        </>
      ) : (
        <>
          <p>
            Last marked sent on {day(thread.sent.at(-1)!)} · {thread.sent.length - 1} of 2
            follow-ups
          </p>
          {next ? (
            <>
              <p>
                Reply in the same thread {day(next.due)} – {day(next.until)}.{" "}
                {thread.sent.length === 2
                  ? "Only write again if something has changed."
                  : "Skip this if they’ve replied."}
              </p>
              {now >= next.due && (
                <>
                  <label>
                    What’s new? {thread.sent.length === 1 ? "(optional)" : ""}
                    <input
                      value={fact}
                      onChange={(e) => edit(e.target.value)}
                      placeholder="One new result or a project you shipped"
                    />
                  </label>
                  {next.needsFact && <p>Add a new fact for a final follow-up.</p>}
                  {next.invalid && (
                    <p>Use one short update without a question or generic introduction.</p>
                  )}
                  {next.body && (
                    <>
                      <p>{next.body}</p>
                      <div className="toolLinks">
                        <button className="btn plain" onClick={() => copy(next.body)}>
                          Copy follow-up
                        </button>
                        <button className="textLink" onClick={mark}>
                          I sent this follow-up
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
              <button className="textLink" onClick={() => save({ ...thread, closed: true })}>
                They replied or I’m done
              </button>
            </>
          ) : (
            <p>Thread closed. No more follow-ups.</p>
          )}
          {thread.sent.length === 1 && !thread.closed && (
            <button className="textLink undoSent" onClick={() => save(blankThread)}>
              Undo sent status
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function Draft({ job, back }: { job: Posting; back: () => void }) {
  const { user } = useAccount();
  const [usePlaybook, setPlaybook] = useState(true);
  const [channel, select] = useState<Channel>("Cold email");
  const [address, recipient] = useState("");
  const [target, person] = useState("");
  const [purpose, choose] = useState("Hiring manager");
  const [input, set] = useState<Inputs>(() => ({
    name: user?.name || "",
    role: job.title,
    contact: "",
    hook: "",
    proof: "",
    common: "",
    link: readProfile().link || "",
    voice: "",
    subject: job.title + " at " + job.company,
    question: "Are you interviewing for the " + job.title + " role?",
  }));
  const [saved, show] = useState<SavedDraft>();
  const [submitted, attempt] = useState(false);
  const [status, notice] = useState("");
  const top = useRef<HTMLDivElement>(null);
  const email = channel === "Cold email",
    cover = channel === "Cover letter",
    note = isNote(channel);
  const key = "draft:" + user?.id + ":" + job.id + (email ? "" : ":" + channel);
  const suggestion = job.title + " at " + job.company;
  const draft = {
    subject: email ? input.subject : cover ? suggestion : "",
    body: compose(channel, job.company, input),
  };
  const current = saved || draft;
  const issues = [
    ...(!saved ? checkInputs(channel, input) : []),
    ...checkDraft(channel, current.subject, current.body),
  ];
  const badEmail = !!address.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.trim());
  function change(k: keyof Inputs, value: string) {
    set((old) => ({ ...old, [k]: value }));
  }
  function focus() {
    requestAnimationFrame(() => top.current?.closest("dialog")?.scrollTo(0, 0));
  }
  function persist(value: SavedDraft) {
    const prefix = email ? "Subject: " + value.subject + "\n\n" : "";
    localStorage.setItem(key, prefix + value.body);
    show(value);
    notice("");
  }
  useEffect(() => {
    const raw = localStorage.getItem(key);
    const subject = email ? raw?.match(/^Subject: ([^\n]*)\n\n/) : null;
    show(
      raw
        ? {
            subject: subject?.[1] ?? (email || cover ? suggestion : ""),
            body: subject ? raw.slice(subject[0].length) : raw,
          }
        : undefined,
    );
    attempt(false);
    notice("");
  }, [key, email, cover, suggestion]);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notice("Copied");
    } catch {
      notice("Select the draft to copy it manually.");
    }
  }
  return (
    <div className="outreach" ref={top}>
      <button className="textLink" onClick={back}>
        <ArrowLeft size={16} /> Job details
      </button>
      <h2>{cover ? "Cover letter" : "Write to the team"}</h2>
      <p>
        {job.company} · {job.title}
      </p>
      <label>
        Document
        <select
          value={channel}
          onChange={(e) => {
            show(undefined);
            select(e.target.value as Channel);
          }}
        >
          {channels.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {!saved && !cover && (
        <div className="composeChoice" role="group" aria-label="Writing mode">
          <button type="button" aria-pressed={usePlaybook} onClick={() => setPlaybook(true)}>
            Playbook
          </button>
          <button type="button" aria-pressed={!usePlaybook} onClick={() => setPlaybook(false)}>
            Write manually
          </button>
        </div>
      )}
      <div hidden={!!saved || cover || !usePlaybook}>
        <PlaybookWriter
          job={job}
          channel={channel === "Cover letter" ? "Cold email" : channel}
          save={(result) => {
            persist(result);
            focus();
          }}
        />
      </div>
      {!saved ? (
        usePlaybook && !cover ? null : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              attempt(true);
              if (issues.length) return;
              persist(draft);
              focus();
            }}
          >
            {!cover && (
              <>
                <div className="draftPair">
                  <label>
                    Recipient’s first name
                    <input
                      value={input.contact}
                      onChange={(e) => change("contact", e.target.value)}
                      placeholder="First name, if known"
                    />
                  </label>
                  <label>
                    Write to
                    <select
                      value={purpose}
                      onChange={(e) => {
                        choose(e.target.value);
                        change(
                          "question",
                          e.target.value === "Employee"
                            ? "Would you feel comfortable referring me for this role?"
                            : e.target.value === "Founder"
                              ? "Can I send you a short example?"
                              : "Are you interviewing for the " + job.title + " role?",
                        );
                      }}
                    >
                      <option>Hiring manager</option>
                      <option>Founder</option>
                      <option>Employee</option>
                    </select>
                  </label>
                </div>
                <small>
                  For a small startup, try the founder. For a larger team, look for the person you’d
                  report to.
                </small>
                {email && (
                  <label>
                    Subject
                    <input
                      required
                      maxLength={100}
                      value={input.subject}
                      onChange={(e) => change("subject", e.target.value)}
                      placeholder="Payments engineer, your new retry flow"
                    />
                    <small>Keep it short. The role and company are enough.</small>
                  </label>
                )}
              </>
            )}
            <label>
              {cover ? "Why this role?" : note ? "Why connect?" : "Personal note (optional)"}
              <textarea
                required={cover || note}
                maxLength={600}
                rows={2}
                value={input.hook}
                onChange={(e) => change("hook", e.target.value)}
                placeholder={
                  cover
                    ? "Why this company and team?"
                    : "One thing you tried, read or noticed in their product or a recent post."
                }
              />
            </label>
            {!cover && (
              <small>
                <a className="textLink" target="_blank" rel="noreferrer" href={job.url}>
                  Read the job posting
                </a>{" "}
                for a concrete detail.{" "}
                {note ? "Give them a reason to connect. Save questions for later." : ""}
              </small>
            )}
            {!note && (
              <>
                <label>
                  {cover ? "A relevant achievement" : "What have you done that relates to it?"}
                  <textarea
                    rows={3}
                    required
                    maxLength={1100}
                    value={input.proof}
                    onChange={(e) => change("proof", e.target.value)}
                    placeholder="Describe what you built or changed and the result. Include a real number if you have one."
                  />
                </label>
                {!cover && (
                  <>
                    <label>
                      Proof link
                      <input
                        type="url"
                        value={input.link}
                        onChange={(e) => change("link", e.target.value)}
                        placeholder="https://…"
                      />
                      <small>
                        Use one public project or portfolio link. A measured result also works.
                      </small>
                    </label>
                    <label>
                      One question
                      <input
                        required
                        maxLength={160}
                        value={input.question}
                        onChange={(e) => change("question", e.target.value)}
                      />
                    </label>
                  </>
                )}
                <div className="draftPair">
                  <label>
                    Your name
                    <input
                      required
                      autoComplete="name"
                      value={input.name}
                      onChange={(e) => change("name", e.target.value)}
                    />
                  </label>
                  {(email || cover) && (
                    <label>
                      Role or area
                      <input
                        required
                        value={input.role}
                        onChange={(e) => change("role", e.target.value)}
                      />
                    </label>
                  )}
                </div>
              </>
            )}
            {!cover && (
              <details>
                <summary>Shared background and personal style</summary>
                <label>
                  What do you have in common?
                  <input
                    value={input.common}
                    onChange={(e) => change("common", e.target.value)}
                    placeholder="A real connection, community or past workplace"
                  />
                </label>
                <label>
                  Recipient’s public profile
                  <input
                    type="url"
                    value={target}
                    onChange={(e) => person(e.target.value)}
                    placeholder="https://…"
                  />
                </label>
                <label>
                  How do you usually start a message?
                  <textarea
                    rows={2}
                    value={input.voice}
                    onChange={(e) => change("voice", e.target.value)}
                    placeholder="Paste a short sample in your own words."
                  />
                  <small>We match your greeting and keep your wording for the rest.</small>
                </label>
              </details>
            )}
            <div className="draftCheck">
              <strong>{countLabel(channel, current.body)}</strong>
              {submitted && issues.length > 0 && (
                <ul role="alert">
                  {issues.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
              <small>Free and saved in this browser. Nothing is sent automatically.</small>
              <button className="btn dark">Create draft</button>
            </div>
          </form>
        )
      ) : (
        <>
          {email && (
            <label>
              Subject
              <input
                value={saved.subject}
                onChange={(e) => persist({ ...saved, subject: e.target.value })}
              />
            </label>
          )}
          <label>
            Editable draft
            <textarea
              rows={note ? 4 : isDM(channel) ? 7 : 11}
              value={saved.body}
              onChange={(e) => persist({ ...saved, body: e.target.value })}
            />
          </label>
          <div className="draftCheck">
            <strong>{countLabel(channel, saved.body)}</strong>
            {issues.length ? (
              <ul role="alert">
                {issues.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            ) : (
              <small>
                Confirm every detail is true and sounds like you.{" "}
                {note ? "Save the ask for later." : "Only include links the recipient can open."}
              </small>
            )}
          </div>
          {(cover || email) && (
            <label>
              Recipient email (optional)
              <input type="email" value={address} onChange={(e) => recipient(e.target.value)} />
              {badEmail && <small>Enter a valid address or leave this blank.</small>}
            </label>
          )}
          <div className="toolLinks">
            <button
              className="btn dark"
              disabled={!!issues.length}
              onClick={() => copy((email ? "Subject: " + saved.subject + "\n\n" : "") + saved.body)}
            >
              <Copy size={15} />
              Copy note
            </button>
            {(cover || email) && !issues.length && !badEmail && (
              <a
                className="btn blue"
                target="_blank"
                rel="noreferrer"
                href={gmailDraft(address, saved.subject, saved.body)}
              >
                Open Gmail
              </a>
            )}
            {(note || isDM(channel)) && validUrl(target) && (
              <a className="btn plain" href={target} target="_blank" rel="noreferrer">
                Open profile
              </a>
            )}
            <button
              className="textLink"
              onClick={() => {
                localStorage.removeItem(key);
                show(undefined);
                attempt(false);
                notice("");
                focus();
              }}
            >
              Delete draft
            </button>
          </div>
          {status && <p role="status">{status}</p>}
          {!cover && !note && <ThreadReview key={key} storageKey={key + ":thread"} copy={copy} />}
        </>
      )}
    </div>
  );
}
