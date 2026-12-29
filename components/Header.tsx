"use client";

import { markPath } from "../lib/brand";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { plans } from "../lib/plans";
import { useAccount } from "./Account";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function Header() {
  const [open, setOpen] = useState(false);
  const { user } = useAccount();
  const home = usePathname() === "/";
  return (
    <header className={home ? "homeHeader" : "siteHeader"}>
      {home && (
        <a className="promo" href="#lifetime">
          <b>Launch offer</b>
          <span>Lifetime access for ₹{plans.lifetime.inr}</span>
          <strong>
            View offer <ArrowUpRight size={14} />
          </strong>
        </a>
      )}
      <div
        className="bar"
        onClick={(e) => {
          if ((e.target as Element).closest("a")) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        <a className="logo" href="/">
          <svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
            <path fill="currentColor" d={markPath} />
          </svg>
          fintech.jobs
        </a>
        <nav className={open ? "menu visible" : "menu"} aria-label="Main">
          <a href="/#how">How it works</a>
          <a href="/companies">Companies</a>
          <a href="/results">Results</a>
          <a href="/pricing">Pricing</a>
          <a href="/#faq">FAQ</a>
        </nav>
        <div className="tools">
          <a className="signLink" href={user ? "/dashboard" : "/signin"}>
            {user ? "Dashboard" : "Sign in"}
          </a>
          <a href={home ? "/jobs" : "/#match"} className="btn dark">
            {home ? "Browse jobs" : "Find matches"} <ArrowUpRight size={17} />
          </a>
          <button
            aria-label="Menu"
            className="hamburger"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
