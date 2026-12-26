"use client";
import { useState, useEffect } from "react";
import { ArrowLeft, Copy } from "lucide-react";
import { useAccount } from "./Account";
import { readProfile } from "../lib/match";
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

export function Draft({ job, back }: { job: Job; back: () => void }) {
  const { user } = useAccount();

  const [name, setName] = useState(user?.name || "");
  const [example, setExample] = useState("");
  const [why, setWhy] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [kind, choose] = useState("Cold email");
  const key = "draft:" + user?.id + ":" + job.id + (kind === "Cold email" ? "" : ":" + kind);
  const [contact, person] = useState("");
  const [address, recipient] = useState("");
  const profile = readProfile();
  useEffect(() => {
    setText(localStorage.getItem(key) || "");
    setStatus("");
  }, [key]);
  function prepare() {
    const draft =
      kind === "Cover letter"
        ? [
            new Date().toLocaleDateString("en-GB", { dateStyle: "long" }),
            job.company + " · " + job.title,
            "Dear hiring team,",
            "I’d like to join " + job.company + " as a " + job.title + ". " + why.trim(),
            example.trim(),
            "Thank you for considering my application. I’d be happy to discuss this work in more detail.",
            "Sincerely,\n" + name.trim(),
          ].join("\n\n")
        : [
            "Subject: " + job.title + " at " + job.company,
            "Dear " + (contact.trim() || job.company + " hiring team") + ",",
            "I’m applying for the " + job.title + " role at " + job.company + ". " + why.trim(),
            example.trim(),
            "I’d welcome a conversation about how I could bring that experience to your team.",
            "Best,\n" + name.trim() + (profile.link ? "\n" + profile.link : ""),
          ].join("\n\n");
    localStorage.setItem(key, draft);

    setText(draft);
    setStatus("");
  }
  return (
    <>
      <button className="textLink" onClick={back}>
        <ArrowLeft size={16} /> Job details
      </button>
      <h2>Application drafts</h2>
      <p>
        {job.title} · {job.company}
      </p>
      <label>
        Document
        <select value={kind} onChange={(e) => choose(e.target.value)}>
          <option>Cold email</option>
          <option>Cover letter</option>
        </select>
      </label>
      {text ? (
        <>
          <label>
            Editable draft
            <textarea
              rows={11}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                localStorage.setItem(key, e.target.value);
              }}
            />
          </label>
          <label>
            Recipient email (optional)
            <input type="email" value={address} onChange={(e) => recipient(e.target.value)} />
          </label>
          <div className="toolLinks">
            <button
              className="btn dark"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  setStatus("Copied");
                } catch {
                  setStatus("Select the text to copy it manually.");
                }
              }}
            >
              <Copy size={15} /> Copy note
            </button>
            <a
              className="btn blue"
              target="_blank"
              rel="noreferrer"
              href={
                "https://mail.google.com/mail/?view=cm&fs=1&to=" +
                encodeURIComponent(address) +
                "&su=" +
                encodeURIComponent(job.title + " at " + job.company) +
                "&body=" +
                encodeURIComponent(text.replace(/^Subject: .*\n+/, ""))
              }
            >
              Open Gmail
            </a>
            <button
              className="btn light"
              onClick={() => {
                localStorage.removeItem(key);
                setText("");
                setStatus("");
              }}
            >
              Delete draft
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            prepare();
          }}
        >
          {kind === "Cold email" && (
            <label>
              Founder or recruiter name (optional)
              <input value={contact} onChange={(e) => person(e.target.value)} />
            </label>
          )}
          <label>
            Your name
            <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Why this role?
            <textarea
              required
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder={"What draws you to " + job.company + "?"}
            />
          </label>
          <label>
            A relevant achievement
            <textarea
              required
              rows={3}
              value={example}
              onChange={(e) => setExample(e.target.value)}
              placeholder={
                "Describe a project and its impact" +
                (job.skills ? " involving " + job.skills.split(" ").slice(0, 3).join(", ") : "") +
                "."
              }
            />
          </label>
          <p>
            This template uses your words and saves the draft in this browser. Drafts are free. Nothing
            is sent automatically.
          </p>
          <button className="btn dark">Create draft</button>
        </form>
      )}
      {status && <p role="status">{status}</p>}
    </>
  );
}
