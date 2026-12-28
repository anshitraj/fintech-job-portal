"use client";
import { useState } from "react";
import { FileText, Wand2 } from "lucide-react";
import { useAccount } from "./Account";
import { readDocument } from "../lib/read-document";
import { readResume, importText } from "../lib/resume";
import {
  checkDraft,
  countLabel,
  isNote,
  validUrl,
  recipients,
  goals,
  type Recipient,
  type Goal,
} from "../lib/outreach";
import {
  achievementLines,
  achievements,
  playbook,
  patternErrors,
  renderPattern,
  tags,
  askFor,
  type Pattern,
  type Pair,
  type OutreachChannel,
} from "../lib/playbook";
import type { Job } from "../lib/types";

export function PlaybookWriter({
  job,
  channel,
  save,
}: {
  job: Job & { description: string };
  channel: OutreachChannel;
  save: (result: Pattern) => void;
}) {
  const { user, aiOutreach } = useAccount();
  const uid = user?.id;
  const [source, setSource] = useState(() => {
    const cv = readResume(JSON.parse(sessionStorage.getItem("cv:" + uid) || "null"));
    return cv ? achievements(cv) : "";
  });
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [choices, pick] = useState<Partial<Record<OutreachChannel, string[]>>>({});
  const [recipient, audience] = useState<Recipient>("Hiring manager");
  const [goal, intent] = useState<Goal>("Consideration");
  const [background, introduce] = useState("");
  const [location, locate] = useState(job.location?.split(/[,;]/)[0].trim() || "");
  const [contact, person] = useState("");
  const [name, setName] = useState(user?.name || "");
  const [link, proofLink] = useState("");
  const [notes, setNotes] = useState<Partial<Record<OutreachChannel, string>>>({});
  const hook = notes[channel] || "";
  const [busy, working] = useState(false);
  const [error, fail] = useState("");
  const [manual, setManual] = useState(!aiOutreach);
  const [detail, topic] = useState("");

  const [custom, edit] = useState<Partial<Record<OutreachChannel, Pattern>>>({});
  const [savedChannel, notify] = useState<string>("");
  const [role, shorten] = useState(job.title);
  const key = "playbook:" + uid + ":" + channel;
  const override = custom[channel] ?? JSON.parse(localStorage.getItem(key) ?? "null");
  const template: Pattern = override ?? playbook(channel, recipient, goal);
  const lines = achievementLines(source);
  const note = isNote(channel);
  const [closings, close] = useState<Partial<Record<OutreachChannel, string>>>({});
  const limit =
    note || channel === "X DM" || !template.body.includes("[Proofs]")
      ? 1
      : channel === "Cold email"
        ? 3
        : 2;
  const candidates = manual ? lines.map((proof) => ({ proof, detail: detail.trim() })) : pairs;
  const selected = (choices[channel] ?? (manual ? [] : pairs.slice(0, limit).map((p) => p.proof)))
    .slice(0, limit)
    .map((proof) => candidates.find((c) => c.proof === proof))
    .filter((m): m is Pair => !!m);
  const match = selected[0];
  const ready = !!match || (note && !!hook.trim() && !template.body.includes("[Proof"));
  const output = ready
    ? renderPattern(channel, template, match || { proof: "", detail: "" }, {
        company: job.company,
        role,
        contact,
        name,
        hook,
        location,
        background,
        additional: selected.slice(1).map((p) => p.proof),
        ask: closings[channel]?.trim() || askFor(channel, recipient, goal),
        link,
      })
    : undefined;
  const patternIssues = patternErrors(channel, template);
  const problems = [...patternIssues];
  if (output) {
    problems.push(...checkDraft(channel, output.subject, output.body));
    if ((template.body + template.subject).includes("[Detail]") && !match?.detail)
      problems.push("Choose a job detail or remove [Detail] from your wording.");
    if (!contact.trim() && (template.body + template.subject).includes("[First name]"))
      problems.push("Enter the recipient’s first name or use [Greeting].");
    if (!note && link.trim() && !validUrl(link.trim())) problems.push("Enter a full public URL.");
    if (channel === "Cold email" && !name.trim()) problems.push("Add your name for the sign-off.");
    if (!role.trim()) problems.push("Enter the role you want.");
    if (
      manual &&
      template.body.concat(template.subject).includes("[Detail]") &&
      detail.trim() &&
      !job.description.replace(/\s+/g, " ").includes(detail.trim())
    )
      problems.push("Copy the job detail directly from the description.");
  }
  function changeTemplate(next: Pattern) {
    edit({ ...custom, [channel]: next });
    notify("");
  }
  function changeSource(value: string) {
    setSource(value);
    setPairs([]);
    pick({});
    fail("");

    setManual(!aiOutreach || manual);
  }
  async function load(file: File) {
    working(true);
    try {
      const result = await readDocument(file);
      const parsed = importText(result.text);
      const text = achievements(parsed);
      if (!text) throw Error();
      changeSource(text);
      if (result.extra)
        fail("We left out a separate text column. Check the selected lines before matching.");
    } catch {
      fail("We couldn’t read the work history. Paste your achievements below.");
    } finally {
      working(false);
    }
  }
  async function find() {
    if (busy || !lines.length) return;
    working(true);
    fail("");
    try {
      const response = await fetch("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job: job.id, achievements: lines.join("\n") }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 422) setManual(true);
        fail(data.error || "Couldn’t match this role.");
        return;
      }
      setPairs(data.matches);
      pick({});
      setManual(false);
    } catch {
      fail("Couldn’t reach Gemini. Select your own example or try again.");
    } finally {
      working(false);
    }
  }
  return (
    <div className="playbook">
      <p className="writerHint">
        Your wording stays fixed.{" "}
        {aiOutreach
          ? "Gemini picks up to three examples from your resume that fit the job. You choose which ones to use."
          : "Choose examples from your resume. Gemini is currently disconnected."}
      </p>
      {!note && (
        <div className="draftPair">
          <label>
            Write to
            <select value={recipient} onChange={(e) => audience(e.target.value as Recipient)}>
              {recipients.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label>
            Goal
            <select value={goal} onChange={(e) => intent(e.target.value as Goal)}>
              {goals.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="draftPair">
        <label>
          First name of recipient
          <input value={contact} onChange={(e) => person(e.target.value)} placeholder="If known" />
        </label>
        <label>
          Role
          <input value={role} onChange={(e) => shorten(e.target.value)} />
        </label>
      </div>
      {!note && channel !== "X DM" && (
        <label>
          Job location (optional)
          <input value={location} onChange={(e) => locate(e.target.value)} />
        </label>
      )}
      <div className="writerTools">
        <strong>Your achievements</strong>
        <label className="btn plain">
          <FileText size={16} />
          Import PDF or DOCX
          <input
            className="filePick"
            type="file"
            disabled={busy}
            accept=".pdf,.docx"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) load(file);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <textarea
        aria-label="Resume achievements"
        rows={4}
        maxLength={14000}
        disabled={busy}
        value={source}
        onChange={(e) => changeSource(e.target.value)}
        placeholder="Paste one result per line. Include the actual numbers, tools or project outcomes."
      />
      <small>
        {lines.length} usable {lines.length === 1 ? "line" : "lines"}. Remove private details. Files
        stay on your device.
        {aiOutreach
          ? " Matching shares only the listed achievements and job details with Google Vertex AI."
          : ""}
      </small>
      {aiOutreach && (
        <div className="toolLinks">
          <button
            type="button"
            className="btn blue"
            disabled={busy || !lines.length || lines.length > 80 || source.length > 14000}
            onClick={find}
          >
            <Wand2 size={16} />
            {busy ? "Working…" : pairs.length ? "Match again" : "Match with Gemini"}
          </button>
          <button
            type="button"
            disabled={busy}
            className="textLink"
            onClick={() => {
              setManual(!manual);
              pick({});
              fail("");
            }}
          >
            {manual ? (pairs.length ? "Use Gemini picks" : "Back to Gemini") : "Pick my own"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {(manual || !aiOutreach) && (
        <>
          <details>
            <summary>Read job description</summary>
            <p className="postingExtract">{job.description}</p>
          </details>
          {template.body.concat(template.subject).includes("[Detail]") && (
            <label>
              Exact phrase from the posting
              <input value={detail} onChange={(e) => topic(e.target.value)} />
            </label>
          )}
        </>
      )}
      {candidates.length > 0 && (
        <fieldset className="proofChoices">
          <legend>{manual ? "Resume evidence" : "Check the matches"}</legend>
          <small>
            Choose{" "}
            {limit === 1 ? "one example" : "up to " + limit + " examples in the order you want"}.{" "}
            {manual ? "" : "The job excerpt helps you check the fit. Only [Detail] inserts it."}
          </small>
          {candidates.map(({ proof, detail }) => {
            const order = selected.findIndex((s) => s.proof === proof);
            const checked = order >= 0;
            return (
              <label key={proof}>
                <input
                  type={limit === 1 ? "radio" : "checkbox"}
                  checked={checked}
                  disabled={busy || (limit !== 1 && !checked && selected.length >= limit)}
                  onChange={() => {
                    const old = selected.map((s) => s.proof);
                    pick({
                      ...choices,
                      [channel]:
                        limit === 1
                          ? [proof]
                          : checked
                            ? old.filter((s) => s !== proof)
                            : [...old, proof],
                    });
                  }}
                />
                <span>
                  {checked && limit > 1 && <strong>{order + 1}. </strong>}
                  {proof}
                  {!manual && <small>Job description · {detail}</small>}
                </span>
              </label>
            );
          })}
          {!manual && (
            <details>
              <summary>Check the original posting</summary>
              <p className="postingExtract">{job.description}</p>
            </details>
          )}
        </fieldset>
      )}
      {!note && (
        <label>
          Your background (optional)
          <textarea
            rows={2}
            placeholder="One sentence in your own words about your current work."
            value={background}
            onChange={(e) => introduce(e.target.value)}
          />
        </label>
      )}
      <label>
        {note
          ? "Reason to connect (optional, replaces the resume example)"
          : "Personal note (optional)"}
        <textarea
          rows={2}
          value={hook}
          onChange={(e) => setNotes({ ...notes, [channel]: e.target.value })}
          placeholder="A real connection or something you worked on."
        />
      </label>
      {ready && !note && (
        <div className="draftPair">
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Proof link (optional)
            <input
              type="url"
              value={link}
              placeholder="https://…"
              onChange={(e) => proofLink(e.target.value)}
            />
          </label>
        </div>
      )}
      <details>
        <summary>Use my own wording</summary>
        <small>
          [Proof] uses the first example. [Proofs] uses your selection. [Ask] follows your goal.
          [Detail] quotes the first matched job excerpt.
        </small>
        <small>
          Only the bracketed fields change. Use these fields for names and company details so old
          facts don’t carry over.
        </small>
        <div className="patternTags">
          {tags.map((t) => (
            <code key={t}>[{t}]</code>
          ))}
        </div>
        {channel === "Cold email" && (
          <label>
            Subject template
            <input
              value={template.subject}
              onChange={(e) => changeTemplate({ ...template, subject: e.target.value })}
            />
          </label>
        )}
        <label>
          Message template
          <textarea
            rows={9}
            value={template.body}
            onChange={(e) => changeTemplate({ ...template, body: e.target.value })}
          />
        </label>
        <div className="toolLinks">
          <button
            type="button"
            className="btn plain"
            disabled={patternIssues.length > 0}
            onClick={() => {
              localStorage.setItem(key, JSON.stringify(template));
              notify(channel);
            }}
          >
            Save wording
          </button>
          <button
            type="button"
            className="textLink"
            onClick={() => {
              localStorage.removeItem(key);
              const restored = { ...custom };
              delete restored[channel];
              edit(restored);
              notify("");
              close({ ...closings, [channel]: "" });
            }}
          >
            Restore playbook
          </button>
        </div>
        {!output && patternIssues.map((issue) => <small key={issue}>{issue}</small>)}
        {savedChannel === channel && (
          <small role="status">Saved for this channel in this browser.</small>
        )}
      </details>
      {output && (
        <div className="draftCheck">
          {!note && template.body.includes("[Ask]") && (
            <label>
              Closing line (optional)
              <input
                placeholder={askFor(channel, recipient, goal)}
                value={closings[channel] || ""}
                onChange={(e) => close({ ...closings, [channel]: e.target.value })}
              />
              <small>Leave blank to use the suggested closing for your goal.</small>
            </label>
          )}
          <strong>{countLabel(channel, output.body, recipient, goal)}</strong>
          <small>Use the range as a guide. A relevant example is enough.</small>
          <div className="sampleDraft">
            {output.subject && <strong>{output.subject}</strong>}
            {output.body}
          </div>
          {problems.length > 0 && (
            <ul role="alert">
              {problems.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <small>
            Review the wording and facts before using the draft. Nothing is sent automatically.
          </small>
          <button
            type="button"
            className="btn dark"
            disabled={busy || !!problems.length}
            onClick={() => save(output)}
          >
            Use this draft
          </button>
        </div>
      )}
    </div>
  );
}
