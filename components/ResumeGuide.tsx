"use client";
import { useState } from "react";
import { Modal } from "./Modal";
import { month, prompts } from "../lib/resume-playbook";
import { bullet } from "../lib/resume";
import type { Job } from "../lib/types";
import { Plus, X } from "lucide-react";

export type Entry = "Role" | "Project" | "Career break" | "Education";
export function AddEntry({
  kind,
  add,
  close,
}: {
  kind: Entry;
  add: (text: string) => void;
  close: () => void;
}) {
  const role = kind === "Role",
    project = kind === "Project";
  const [prompt, next] = useState(0);
  const [error, fail] = useState("");
  if (kind === "Education") return <Education add={add} close={close} />;
  return (
    <Modal wide title={"Add " + kind} close={close}>
      <h2>Add {kind.toLowerCase()}</h2>
      <form
        className="entryForm"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const v = (key: string) => String(data.get(key) || "").trim();
          const from = v("from"),
            to = v("to");
          if (to && !from) return fail("Enter the start month as well.");
          if (from && to && from > to) return fail("Check the start and end dates.");
          const span = from ? month(from) + " to " + month(to) : "";
          if (!role && !project) {
            add("Career break | " + span + (v("reason") ? "\n" + v("reason") : ""));
            return;
          }
          const header = project ? [v("title"), v("stack"), v("url"), span] : [v("title"), span];
          const context = [v("context"), role && v("team"), role && v("stack")]
            .filter(Boolean)
            .join(" · ");
          const points = v("proof")
            .split("\n")
            .map((s) => s.trim().replace(bullet, ""))
            .filter(Boolean);
          if (!points.length || !v("title")) return fail("Enter the title and at least one result.");
          add(
            [
              header.filter(Boolean).join(" | "),
              role && v("company"),
              context,
              ...points.map((p) => "• " + p),
            ]
              .filter(Boolean)
              .join("\n"),
          );
        }}
      >
        {(role || project) && (
          <>
            <label>
              {kind} title
              <input required name="title" maxLength={95} />
            </label>
            {role ? (
              <label>
                Company and city or remote
                <input name="company" required maxLength={110} />
              </label>
            ) : (
              <label>
                Project link
                <input name="url" required type="url" placeholder="https://github.com/…" />
              </label>
            )}
            <label>
              {project ? "What does it do?" : "What does the company or product do?"}
              <input name="context" maxLength={170} />
            </label>
            <div className="draftPair">
              {role && (
                <label>
                  Team size (optional)
                  <input name="team" placeholder="Team of four" maxLength={40} />
                </label>
              )}
              <label>
                Tools or stack
                <input name="stack" maxLength={140} />
              </label>
            </div>
          </>
        )}
        <div className="draftPair">
          <label>
            Start month
            <input name="from" type="month" required={!project} />
          </label>
          <label>
            End month or blank if current
            <input name="to" type="month" />
          </label>
        </div>
        {role || project ? (
          <>
            <label>
              {project ? "Result and key technical decision" : "What changed because of your work?"}
              <textarea
                name="proof"
                rows={4}
                maxLength={2500}
                required
                placeholder="One bullet per line. Start with the result, then say how you achieved it and which tools you used."
              />
            </label>
            <div className="metricHint">
              <strong>{prompts[prompt]}</strong>
              <p>
                Use a real baseline if you have one. A concrete result is enough if you don’t have a
                number.
              </p>
              <button
                type="button"
                className="textLink"
                onClick={() => next((prompt + 1) % prompts.length)}
              >
                Another prompt
              </button>
            </div>
          </>
        ) : (
          <label>
            One-line reason (optional)
            <input name="reason" maxLength={140} />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="btn blue">Add to resume</button>
      </form>
    </Modal>
  );
}

function Education({ add, close }: { add: (text: string) => void; close: () => void }) {
  const [error, fail] = useState("");
  return (
    <Modal title="Add education" close={close} wide>
      <h2>Add education</h2>
      <form
        className="entryForm"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const get = (key: string) => String(data.get(key) || "").trim();
          const start = get("start"),
            end = get("end");
          if (!get("degree") || !get("school")) return fail("Include a degree and school.");
          if (end && start > end) return fail("Check your years of study.");
          add(
            [
              get("degree"),
              get("school"),
              get("gpa") && "GPA " + get("gpa"),
              start + " to " + (end || "Present"),
            ]
              .filter(Boolean)
              .join(" | "),
          );
        }}
      >
        <label>
          Degree and subject
          <input name="degree" required maxLength={90} />
        </label>
        <label>
          School or university
          <input name="school" required maxLength={110} />
        </label>
        <div className="draftPair">
          <label>
            Start year
            <input name="start" type="number" min="1900" max="2100" required />
          </label>
          <label>
            End year or blank if current
            <input name="end" type="number" min="1900" max="2100" />
          </label>
        </div>
        <label>
          GPA (optional)
          <input name="gpa" maxLength={20} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="btn blue">Add to resume</button>
      </form>
    </Modal>
  );
}
type Choice = Pick<Job, "id" | "title" | "company" | "skills">;
export function PostingPicker({
  primary,
  targets,
  select,
  disabled,
}: {
  primary?: Choice;
  targets: Choice[];
  select: (values: Choice[]) => void;
  disabled: boolean;
}) {
  const [list, set] = useState<Choice[]>([]);
  const [filter, search] = useState("");
  const [error, fail] = useState("");
  async function load() {
    if (list.length) return;
    try {
      fail("");
      const response = await fetch("/api/jobs");
      if (!response.ok) throw Error();
      set((await response.json()).jobs);
    } catch {
      fail("Couldn’t load the postings. Close this panel and try again.");
    }
  }
  return (
    <details
      className="targetList"
      onToggle={(e) => {
        if (e.currentTarget.open) load();
      }}
    >
      <summary>
        {primary ? "Compare up to three postings" : "Choose a target job"}
        {targets.length ? " · " + (targets.length + 1) + " selected" : ""}
      </summary>
      {primary && (
        <p>
          We’ll use these priorities for one version. Only select roles with similar responsibilities.
        </p>
      )}
      {targets.map((t) => (
        <button
          type="button"
          disabled={disabled}
          className="textLink"
          key={t.id}
          onClick={() => select(targets.filter((i) => i.id !== t.id))}
        >
          {t.company} · {t.title}
          <X size={14} />
        </button>
      ))}
      {targets.length < 2 && (
        <>
          <label>
            Search roles
            <input
              disabled={disabled}
              type="search"
              value={filter}
              onChange={(e) => search(e.target.value)}
              placeholder="Title or company"
            />
          </label>
          {filter.trim() &&
            list
              .filter(
                (t) =>
                  t.id !== primary?.id &&
                  !targets.some((c) => c.id === t.id) &&
                  (t.title + " " + t.company).toLowerCase().includes(filter.toLowerCase()),
              )
              .slice(0, 5)
              .map((t) => (
                <button
                  key={t.id}
                  disabled={disabled}
                  className="textLink"
                  onClick={() => {
                    if (!primary) {
                      location.assign("/studio?job=" + encodeURIComponent(t.id));
                      return;
                    }
                    select([...targets, t]);
                    search("");
                  }}
                >
                  <Plus size={14} />
                  {t.title} · {t.company}
                </button>
              ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
