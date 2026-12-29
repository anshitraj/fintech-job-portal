import { pageMeta, safeJson } from "../lib/seo";
import { siteOrigin } from "../lib/emails";
import Image from "next/image";
import { Plus } from "lucide-react";
import { Demo } from "../components/Demo";
import people from "../public/people.png";
import { Match } from "../components/Match";
import { Latest } from "../components/Jobs";
import { Pricing } from "../components/Pricing";
import { Results } from "../components/Results";
import { How } from "../components/How";
import { list, report } from "../lib/catalog";
import { count } from "../lib/types";
import sky from "../public/sky.png";

export const dynamic = "force-dynamic";
const icons = [
  "stripe.com",
  "coinbase.com",
  "wise.com",
  "binance.com",
  "plaid.com",
  "kraken.com",
  "robinhood.com",
  "razorpay.com",
  "block.xyz",
  "monzo.com",
  "ethereum.org",
  "ramp.com",
];
const faq = [
  [
    "Do I need to sign up?",
    "You can search, match and follow employer links without an account. Sign in to save jobs, track applications and prepare drafts. Some employers require an account to apply.",
  ],
  [
    "Where do the jobs come from?",
    "We check public employer job boards every 30 minutes. Closed listings are removed at the next successful check. Confirm that a job is still accepting applications on the employer’s site.",
  ],
  [
    "How do profile matches work?",
    "Your browser compares skills and job titles from your PDF or headline with employer listings. A LinkedIn link is optional. We don’t access private profiles or send your resume to employers.",
  ],
  [
    "Can I see salaries in rupees?",
    "Choose INR from the salary menu. Converted figures are estimates. Open a job to see the employer’s original range. We leave out pay when no reliable annual range is available.",
  ],
  [
    "What do paid plans cover?",
    "Start with five personal job prompts per 30 days. Paid plans add more prompts, the resume builder, PDF exports, tailored reworks and auto-apply. Every job and direct application is free. Auto-apply helps fill supported forms and leaves you in control of submission.",
  ],
];
export function generateMetadata() {
  return pageMeta(
    "/",
    "Fintech Jobs — Finance, fintech & crypto careers",
    "Find finance, payments and crypto jobs worldwide. Browse current openings, compare salaries and apply directly on employer sites.",
  );
}
export default function Home() {
  const stats = report();
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJson({
            "@context": "https://schema.org",
            "@graph": [
              { "@type": "WebSite", name: "fintech.jobs", url: siteOrigin() },
              {
                "@type": "FAQPage",
                mainEntity: faq.map(([name, text]) => ({
                  "@type": "Question",
                  name,
                  acceptedAnswer: { "@type": "Answer", text },
                })),
              },
            ],
          }),
        }}
      />
      <section className="hero">
        <Image className="sky" src={sky} alt="" fill preload sizes="100vw" />
        <div className="constellation" aria-hidden="true">
          {icons.map((domain) => (
            <span key={domain}>
              <img alt="" src={"/marks/" + domain + ".png"} />
            </span>
          ))}
        </div>
        <div className="intro">
          <a className="live" href="/results">
            <i />
            {stats.total
              ? count(stats.total) + " open jobs at " + stats.employers + " companies"
              : "Checking employer feeds"}
          </a>
          <h1>
            Find your next
            <br />
            <em>fintech job.</em>
          </h1>
          <p>Get matched with roles across finance, banking and crypto.</p>
          <Match total={stats.total} />
        </div>
      </section>
      <Latest jobs={list(true)} fx={stats.fx} now={Date.now()} />
      <How />
      <Results stats={stats} />
      <Demo />
      <Pricing enabled={stats.enabled} />
      <section id="faq" className="wrap block faq">
        <h2>Frequently asked questions</h2>
        <div>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <Image src={people} alt="" className="people" sizes="90vw" />
    </main>
  );
}
