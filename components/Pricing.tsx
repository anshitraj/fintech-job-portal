"use client";
import { useState, useEffect } from "react";
import { Check, ArrowUpRight, ArrowRight } from "lucide-react";
import { useAccount } from "./Account";
import { access } from "./Draft";
import { Modal } from "./Modal";

import { currentOffer, saleTiers, promptLimit } from "../lib/plans";
import { AgentPrompt } from "./AgentPrompt";
export function Pricing({ enabled, page = false }: { enabled: boolean; page?: boolean }) {
  const { gate } = useAccount();
  const [tier, setTier] = useState("");
  const [currency, change] = useState("inr");
  const cycle = tier === "lifetime" ? "once" : "monthly";
  const selected = currentOffer(tier, currency, cycle);
  function dismiss() {
    setTier("");
    if (location.hash === "#lifetime")
      history.replaceState(null, "", location.pathname + location.search);
  }
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    function onHash() {
      if (location.hash === "#lifetime") {
        setTier("lifetime");
        change("inr");
      } else setTier("");
    }
    onHash();
    window.addEventListener("hashchange", onHash);
    const id = new URLSearchParams(location.search).get("purchase");
    if (id)
      access({ action: "confirm", id }).then((r) => {
        if (!r.error)
          location.replace(
            sessionStorage.getItem("studioTarget")?.startsWith("/studio?")
              ? sessionStorage.getItem("studioTarget")!
              : "/studio",
          );
        else setInfo(r.error);
      });
    const pending = sessionStorage.getItem("planChoice");
    if (pending && location.hash === "#pricing") {
      sessionStorage.removeItem("planChoice");
      const p = JSON.parse(pending);
      if (currentOffer(p.tier, p.currency, p.cycle)) {
        setTier(p.tier);
        change(p.currency);
      }
    }
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  async function checkout(plan: string) {
    dismiss();
    if (!gate("choose your plan", "", "pricing")) {
      sessionStorage.setItem("planChoice", JSON.stringify({ tier, currency, cycle }));
      return;
    }
    setBusy(true);
    const result = await access({ action: "checkout", plan, currency, cycle });
    if (result.url) location.assign(result.url);
    else {
      setInfo(result.error);
      setBusy(false);
    }
  }
  return (
    <section className={"wrap block priceSection" + (page ? " pricePage" : "")} id="pricing">
      <div className="priceHeading">
        {page ? (
          <h1>
            Apply for free. <em>Get help when you need it.</em>
          </h1>
        ) : (
          <h2>Choose your plan</h2>
        )}
        <p>
          Get five personal agent prompts every 30 days. Search and apply directly as often as you
          like.
        </p>
        <div className="switch" role="group" aria-label="Pricing currency">
          {["inr", "usd"].map((c) => (
            <button key={c} aria-pressed={currency === c} onClick={() => change(c)}>
              {c.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="tiers">
        <article>
          <h3>Free</h3>
          <div className="amount">{currency === "inr" ? "₹0" : "$0"}</div>
          <small>No credit card required</small>
          <ul>
            {[
              promptLimit() + " job prompts per 30 days",
              "Unlimited searches and direct applications",
              "Resume matching and saved jobs",
              "Cold emails and LinkedIn DMs",
              "Application tracker and job alerts",
            ].map((f) => (
              <li key={f}>
                <Check size={16} />
                {f}
              </li>
            ))}
          </ul>
          <a className="btn plain" href="/jobs">
            Browse jobs <ArrowRight size={16} />
          </a>
        </article>
        {saleTiers.map((id) => {
          const t = currentOffer(id, currency, id === "lifetime" ? "once" : "monthly")!;
          return (
            <article key={id}>
              <h3>{t.name}</h3>
              <div className="amount">
                {t.label}
                {t.recurring && <span> / month</span>}
              </div>
              <small>
                {t.recurring ? "Renews monthly · Cancel anytime" : "One payment · No renewals"}
              </small>
              <ul>
                {t.features.map((f) => (
                  <li key={f}>
                    <Check size={16} />
                    {f}
                  </li>
                ))}
              </ul>
              <button
                className={"btn " + (id === "monthlyPro" ? "blue" : "plain")}
                onClick={() => setTier(id)}
                disabled={busy}
              >
                View {t.name} <ArrowUpRight size={16} />
              </button>
            </article>
          );
        })}
      </div>
      <p className="attribution">
        Paid plans include all free tools. {enabled ? "" : "Checkout is not enabled yet. "}
        {!page && <a href="/pricing">Compare plans and limits →</a>}
      </p>
      {page && (
        <>
          <div className="promptExample">
            <div>
              <h2>
                Bring your own <em>AI assistant.</em>
              </h2>
              <p>
                Use Muse, Grok, Claude, Codex or another assistant. Copy a search prompt here, or
                open a job to prepare an application with examples from your resume.
              </p>
              <AgentPrompt label="Try a search prompt" />
            </div>
            <div className="promptSample">
              <strong>Example · Payments analyst</strong>
              <p>
                Check the employer’s listing, then compare the role with my experience reconciling
                payouts in SQL. Show me any gaps and ask for missing details before preparing
                answers.
              </p>
              <small>Review every answer before submitting.</small>
            </div>
          </div>
          <div className="priceFaq">
            <h2>Plan questions</h2>
            {[
              [
                "What counts as one prompt?",
                "Preparing a personal application prompt for a new opening uses one slot for 30 days. Edits, repeat copies and switching assistants are free within that window. General search prompts are unlimited.",
              ],
              [
                "Can I still apply after using all my prompts?",
                "Yes. Every employer link stays open. You can always apply directly, track applications and write outreach for free.",
              ],
              [
                "What does the assistant receive?",
                "Only the text you choose to paste. Review the prompt for sensitive information. Your assistant may have its own subscription or usage costs.",
              ],
              [
                "How do resume reworks and auto-apply work?",
                "Pro includes 15 reworks per day and Lifetime includes 40. The daily limit resets at midnight in India. The desktop Chrome extension fills supported forms. You review and approve submission.",
              ],
              [
                "How does billing work?",
                "Pro renews monthly until you cancel in Resume Studio. Lifetime is a single payment. Existing members keep the terms of their original purchase.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </>
      )}
      {selected && (
        <Modal title={selected.name + " offer"} close={dismiss} wide>
          <div className="offer">
            <div className="ticketArt">
              <div className="ticket">
                <div className="crew">
                  {["stripe", "wise", "coinbase", "kraken", "robinhood"].map((name) => (
                    <img key={name} alt="" src={"/marks/" + name + ".com.png"} />
                  ))}
                </div>
                <small>fintech.jobs · {selected.name}</small>
                <strong>{selected.label}</strong>
                <small>{selected.note}</small>
              </div>
            </div>
            <div className="benefits">
              <h2>{selected.name}</h2>
              <ul>
                {selected.features.map((f) => (
                  <li key={f}>
                    <Check size={16} />
                    {f}
                  </li>
                ))}
              </ul>
              <p>
                {selected.label} · {selected.note}
              </p>
              {enabled ? (
                <button className="btn blue" disabled={busy} onClick={() => checkout(tier)}>
                  Continue to checkout <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  <small>Paid plans are coming soon.</small>
                  <a className="btn blue" href="/jobs">
                    Browse free jobs <ArrowRight size={16} />
                  </a>
                </>
              )}
              <button className="later" onClick={dismiss}>
                Maybe later
              </button>
            </div>
          </div>
        </Modal>
      )}
      {info && (
        <Modal title="Plan details" close={() => setInfo("")}>
          <h2>Plan details</h2>
          <p>{info}</p>
          <a className="btn dark" href="/jobs">
            Browse jobs <ArrowUpRight size={16} />
          </a>
        </Modal>
      )}
    </section>
  );
}
