"use client";
import { useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, Undo2 } from "lucide-react";
import { Modal } from "./Modal";
import { type Posting } from "../lib/resume-match";
import { addSkillEvidence } from "../lib/resume-evidence";
import { applyMetrics } from "../lib/resume-check";
import { labels, type Resume } from "../lib/resume";
import {
  asSentence,
  reviewTasks,
  selectedEvidence,
  withResult,
  type Task,
} from "../lib/resume-assist";

type Target = Posting & { company: string };
type Step = { cv: Resume; handled: string[]; skipped: boolean };

export function TailoringReview({
  cv,
  job,
  master,
  ai,
  close,
  proceed,
}: {
  cv: Resume;
  job: Target;
  master?: Resume;
  ai: boolean;
  close: () => void;
  proceed: (next?: Resume) => void;
}) {
  const [steps, store] = useState<Step[]>([]);
  const [selection, select] = useState("");
  const [dirty, setDirty] = useState(false);
  const initial = useMemo(() => reviewTasks(cv, job, master), [cv, job, master]);
  const draft = steps.at(-1)?.cv ?? cv;
  const { tasks, match, places } = useMemo(
    () => (draft === cv ? initial : reviewTasks(draft, job, master)),
    [draft, cv, initial, job, master],
  );
  const done = new Set(steps.flatMap((s) => s.handled));
  const pending = tasks.filter((t) => !done.has(t.id));
  // Lead with a few questions that already have a relevant bullet. The rest
  // remain available without making applicants dismiss one form per gap.
  const guided = pending.filter((t) => t.kind === "result" || t.suggestion);
  const task =
    pending.find((t) => t.id === selection) ?? (steps.length < 3 ? guided[0] : undefined);
  const edits = steps.filter((s) => !s.skipped);
  function advance(value?: Resume, extra?: string) {
    if (!task) return;
    store([
      ...steps,
      {
        cv: value ?? draft,
        handled: [
          task.id,
          ...(task.kind === "skill" ? (task.related?.map((t) => t.id) ?? []) : []),
          ...(extra ? [extra] : []),
        ],
        skipped: !value,
      },
    ]);
    select("");
    setDirty(false);
  }
  return (
    <Modal title="Tailor your resume" close={close} wide>
      <div className="skillReview">
        <div className="skillScore" aria-live="polite">
          <span>{job.company} · Job match</span>
          <b>
            {initial.match.score === null ? "—" : initial.match.score + "%"}
            {initial.match.score !== match.score && " → " + match.score + "%"}
          </b>
        </div>
        <div className="assistNav">
          {pending.length ? (
            <label>
              <select
                aria-label="Choose a question"
                value={task?.id ?? ""}
                disabled={dirty}
                onChange={(e) => select(e.target.value)}
              >
                {!task && <option value="">More questions · {pending.length} optional</option>}
                {pending.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.kind === "skill"
                      ? t.gap.tier +
                        " · " +
                        [t, ...(t.related ?? [])].map((item) => item.label).join(" / ")
                      : "Result · " + (t.place?.title ?? t.label)}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
          ) : (
            <span>Review complete</span>
          )}
          {!!steps.length && (
            <button
              className="textLink"
              disabled={dirty}
              onClick={() => {
                select(steps.at(-1)!.handled[0]);
                store(steps.slice(0, -1));
              }}
            >
              <Undo2 size={14} /> Undo
            </button>
          )}
        </div>
        {task ? (
          <Question
            key={task.id + ":" + steps.length}
            task={task}
            cv={draft}
            job={job}
            places={places}
            advance={advance}
            dirty={dirty}
            setDirty={setDirty}
          />
        ) : (
          <div className="assistOptional">
            <h2>
              {pending.some((t) => t.kind === "skill")
                ? "Used any of these skills?"
                : "Ready to tailor"}
            </h2>
            {pending.some((t) => t.kind === "skill") ? (
              <>
                <p>Choose a skill to add an example, or tailor with what’s already here.</p>
                <div>
                  {pending.map(
                    (t) =>
                      t.kind === "skill" && (
                        <button key={t.id} type="button" onClick={() => select(t.id)}>
                          + {t.label}
                        </button>
                      ),
                  )}
                </div>
              </>
            ) : (
              <p>You can tailor now. Only your confirmed answers will be included.</p>
            )}
          </div>
        )}
        <div className="skillNext">
          <p role="status">
            {dirty
              ? "Confirm or discard this answer before continuing."
              : edits.length
                ? edits.length +
                  (edits.length === 1 ? " confirmed edit" : " confirmed edits") +
                  " will be saved to this draft."
                : "Only confirmed answers go into your resume."}
            {!dirty && task && " You can continue without answering the rest."}
          </p>
          <div className="toolLinks">
            <button
              className={task ? "btn plain" : "btn blue"}
              disabled={dirty}
              onClick={() => proceed(edits.length ? draft : undefined)}
            >
              {ai ? "Choose tailoring method" : "Tailor now"} <ArrowRight size={15} />
            </button>
            <button className="textLink" onClick={close}>
              {edits.length ? "Discard edits" : "Back to editor"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Question({
  task,
  cv,
  job,
  places,
  advance,
  dirty,
  setDirty,
}: {
  task: Task;
  cv: Resume;
  job: Target;
  places: ReturnType<typeof reviewTasks>["places"];
  advance: (cv?: Resume, extra?: string) => void;
  dirty: boolean;
  setDirty: (value: boolean) => void;
}) {
  const skill = task.kind === "skill" ? task : undefined;
  const result = task.kind === "result" ? task : undefined;
  const suggestion = skill?.suggestion;
  const [manual, open] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [where, choose] = useState(
    suggestion?.place.id ?? (places.length === 1 ? places[0].id : ""),
  );
  const [index, replace] = useState(suggestion?.index);
  const [heading, name] = useState("");
  const [text, write] = useState("");
  const [error, report] = useState("");
  const place = places.find((p) => p.id === where);
  const proposed = !!suggestion && !manual;
  const group = proposed && skill?.related ? [skill, ...skill.related] : undefined;
  const criterion = selected[0] ?? task.label;
  const question = group
    ? "Which did you use in this work?"
    : result
      ? result.count
        ? "How many " + result.count + "?"
        : result.metric.question
      : proposed
        ? suggestion.question
        : "Where did you use " + criterion + "?";
  const original = result?.metric.text ?? suggestion?.original;
  function answer() {
    if (group && skill) return selectedEvidence(skill, selected);
    if (proposed) return suggestion.text;
    if (result && !manual) return withResult(result, text);
    return asSentence(text);
  }
  let preview = "",
    hint = "";
  try {
    preview = answer();
  } catch (err) {
    hint = (err as Error).message;
  }
  function reset() {
    setSelected([]);
    setDirty(false);
    open(false);
    report("");
    write("");
    name("");
    choose(suggestion?.place.id ?? (places.length === 1 ? places[0].id : ""));
    replace(suggestion?.index);
  }
  function apply() {
    try {
      if (!preview) throw Error(hint || "Add an answer first or skip this question.");
      if (result) {
        const next = applyMetrics(cv, { [result.metric.key]: preview });
        advance(next, "result-" + result.metric.section + "-" + preview);
      } else {
        advance(
          addSkillEvidence(cv, job, {
            criterion,
            place: where,
            heading,
            replaceIndex: index,
            text: preview,
          }),
        );
      }
    } catch (err) {
      report((err as Error).message);
    }
  }
  return (
    <div className="assistQuestion">
      <h2>{question}</h2>
      {(proposed || result) && (
        <div className="assistSource">
          <small>
            {suggestion?.source === "master" ? "From your master resume · " : ""}
            {result?.place?.title ??
              suggestion?.place.title ??
              (result && labels[result.metric.section])}
          </small>
          {!!original && <p>{original}</p>}
        </div>
      )}
      {group && (
        <div className="assistChoices" role="group" aria-label="Confirm only skills you used">
          {group.map((item) => (
            <label key={item.id}>
              <input
                type="checkbox"
                checked={selected.includes(item.label)}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...selected, item.label]
                    : selected.filter((label) => label !== item.label);
                  setSelected(next);
                  setDirty(next.length > 0);
                  report("");
                }}
              />
              {item.label}
            </label>
          ))}
        </div>
      )}
      {skill && !proposed && (
        <>
          <label>
            Role or project
            <select
              value={where}
              onChange={(e) => {
                choose(e.target.value);
                replace(undefined);
                name("");
                report("");
              }}
            >
              <option value="">Choose an entry</option>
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
              <input
                value={heading}
                maxLength={180}
                onChange={(e) => {
                  name(e.target.value);
                  setDirty(!!(text.trim() || e.target.value.trim()));
                }}
              />
            </label>
          )}
          {!!place?.bullets.length && (
            <label>
              Resume placement
              <select
                value={index ?? ""}
                onChange={(e) => {
                  const n = e.target.value === "" ? undefined : Number(e.target.value);
                  replace(n);
                  write(place.bullets.find((b) => b.index === n)?.text ?? "");
                  setDirty(n !== undefined);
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
        </>
      )}
      {!proposed && (
        <label>
          {skill
            ? "How did you use " + criterion + "?"
            : manual
              ? "Edit the bullet"
              : result?.count
                ? "Count"
                : "Number and unit"}
          <input
            value={text}
            maxLength={500}
            placeholder={
              skill
                ? "Name the skill and describe what you did"
                : manual
                  ? "Use your own wording"
                  : result?.count
                    ? "Enter the number you can verify"
                    : "Include the amount and time period"
            }
            onChange={(e) => {
              write(e.target.value);
              report("");
              setDirty(!!(heading.trim() || e.target.value.trim()));
            }}
          />
        </label>
      )}
      {!!preview && (
        <div className="assistProposal">
          <small>{proposed ? "If accurate, use this bullet" : "Bullet preview"}</small>
          <p>
            {proposed && original ? <ChangedWords before={original} after={preview} /> : preview}
          </p>
          {result &&
            !manual &&
            preview.includes("%") &&
            !text.includes("%") &&
            !original?.includes("%") && (
              <small>
                Rounded change from your figures. Confirm both measurements used the same
                conditions.
              </small>
            )}
        </div>
      )}
      {skill && (
        <details>
          <summary>View job requirement</summary>
          {[...new Set((group ?? [skill]).map((item) => item.gap.source))].map((source) => (
            <p key={source}>{source}</p>
          ))}
        </details>
      )}
      {!!(error || hint) && <p role="alert">{error || hint}</p>}
      <div className="toolLinks">
        <button className="btn blue" disabled={!!group && !preview} onClick={apply}>
          <Check size={16} />
          {group ? "Confirm selected" : proposed ? "Yes, use this" : "Confirm and continue"}
        </button>
        {!manual && (proposed || result) && (
          <button
            className="textLink"
            onClick={() => {
              open(true);
              write(
                group && preview
                  ? preview
                  : (suggestion?.original ?? suggestion?.text ?? result?.metric.text ?? ""),
              );
              report("");
              setDirty(true);
            }}
          >
            {skill ? "Edit or use another role" : "Edit full bullet"}
          </button>
        )}
        {dirty || manual ? (
          <button className="textLink" onClick={reset}>
            Discard answer
          </button>
        ) : (
          <button className="textLink" onClick={() => advance()}>
            {proposed ? "No, skip" : "Skip"}
          </button>
        )}
      </div>
    </div>
  );
}

function ChangedWords({ before, after }: { before: string; after: string }) {
  const a = before.split(" "),
    b = after.split(" ");
  let start = 0,
    end = 0;
  while (start < a.length && a[start] === b[start]) start++;
  while (
    end < Math.min(a.length, b.length) - start &&
    a[a.length - end - 1] === b[b.length - end - 1]
  )
    end++;
  return (
    <>
      {b.slice(0, start).join(" ")} <mark>{b.slice(start, b.length - end).join(" ")}</mark>{" "}
      {b.slice(b.length - end).join(" ")}
    </>
  );
}
