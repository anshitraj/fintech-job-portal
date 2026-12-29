"use client";
import { useMemo, useState } from "react";
import { Undo2 } from "lucide-react";
import { Modal } from "./Modal";
import { jobMatch, type Posting } from "../lib/resume-match";
import { addSkillEvidence, evidencePlaces } from "../lib/resume-evidence";
import { metricPrompts } from "../lib/resume-check";
import { labels, type Resume } from "../lib/resume";

export function SkillReview({
  cv,
  job,
  close,
  proceed,
}: {
  cv: Resume;
  job: Posting & { company: string };
  close: () => void;
  proceed: (next: Resume) => void;
}) {
  const [steps, setSteps] = useState<{ resume: Resume; where: string; text: string }[]>([]);
  const draft = steps.at(-1)?.resume ?? cv;
  const original = useMemo(() => jobMatch(cv, job), [cv, job]);
  const current = useMemo(() => jobMatch(draft, job), [draft, job]);
  const places = useMemo(() => evidencePlaces(draft), [draft]);
  const hasMetrics = useMemo(() => metricPrompts(draft).length > 0, [draft]);
  const gaps = current.items.filter((i) => !i.match);
  const [skill, pick] = useState("");
  const [where, choose] = useState("");
  const [heading, name] = useState("");
  const [index, select] = useState<number>();
  const [text, write] = useState("");
  const [error, report] = useState("");
  const active = gaps.find((i) => i.options.join(" or ") === skill) ?? gaps[0];
  const criterion = active?.options.join(" or ");
  const place = places.find((p) => p.id === where);
  const dirty = !!(text.trim() || heading.trim());
  function reset() {
    choose("");
    name("");
    select(undefined);
    write("");
    report("");
    pick("");
  }
  function add() {
    try {
      const resume = addSkillEvidence(draft, job, {
        criterion,
        place: where,
        heading,
        replaceIndex: index,
        text,
      });
      setSteps([...steps, { resume, where: place?.title ?? heading, text }]);
      reset();
    } catch (err) {
      report((err as Error).message);
    }
  }
  return (
    <Modal title="Review missing skills" close={close} wide>
      <div className="skillReview">
        <div className="skillScore" aria-live="polite">
          Job match · {job.company}{" "}
          <b>
            {original.score}%{steps.length > 0 && " → " + current.score + "%"}
          </b>
        </div>
        <h2>Have you used any of these skills?</h2>
        <p>
          Choose one you’ve used but left off your resume. You can skip anything that doesn't apply.
        </p>
        {!!steps.length && (
          <div className="skillEdits">
            {steps.toReversed().map((s, i) => (
              <div key={i}>
                <b>{s.where}</b>
                <p>• {s.text}</p>
              </div>
            ))}
            <button
              className="textLink"
              onClick={() => {
                setSteps(steps.slice(0, -1));
                reset();
              }}
              disabled={dirty}
            >
              <Undo2 size={14} /> Undo last edit
            </button>
          </div>
        )}
        {active ? (
          <>
            <label>
              Missing skill · {gaps.length} remaining
              <select
                value={criterion}
                onChange={(e) => {
                  pick(e.target.value);
                  report("");
                }}
              >
                {gaps.map((i) => {
                  const title = i.options.join(" or ");
                  return (
                    <option key={title} value={title}>
                      {title} · {i.tier}
                    </option>
                  );
                })}
              </select>
            </label>
            <details>
              <summary>View the requirement</summary>
              <p>{active.source}</p>
            </details>
            <label>
              Where did you use {criterion}?
              <select
                value={where}
                onChange={(e) => {
                  choose(e.target.value);
                  select(undefined);
                  name("");
                  report("");
                }}
              >
                <option value="">Choose a role or project</option>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {labels[p.area]} · {p.title}
                  </option>
                ))}
                <option value="new-role">Add another role</option>
                <option value="new-project">Add another project</option>
              </select>
            </label>
            {where.startsWith("new-") && (
              <label>
                {where === "new-role" ? "Role, company and dates" : "Project name"}
                <input value={heading} maxLength={180} onChange={(e) => name(e.target.value)} />
              </label>
            )}
            {!!place?.bullets.length && (
              <label>
                Where should the example go?
                <select
                  value={index ?? ""}
                  onChange={(e) => {
                    const n = e.target.value === "" ? undefined : Number(e.target.value);
                    select(n);
                    write(place.bullets.find((b) => b.index === n)?.text ?? "");
                    report("");
                  }}
                >
                  <option value="">Add a new bullet</option>
                  {place.bullets.map((b) => (
                    <option key={b.index} value={b.index}>
                      Edit · {b.text}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              How did you use {criterion}?
              <textarea
                value={text}
                rows={3}
                placeholder="Write the exact bullet. Name the skill, what you built or changed, and the result."
                onChange={(e) => {
                  write(e.target.value);
                  report("");
                }}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="toolLinks">
              <button className="btn plain" onClick={add}>
                {index === undefined ? "Add example" : "Update bullet"}
              </button>
              {dirty && (
                <button className="textLink" onClick={reset}>
                  Discard answer
                </button>
              )}
            </div>
          </>
        ) : (
          <p>
            All identified skills now have supporting text. Check the examples above before
            continuing.
          </p>
        )}
        <div className="skillNext">
          {steps.length > 0 && <b>Updated job match · {current.score}%</b>}
          <p>
            {dirty
              ? "Add your example or discard the answer to continue."
              : hasMetrics
                ? "Next, review missing results before saving your draft."
                : "Continue to save your draft before tailoring."}
          </p>
          <div className="toolLinks">
            <button className="btn blue" disabled={dirty} onClick={() => proceed(draft)}>
              {hasMetrics
                ? steps.length
                  ? "Review results"
                  : "Skip to results"
                : steps.length
                  ? "Save and continue"
                  : "Continue without changes"}
            </button>
            <button className="btn plain" onClick={close}>
              {steps.length ? "Cancel edits" : "Back to editor"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
