"use client";

import { markPath } from "../../lib/brand";
import { useRef, useState } from "react";
import { Globe } from "./Globe";
import { Wordmark } from "./Wordmark";
import styles from "./Footer.module.css";

const groups = {
  "Find jobs": ["All jobs", "Remote jobs", "Hybrid jobs", "On-site jobs", "Internships"],
  "By sector": ["Banking", "Payments", "Crypto & Web3", "Insurance", "Investments"],
  "By location": ["India", "United States", "United Kingdom", "Singapore", "United Arab Emirates"],
  Platform: ["About us", "Companies", "Live demo", "How it works", "Pricing", "FAQs"],
};

const information: Record<string, React.ReactNode> = {
  "About us": (
    <p>
      Fintech Jobs is a global job board for people working in finance, fintech and crypto, from
      engineering to compliance.
    </p>
  ),
  Terms: (
    <p>
      Jobs are published by employers. Confirm the role, location, availability and pay on the
      employer’s site before applying. Application drafts are editable templates.
    </p>
  ),
  Privacy: (
    <p>
      Public matching reads your PDF or DOCX in your browser. Matching uses skills in this tab. An
      optional LinkedIn link is included in local drafts. Your saved roles, application stages,
      profile headline, signup answers, purchases and tool usage are stored with your account. The
      original file stays in this tab. Named resume versions, including contact details, are stored
      in your account until deleted. We also store saved searches, alert choices and application
      history. Optional AI recommendations send the profile text you review and job details to
      Google Vertex AI. Studio text goes to our server for tailoring and PDF export. If you choose
      Gemini, Google Vertex AI receives selected job descriptions and your resume sections for
      tailoring or work examples for outreach. We exclude separate contact fields. Check your text
      for personal details before sharing. Drafts stay on this device. Portfolio pages are public
      only after you publish them. Email alerts are optional. The extension holds prepared details
      in browser memory and checks for expiry after ten minutes.
    </p>
  ),
  "Cookie preferences": (
    <>
      <p>
        Essential cookies maintain sign-in and help prevent duplicate reports. No analytics or
        advertising cookies are set.
      </p>
      <dl>
        <div>
          <dt>Analytics</dt>
          <dd>Off</dd>
        </div>
        <div>
          <dt>Advertising</dt>
          <dd>Off</dd>
        </div>
      </dl>
    </>
  ),
};

function destination(title: string, label: string) {
  if (title === "By sector") return "/jobs?sector=" + encodeURIComponent(label);
  if (title === "By location") return "/jobs?region=" + encodeURIComponent(label);
  if (label === "All jobs") return "/jobs";
  if (label === "Internships") return "/jobs?type=Internship";
  if (title === "Find jobs") return "/jobs?mode=" + label.split(" ")[0];
  return (
    {
      Companies: "/companies",
      "Live demo": "/#demo",
      "How it works": "/#how",
      Pricing: "/pricing",
      FAQs: "/#faq",
    } as Record<string, string>
  )[label];
}

function Arrow() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path
        d="M4 14 14 4M4.5 4H14v9.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Footer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selection, setSelection] = useState("");

  function open(label: string) {
    setSelection(label);
    dialog.current?.showModal();
  }

  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <div className={styles.identity}>
          <div className={styles.brand}>
            <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
              <path fill="currentColor" d={markPath} />
            </svg>
            fintech.jobs
          </div>
          <p>
            The global job board for
            <br />
            finance, fintech and crypto.
          </p>
          <div className={styles.globe}>
            <Globe />
          </div>
        </div>

        {Object.entries(groups).map(([title, items]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>
              {items.map((label) => (
                <li key={label}>
                  {destination(title, label) ? (
                    <a href={destination(title, label)}>{label}</a>
                  ) : (
                    <button aria-haspopup="dialog" onClick={() => open(label)}>
                      {label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className={styles.strip}>
        <div className={styles.legal}>
          <span>© {new Date().getFullYear()} fintech.jobs</span>
          <span className={styles.credit}>
            Built with
            <svg aria-label="love" role="img" viewBox="0 0 16 16" width="16" height="16">
              <path
                fill="currentColor"
                d="M8 14.5 1.7 8.2C-2.4 3.8 3.9-1.5 8 3c4.1-4.5 10.4.8 6.3 5.2Z"
              />
            </svg>
            for job seekers
          </span>
          <div className={styles.actions}>
            <button aria-haspopup="dialog" onClick={() => open("Terms")}>
              Terms
            </button>
            <button aria-haspopup="dialog" onClick={() => open("Privacy")}>
              Privacy
            </button>
            <button
              aria-haspopup="dialog"
              className={styles.cookies}
              onClick={() => open("Cookie preferences")}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 18 18"
                width="16"
                height="16"
                stroke="currentColor"
                fill="none"
                strokeLinecap="round"
                strokeWidth="1.25"
              >
                <path d="M2 4h4m3 0h7M2 9h9m3 0h2M2 14h2m3 0h9" />
                <circle cx="7.5" cy="4" r="1.5" />
                <circle cx="12.5" cy="9" r="1.5" />
                <circle cx="5.5" cy="14" r="1.5" />
              </svg>
              Cookie preferences
            </button>
          </div>
        </div>
      </div>

      <div className={styles.art}>
        <Wordmark />
        <a className={styles.browse} href="/jobs">
          Browse all jobs <Arrow />
        </a>
      </div>

      <dialog
        className={styles.dialog}
        aria-labelledby="footer-title"
        ref={dialog}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <button
            className={styles.close}
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
          <h2 id="footer-title">{selection}</h2>
          {information[selection]}
        </div>
      </dialog>
    </footer>
  );
}
