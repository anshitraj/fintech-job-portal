"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Download } from "lucide-react";
import { Modal } from "./Modal";
import { audit } from "../lib/resume-playbook";
import { type Resume, type Section, labels, sections } from "../lib/resume";
import type { Evidence } from "../lib/ai-tailor";
import { type Cut, removeLines } from "../lib/rework";
import type { SourceText } from "../lib/read-document";
import { readiness } from "../lib/resume-check";

export function Review({ cv, skills }: { cv: Resume; skills: string }) {
  const { issues, shown, bullets, questions } = audit(cv, skills);
  const { checks, score, found, missing, terms, coverage, notes } = readiness(cv, skills);
  return (
    <details className="review">
      <summary>
        <span>ATS readiness · {score}/100</span>
        <small>
          {issues.length
            ? issues.length + (issues.length === 1 ? " tip" : " tips")
            : "Checks passed"}
          {coverage !== null ? " · " + coverage + "% job keyword overlap" : ""}
        </small>
        <ChevronDown size={16} />
      </summary>
      <p>
        {checks.filter(([, ok]) => ok).length} of {checks.length} engineering resume checks passed.
        Each counts equally. Employers use their own criteria.
      </p>
      <ul className="readinessList">
        {checks.map(([label, ok]) => (
          <li key={label} className={ok ? "complete" : ""}>
            {ok ? "✓ " : "○ "}
            {label}
          </li>
        ))}
      </ul>
      {!!notes.length && (
        <p>
          {notes.filter((n) => n.measured).length} of {notes.length} bullets include a measure. Open
          “Review bullets” beside a section to add verified results.
        </p>
      )}
      {!!bullets && (
        <p>
          {shown} of {bullets} bullets mention a number or a recognizable outcome. Aim for at least
          60%.
        </p>
      )}
      {issues.length > 0 ? (
        <ul>
          {issues.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      ) : (
        <p>Contact details, sections and bullets look complete. Review your dates and claims.</p>
      )}
      {questions.length > 0 && (
        <>
          <h4>Details worth adding</h4>
          <ul>
            {questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </>
      )}
      <p>Check spelling, dates and every claim yourself. These checks are estimates.</p>
      {terms.length > 0 && (
        <>
          <h4>
            Job keyword overlap · {found.length}/{terms.length}
          </h4>
          <div className="termList">
            {found.map((t) => (
              <span className="matchTerm" key={t}>
                <Check size={13} />
                {t}
              </span>
            ))}
            {missing.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <p>
            Checks show matches. Only include missing skills you can demonstrate. Employers use
            their own criteria.
          </p>
        </>
      )}
    </details>
  );
}

export function Paste({
  source,
  close,
  add,
}: {
  source: SourceText;
  close: () => void;
  add: (text: string) => void;
}) {
  const [text, set] = useState(source.text);
  return (
    <Modal title={source.extra ? "Review extracted text" : "Paste resume"} close={close} wide>
      <h2>{source.extra ? "Review extracted text" : "Paste your resume"}</h2>
      {source.extra ? (
        <>
          <p>
            We found another column or notes in this file. Only the text in the editor below will be
            imported. Copy over any details you want to keep first.
          </p>
          <details open className="extraSource">
            <summary>Separate text</summary>
            <p>{source.extra}</p>
          </details>
        </>
      ) : (
        <p>
          Keep section headings and bullets on separate lines. The imported text will replace the
          editor contents. You can undo this.
        </p>
      )}
      <label>
        Resume text
        <textarea
          autoFocus
          rows={12}
          maxLength={80000}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button
        className="btn blue"
        disabled={!text.trim() || text.length > 80000}
        onClick={() => add(text)}
      >
        Import text
      </button>
    </Modal>
  );
}

export function Changes({
  cv,
  draft,
  evidence,
  skipped,
  apply,
  close,
}: {
  cv: Resume;
  draft: Resume;
  evidence?: Evidence[];
  skipped?: number;
  apply: (next: Resume) => void;
  close: () => void;
}) {
  const { questions } = audit(draft);
  const changed = (["title", ...sections] as const).filter((k) => cv[k].trim() !== draft[k]);
  const [selected, toggle] = useState<(Section | "title")[]>([...changed]);
  return (
    <Modal title="Review changes" close={close} wide>
      <h2>Review changes</h2>
      {evidence && (
        <>
          <h3>What your resume shows</h3>
          <p>
            Compare the employer’s words with the closest examples Gemini found in your resume.
            Check that each example covers the requirement.
          </p>
          <ul className="evidenceList">
            {evidence.map((item) => (
              <li key={item.requirement}>
                {item.posting && <small>{item.posting}</small>}
                <strong>“{item.requirement}”</strong>
                {item.source && item.section ? (
                  <>
                    <small>{labels[item.section]} · Original</small>
                    <p>{item.source}</p>
                  </>
                ) : (
                  <small className="gapNote">No clear example · Add one only if you have it.</small>
                )}
              </li>
            ))}
          </ul>
          {!!skipped && (
            <p>
              We left out {skipped} {skipped === 1 ? "suggestion" : "suggestions"} that didn’t pass
              our checks.
            </p>
          )}
          {changed.length > 0 && <h3>Proposed edits</h3>}
        </>
      )}
      <p>
        {changed.length
          ? "Choose the changes to keep. Confirm the wording still describes what you did."
          : "Your resume is unchanged. No rework used."}
      </p>
      {questions.length > 0 && (
        <details className="targetList">
          <summary>Details worth adding</summary>
          <ul>
            {questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </details>
      )}
      {changed.map((k) => (
        <div className="editBlock" key={k}>
          <label className="checkRow">
            <input
              type="checkbox"
              checked={selected.includes(k)}
              onChange={(e) =>
                toggle(e.target.checked ? [...selected, k] : selected.filter((t) => t !== k))
              }
            />
            {k === "title" ? "Professional title" : labels[k]}
          </label>
          {!!cv[k].trim() && (
            <details open={!!evidence}>
              <summary>Original</summary>
              <p>{cv[k]}</p>
            </details>
          )}
          <p>{draft[k]}</p>
        </div>
      ))}
      <div className="toolLinks">
        {changed.length > 0 && (
          <button
            className="btn blue"
            disabled={!selected.length}
            onClick={() =>
              apply({ ...cv, ...Object.fromEntries(selected.map((k) => [k, draft[k]])) })
            }
          >
            Keep selected changes
          </button>
        )}
        <button className="btn plain" onClick={close}>
          {changed.length ? "Keep original" : "Done"}
        </button>
      </div>
    </Modal>
  );
}

export type Overflow = { pages: number; cuts: Cut[] };
export function FitReview({
  result,
  limit,
  cv,
  apply,
  close,
  allowTwo,
}: {
  result: Overflow;
  limit: number;
  cv: Resume;
  apply: (next: Resume) => void;
  close: () => void;
  allowTwo?: () => void;
}) {
  const { pages, cuts } = result;
  const [remove, select] = useState(cuts);
  return (
    <Modal title="Review length" close={close} wide>
      <h2>Review length</h2>
      <p>
        This resume takes {pages} pages even with tighter spacing. Your limit is{" "}
        {limit === 1 ? "one page" : "two pages"}. All your text is still in the editor.
      </p>
      {cuts.length > 0 ? (
        <>
          <strong>Suggested cuts</strong>
          <p>
            Keep a bullet by unchecking it. The remaining text will be measured again before export.
          </p>
          <div className="cutList">
            {cuts.map((item, i) => (
              <label key={i} className="checkRow">
                <input
                  type="checkbox"
                  checked={remove.includes(item)}
                  onChange={(e) =>
                    select(e.target.checked ? [...remove, item] : remove.filter((v) => v !== item))
                  }
                />
                <span>
                  <small>{item.role}</small>
                  {item.line}
                </span>
              </label>
            ))}
          </div>
        </>
      ) : (
        <p>
          Shorten the summary or older entries. Keep job titles, dates and the strongest results for
          this role.
        </p>
      )}
      <div className="toolLinks">
        {cuts.length > 0 && (
          <button
            className="btn blue"
            disabled={!remove.length}
            onClick={() => apply(removeLines(cv, remove))}
          >
            Remove {remove.length} &amp; preview
          </button>
        )}
        {limit === 1 && allowTwo && (
          <button className="btn plain" onClick={allowTwo}>
            Allow two pages
          </button>
        )}
        <button className="textLink" onClick={close}>
          Edit manually
        </button>
      </div>
    </Modal>
  );
}

export type Proof = { blob: Blob; pages: number; fill: number; size: string };
export function PdfPreview({
  proof,
  close,
  download,
}: {
  proof: Proof;
  close: () => void;
  download: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [n, turn] = useState(1);
  const [status, notice] = useState("Loading preview…");
  useEffect(() => {
    let cancel = false;
    let stop: (() => void) | undefined;
    async function paint() {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = "/api/pdf-worker";
      const data = await proof.blob.arrayBuffer();
      if (cancel) return;
      const task = pdf.getDocument({ data });
      stop = () => {
        void task.destroy();
      };
      const doc = await task.promise;
      const page = await doc.getPage(n);
      if (cancel) return;
      const temp = document.createElement("canvas");
      const viewport = page.getViewport({ scale: 2.5 });
      temp.width = viewport.width;
      temp.height = viewport.height;
      await page.render({ canvas: temp, viewport }).promise;
      const el = canvas.current;
      if (cancel || !el) return;
      el.width = temp.width;
      el.height = temp.height;
      el.getContext("2d")!.drawImage(temp, 0, 0);
      notice("");
    }
    notice("Loading preview…");
    paint().catch(() => {
      if (!cancel) notice("Preview unavailable. Download the file to review it.");
    });
    return () => {
      cancel = true;
      stop?.();
    };
  }, [n, proof]);
  return (
    <Modal title="PDF preview" close={close} wide>
      <div className="proof">
        <h2>PDF preview</h2>
        <div className="toolLinks">
          <strong>
            Page {n} of {proof.pages}
          </strong>
          <small>A4 · {proof.size} pt</small>
          {proof.pages > 1 && (
            <button className="textLink" onClick={() => turn(n === 1 ? 2 : 1)}>
              {n === 1 ? "Next page" : "Previous page"}
            </button>
          )}
          <button className="btn blue" onClick={download}>
            <Download size={16} /> Download PDF
          </button>
        </div>
        {proof.pages === 1 && proof.fill > 0 && proof.fill < 78 && (
          <p>
            There’s room for more detail. Consider adding a project, an internship or a result you
            can verify.
          </p>
        )}
        {status && <p role="status">{status}</p>}
        <canvas ref={canvas} hidden={!!status} aria-label={"Rendered resume page " + n} />
      </div>
    </Modal>
  );
}
