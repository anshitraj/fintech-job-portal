"use client";
import { useState } from "react";
import { checkLines, type Work } from "../lib/resume-check";
import { limits, type Resume } from "../lib/resume";

export function BulletCoach({
  cv,
  section,
  apply,
  disabled,
}: {
  cv: Resume;
  section: Work;
  apply: (v: Resume) => void;
  disabled: boolean;
}) {
  const items = checkLines(cv).filter((n) => n.section === section && n.notes.length);
  const [index, select] = useState<number>();
  const [value, edit] = useState("");
  const current = items.find((n) => n.index === index);
  if (!items.length) return null;
  return (
    <details className="lineCoach">
      <summary>
        Review {items.length} {items.length === 1 ? "bullet" : "bullets"}
      </summary>
      <p>
        Use numbers you can verify. If a number is unavailable, describe what changed or who used
        your work.
      </p>
      {items.map((item) => (
        <div key={item.index}>
          <strong>{item.text}</strong>
          {item.notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
          {current === item ? (
            <>
              <textarea
                aria-label="Revised bullet"
                rows={3}
                value={value}
                onChange={(e) => edit(e.target.value)}
                disabled={disabled}
              />
              <div className="entryActions">
                <button
                  type="button"
                  className="btn plain"
                  disabled={
                    disabled ||
                    !value.trim() ||
                    cv[section].length + value.length - item.text.length > limits[section]
                  }
                  onClick={() => {
                    const lines = cv[section].split("\n");
                    lines[item.index] = value
                      .trim()
                      .split(/\n+/)
                      .map((s) => "• " + s.trim().replace(/^[•*-]\s+/, ""))
                      .join("\n");
                    apply({ ...cv, [section]: lines.join("\n") });
                    select(undefined);
                  }}
                >
                  Use revision
                </button>
                <button className="textLink" type="button" onClick={() => select(undefined)}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <button
              disabled={disabled}
              type="button"
              className="textLink"
              onClick={() => {
                select(item.index);
                edit(item.text);
              }}
            >
              Edit bullet
            </button>
          )}
        </div>
      ))}
    </details>
  );
}
