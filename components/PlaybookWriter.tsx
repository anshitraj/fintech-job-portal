"use client";
import { useState } from "react";
import { FileText, Wand2 } from "lucide-react";
import { useAccount } from "./Account";
import { readDocument } from "../lib/read-document";
import { readResume, importText } from "../lib/resume";
import { readProfile } from "../lib/match";
import { checkDraft, countLabel, isNote, validUrl } from "../lib/outreach";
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
  const [selected, pick] = useState(0);
  const [contact, person] = useState("");
  const [name, setName] = useState(user?.name || "");
  const [link, proofLink] = useState(readProfile().link || "");
  const [hook, observe] = useState("");
  const [busy, working] = useState(false);
  const [error, fail] = useState("");
  const [manual, setManual] = useState(!aiOutreach);
  const [detail, topic] = useState("");
  const [proof, example] = useState("");
  const [custom, edit] = useState<Partial<Record<OutreachChannel, Pattern>>>({});
  const [savedChannel, notify] = useState<string>("");
  const [role, shorten] = useState(job.title);
  const key = "playbook:" + uid + ":" + channel;
  const template: Pattern =
    custom[channel] ?? JSON.parse(localStorage.getItem(key) ?? "null") ?? playbook(channel);
  const match =
    manual || !aiOutreach ? { detail: detail.trim(), proof: proof.trim() } : pairs[selected];
  const ready = !!(match?.proof && match?.detail);
  const lines = achievementLines(source);
  const note = isNote(channel);
  const [questions, setQuestions] = useState<Partial<Record<OutreachChannel, string>>>({});
  const question = questions[channel]?.trim();
  const [typos, setTypos] = useState<Partial<Record<OutreachChannel, number>>>({});
  const casual =
    !question &&
    (channel === "X DM" || channel === "LinkedIn message") &&
    template.body === playbook(channel).body;
  const output = ready
    ? renderPattern(channel, template, match, {
        company: job.company,
        role,
        contact,
        name,
        hook,
        ask: question || askFor(channel, casual ? typos[channel] : 0),
        link,
      })
    : undefined;
  const patternIssues = patternErrors(channel, template);
  const problems = [...patternIssues];
  if (output) {
    problems.push(...checkDraft(channel, output.subject, output.body));
    if (!note && !link.trim() && !/\d/.test(match.proof))
      problems.push(
        "This achievement has no number. Add a public proof link or choose another result.",
      );
    if (!note && link.trim() && !validUrl(link.trim())) problems.push("Enter a full public URL.");
    if (channel === "Cold email" && !name.trim()) problems.push("Add your name for the sign-off.");
    if (!role.trim()) problems.push("Enter the role you want.");
    if (manual && !job.description.replace(/\s+/g, " ").includes(match.detail))
      problems.push("Copy the job detail directly from the description.");
  }
  function changeTemplate(next: Pattern) {
    edit({ ...custom, [channel]: next });
    notify("");
  }
  function changeSource(value: string) {
    setSource(value);
    setPairs([]);
    pick(0);
    fail("");
    example("");
    setManual(!aiOutreach);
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
      pick(0);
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
          ? "Gemini pairs a detail from the posting with a result from your resume."
          : "Select a job detail and your own proof. Gemini is currently disconnected."}
      </p>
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
              fail("");
            }}
          >
            {manual ? "Use Gemini picks" : "Pick my own"}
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
          <label>
            Exact phrase from the posting
            <input
              placeholder="e.g. daily settlement reconciliation"
              value={detail}
              onChange={(e) => {
                topic(e.target.value);
                setManual(true);
              }}
            />
          </label>
          <label>
            Resume evidence
            <select
              value={proof}
              onChange={(e) => {
                example(e.target.value);
                setManual(true);
              }}
            >
              <option value="">Choose a result</option>
              {lines.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {!manual && pairs.length > 0 && (
        <fieldset className="proofChoices">
          <legend>Check the match</legend>
          {pairs.map((pair, i) => (
            <label key={i}>
              <input
                type="radio"
                checked={i === selected}
                onChange={() => pick(i)}
                name="achievement"
              />
              <span>
                <strong>“{pair.detail}”</strong>
                <small>{pair.proof}</small>
              </span>
            </label>
          ))}
          <small>Use a result only if it genuinely connects to the work in this job.</small>
          <details>
            <summary>Check the original posting</summary>
            <p className="postingExtract">{job.description}</p>
          </details>
        </fieldset>
      )}
      {ready && (
        <>
          <label>
            Personal note (optional)
            <textarea
              rows={2}
              value={hook}
              onChange={(e) => observe(e.target.value)}
              placeholder="One sentence, only if it adds something."
            />
          </label>
          {!note && (
            <div className="draftPair">
              <label>
                Your name
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                One public proof link
                <input
                  type="url"
                  value={link}
                  placeholder="https://…"
                  onChange={(e) => proofLink(e.target.value)}
                />
              </label>
            </div>
          )}
        </>
      )}
      <details>
        <summary>Use my own wording</summary>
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
              changeTemplate(playbook(channel));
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
              Closing question (optional)
              <input
                placeholder="Use my own question"
                value={questions[channel] || ""}
                onChange={(e) => setQuestions({ ...questions, [channel]: e.target.value })}
              />
              <small>Include the role or team so they know which opening you mean.</small>
            </label>
          )}
          {casual && (
            <label>
              DM spelling
              <select
                value={typos[channel] || 0}
                onChange={(e) => setTypos({ ...typos, [channel]: Number(e.target.value) })}
              >
                <option value={0}>Standard spelling</option>
                <option value={1}>One deliberate typo</option>
                <option value={2}>Two deliberate typos</option>
              </select>
              {!!typos[channel] && (
                <small role="status">
                  We added {typos[channel] === 1 ? "one typo" : "two typos"} on purpose for a
                  hand-typed feel. Only you see this note. Check the last question before sharing.
                </small>
              )}
            </label>
          )}
          <strong>{countLabel(channel, output.body)}</strong>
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
