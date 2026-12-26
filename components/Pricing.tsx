"use client";
import { useState, useEffect } from "react";
import { Check, ArrowUpRight, ArrowRight } from "lucide-react";
import { useAccount } from "./Account";
import { access } from "./Draft";
import { Modal } from "./Modal";

import { offer, plans, type Tier } from "../lib/plans";
export function Pricing({ enabled }: { enabled: boolean }) {
  const { gate } = useAccount();
  const [tier, setTier] = useState("");
  const [currency, change] = useState("inr");
  const [cycle, bill] = useState("monthly");
  const selected = offer(tier, currency, cycle);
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
        setTier("basic");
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
      if (offer(p.tier, p.currency, p.cycle)) {
        setTier(p.tier);
        change(p.currency);
        bill(p.cycle);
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
    <section className="wrap block" id="pricing">
      <div className="sectionTop">
        <h2>Simple pricing</h2>
        <div className="switch">
          {["inr", "usd"].map((c) => (
            <button key={c} aria-pressed={currency === c} onClick={() => change(c)}>
              {c.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <p>
        Every job is open to everyone. Apply directly, track progress and write emails and cover letters
        for free.
      </p>
      <div className="switch" style={{ width: "fit-content", marginTop: 24 }}>
        <button aria-pressed={cycle === "monthly"} onClick={() => bill("monthly")}>
          Monthly
        </button>
        <button aria-pressed={cycle === "pass"} onClick={() => bill("pass")}>
          3-month pass
        </button>
      </div>
      <div className="tiers">
        {(Object.keys(plans) as Tier[]).map((id) => {
          const t = offer(id, currency, cycle)!;
          return (
            <article key={id}>
              <h3>{t.name}</h3>
              <div className="amount">{t.label}</div>
              <small>{t.note}</small>
              <ul>
                {t.features.map((f) => (
                  <li key={f}>
                    <Check size={16} />
                    {f}
                  </li>
                ))}
              </ul>
              <button
                className={"btn " + (id === "pro" ? "blue" : "plain")}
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
        Auto-apply requires the desktop Chrome extension. Daily limits reset at midnight in India.{" "}
        {enabled ? "" : "Checkout is coming soon."} <a href="/jobs">Browse free jobs →</a>
      </p>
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
