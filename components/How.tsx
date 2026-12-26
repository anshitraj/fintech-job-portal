"use client";
import { useState } from "react";
import { ArrowRight, FileText, ScanSearch, ExternalLink } from "lucide-react";

const steps = [
  [
    "Share your skills",
    "Choose a PDF, add your LinkedIn headline, or just type a job title. Resume text is processed in your browser.",
  ],
  [
    "See your matches",
    "We rank openings by the skills and titles in your profile. Refine the list by location, salary or work setup.",
  ],
  [
    "Apply directly",
    "Save a shortlist, prepare a cover note if you like, then finish your application on the employer’s site.",
  ],
];
export function How() {
  const [step, setStep] = useState(0);
  return (
    <section id="how" className="how">
      <div className="wrap block">
        <h2>How it works</h2>
        <div className="explain">
          <div>
            {steps.map(([name, summary], i) => (
              <button key={name} aria-expanded={i === step} onClick={() => setStep(i)}>
                <span>0{i + 1}</span>
                <div>
                  {name}
                  {i === step && <p>{summary}</p>}
                </div>
              </button>
            ))}
          </div>
          <div className={"map step" + step} aria-hidden="true">
            <svg key={step} viewBox="0 0 540 260" fill="none">
              <defs>
                <pattern id="mesh" width="6" height="6" patternUnits="userSpaceOnUse">
                  <circle cx="3" cy="3" r="1" fill="#609fff" />
                </pattern>
                <linearGradient id="fade" x2="0" y2="1">
                  <stop stopColor="white" />
                  <stop offset="1" stopColor="#171717" />
                </linearGradient>
                <mask id="screen">
                  <rect width="540" height="260" fill="url(#fade)" />
                </mask>
              </defs>
              {[-1, 0, 1].map((k) => (
                <g key={k}>
                  <path
                    d={`M50 130 C160 130 135 55 245 100 Q300 130 330 130 C398 130 404 ${130 + 92 * k} 488 ${130 + 92 * k}`}
                    stroke="#689fff"
                    strokeOpacity=".55"
                    strokeDasharray="2 4"
                  />
                  <path
                    className="trace"
                    d={`M50 130 C160 130 135 55 245 100 Q300 130 330 130 C398 130 404 ${130 + 92 * k} 488 ${130 + 92 * k}`}
                    stroke="#82c4ff"
                    strokeWidth="2.5"
                    pathLength="100"
                  />
                </g>
              ))}
              <path
                d="M50 130 C160 130 135 55 245 100 Q300 130 330 130 V236 H50Z"
                fill="url(#mesh)"
                mask="url(#screen)"
              />
            </svg>
            <div className="node start">
              <FileText />
            </div>
            <div className="node scan">
              <ScanSearch />
            </div>
            {["stripe", "coinbase", "wise"].map((name, i) => (
              <div className={"node finish n" + i} key={name}>
                <img src={"/marks/" + name + ".com.png"} alt="" />
                {step === 2 && i === 1 && <ExternalLink size={14} />}
              </div>
            ))}
          </div>
        </div>
        <a href="/#match" className="btn light">
          Find matches <ArrowRight size={17} />
        </a>
      </div>
    </section>
  );
}
