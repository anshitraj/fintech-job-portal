"use client";
import { useRef, useState } from "react";
import { ArrowRight, FileText, Upload, LockKeyhole, ChevronRight } from "lucide-react";
import { AgentPrompt } from "./AgentPrompt";
import { Modal } from "./Modal";
import { readDocument } from "../lib/read-document";
import { keywords } from "../lib/match";
import { count } from "../lib/types";

export async function resume(file: File) {
  const { text, extra } = await readDocument(file);
  return keywords(text + "\n" + extra);
}
export function Match({ total }: { total: number }) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [link, setLink] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  function go(terms: string[], profile = "", headline = "") {
    sessionStorage.setItem("profile", JSON.stringify({ terms, link: profile, headline }));
    window.location.assign("/jobs?match=1");
  }
  function search() {
    const value = input.trim();
    const linkedin = value.match(
      /^(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/([\w%.-]+)\/?(?:[?#].*)?$/i,
    );
    if (linkedin) {
      setLink("https://www.linkedin.com/in/" + linkedin[1]);
    } else if (/linkedin\.|https?:|www\./i.test(value)) {
      return setError("Use your public LinkedIn profile link, such as linkedin.com/in/your-name.");
    } else if (value) {
      return window.location.assign("/jobs?q=" + encodeURIComponent(value));
    } else setLink("");
    setError("");
    setRole("");
    setShow(true);
  }
  async function upload(pdf: File) {
    setBusy(true);
    setError("");
    try {
      const terms = await resume(pdf);
      if (!terms.length) throw Error("No matching keywords found.");
      go(terms);
    } catch {
      setError(
        pdf.size > 10 * 1024 * 1024
          ? "Choose a file under 10 MB."
          : "Try a text PDF, a Word document (.docx) or a job title.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="match" id="match">
      <form
        className="entry"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <span className="linkedin" aria-hidden="true">
          in
        </span>
        <input
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError("");
          }}
          aria-label="LinkedIn profile URL or job title"
          placeholder="LinkedIn URL or job title"
          maxLength={260}
        />
        <button className="btn dark" type="submit" disabled={busy}>
          Find matches <ArrowRight size={17} />
        </button>
      </form>
      <div className="or">or</div>
      <button
        className="entry upload"
        disabled={busy}
        onClick={() => file.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) upload(f);
        }}
      >
        <FileText size={23} color="#e64a35" />
        <span>{busy ? "Reading file…" : "Upload your resume"}</span>
        <span className="btn light">
          PDF or DOCX <Upload size={16} />
        </span>
      </button>
      <input
        type="file"
        ref={file}
        hidden
        accept="application/pdf,.pdf,.docx"
        aria-label="Resume PDF or DOCX"
        onChange={(e) => {
          const pdf = e.target.files?.[0];
          if (pdf) upload(pdf);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="fine">
        <LockKeyhole size={14} /> No signup to search <span>·</span> Your resume stays on your
        device
      </div>
      <div className="heroLinks">
        <AgentPrompt role={input} />
        <a className="allLink" href="/jobs">
          Browse {total ? count(total) : "all"} open jobs <ChevronRight size={16} />
        </a>
      </div>
      {show && (
        <Modal title="Find your matches" close={() => setShow(false)}>
          <h2>What do you do?</h2>
          {link ? (
            <>
              <p className="profileLink">{link}</p>
              <p>
                We can’t read a LinkedIn page from its URL alone. Paste your headline or skills to
                match jobs. Your link is kept in this tab for application drafts.
              </p>
            </>
          ) : (
            <p>
              Enter the role or skills you want to match. You can also upload a resume on the
              previous screen.
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const terms = keywords(role);
              if (!role.trim()) return;
              go(
                terms.length ? terms : role.toLowerCase().trim().split(/\s+/).slice(0, 8),
                link,
                role.trim(),
              );
            }}
          >
            <label>
              Headline or skills
              <textarea
                autoFocus
                required
                maxLength={450}
                rows={4}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Product manager, payments, fraud prevention"
              />
            </label>
            <button className="btn dark" disabled={!role.trim()}>
              See matches <ArrowRight size={17} />
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
