"use client";
import { useState } from "react";
import { Check, Mail, Copy, PenLine } from "lucide-react";

const example = {
  subject: "Payments engineer, an idea for checkout retries",
  intro:
    "I’ve used Northline to collect payments from clients in three countries. The currency preview has saved me a few awkward emails about fees.",
  proof: "At my last job, I rebuilt checkout retries and cut duplicate charges by 38%.",
  ask: "Could I share how I’d approach retries on your team?",
};
export function Demo() {
  const [edit, toggle] = useState(false);
  const [original, reset] = useState(true);
  const [draft, set] = useState("");
  const [status, notify] = useState("");
  const sample =
    "Hi Maya,\n\n" + example.intro + "\n\n" + example.proof + "\n\n" + example.ask + "\n\nAarav";
  const text = original ? sample : draft;
  return (
    <section id="demo" className="demo">
      <div className="block wrap">
        <div>
          <h2>
            Show the work
            <br />
            behind your resume.
          </h2>
          <p>
            Try a short note to a founder. Explain why you use their product, share one measurable result
            and ask a specific question.
          </p>
          <p className="hint">
            <Mail size={17} /> This is an example. Nothing is sent.
          </p>
          <div className="demoActions">
            <button
              className="btn dark"
              onClick={() => {
                toggle(!edit);
                notify("");
              }}
            >
              <PenLine size={16} />
              {edit ? "Preview" : "Edit example"}
            </button>
            <button
              className="btn plain"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  notify("Copied");
                } catch {
                  notify("Select the text in the editor to copy it.");
                }
              }}
            >
              {status === "Copied" ? <Check size={16} /> : <Copy size={16} />}{" "}
              {status === "Copied" ? "Copied" : "Copy"}
            </button>
            {!original && (
              <button
                className="textLink"
                onClick={() => {
                  reset(true);
                  toggle(false);
                  notify("");
                }}
              >
                Reset
              </button>
            )}
          </div>
          {status && status !== "Copied" && <small>{status}</small>}
        </div>
        <div className="note">
          <div>
            <span>Example email</span>
            <small>To Maya · Northline</small>
          </div>
          <strong>{example.subject}</strong>
          {edit ? (
            <textarea
              aria-label="Example message"
              autoFocus
              rows={11}
              value={text}
              onChange={(e) => {
                set(e.target.value);
                reset(false);
                notify("");
              }}
            />
          ) : original ? (
            <p>
              Hi Maya,
              <br />
              <br />
              {example.intro}
              <br />
              <br />
              At my last job, I <mark>rebuilt checkout retries</mark> and{" "}
              <mark>cut duplicate charges by 38%.</mark>
              <br />
              <br />
              <mark>{example.ask}</mark>
              <br />
              <br />
              Aarav
            </p>
          ) : (
            <p>{text}</p>
          )}
        </div>
      </div>
    </section>
  );
}
