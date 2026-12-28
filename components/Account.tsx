"use client";
import { Modal } from "./Modal";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

export type Tracked = {
  job: string;
  stage: string;
  updated: number;
  title?: string;
  company?: string;
  location?: string;
  domain?: string;
  events: { stamp: number; stage: string }[];
};
type Profile = {
  user: null | { id: string; name: string; email: string };
  providers: { google: boolean; linkedin: boolean };
  aiOutreach: boolean;
  headline: string;
  saved: Tracked[];
};
const initial: Profile = {
  user: null,
  providers: { google: false, linkedin: false },
  aiOutreach: false,
  headline: "",
  saved: [],
};
type Account = Profile & {
  gate: (feature: string, job?: string, action?: string) => boolean;
  ready: boolean;
  stage: (id: string, status: string) => Promise<boolean>;
  setHeadline: (text: string) => Promise<boolean>;
  signOut: () => void;
};
const Session = createContext<Account | null>(null);
export function useAccount() {
  return useContext(Session)!;
}
export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, set] = useState(initial);
  const [request, ask] = useState("");
  function gate(feature: string, job = "", action = "") {
    if (account.user) return true;
    sessionStorage.setItem("pending", JSON.stringify({ job, action }));
    ask(feature);
    return false;
  }
  function cancel() {
    sessionStorage.removeItem("pending");
    ask("");
  }
  const [ready, loaded] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    function load() {
      fetch("/api/account", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          if (!live) return;
          set({ ...initial, ...data });
          loaded(true);
        })
        .catch(() => {
          if (live) {
            loaded(true);
            fail("Cannot load your account. Refresh to retry.");
          }
        });
    }
    load();
    function restored(evt: PageTransitionEvent) {
      if (evt.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", restored);
    return () => {
      live = false;
      window.removeEventListener("pageshow", restored);
    };
  }, []);
  async function update(body: object) {
    try {
      const r = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.ok) {
        const result = await r.json();
        if (result.saved) set((old) => ({ ...old, saved: result.saved }));
        return true;
      }
    } catch {}
    fail("Couldn’t save that change. Refresh and try again.");
    return false;
  }
  async function stage(job: string, status: string) {
    if (
      status === "remove" &&
      account.saved.find((r) => r.job === job)?.events.some((e) => e.stage !== "Saved") &&
      !confirm("Delete this application and its entire history?")
    )
      return false;
    return update({ job, stage: status });
  }
  async function setHeadline(headline: string) {
    if (!(await update({ headline }))) return false;
    set((old) => ({ ...old, headline }));
    return true;
  }
  async function signOut() {
    const r = await fetch("/api/auth/sign-out", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!r.ok) return fail("Couldn’t sign out. Please retry.");
    sessionStorage.removeItem("profile");
    sessionStorage.removeItem("cv:" + account.user?.id);
    sessionStorage.removeItem("master:" + account.user?.id);
    sessionStorage.removeItem("resumePrefs:" + account.user?.id);
    sessionStorage.removeItem("studioTarget");
    location.assign("/");
  }
  return (
    <Session.Provider value={{ ...account, ready, gate, stage, setHeadline, signOut }}>
      {children}
      {request && (
        <Modal title="Sign in to continue" close={cancel}>
          <h2>Sign in to {request}</h2>
          <p>
            Keep your matches and applications together. Browsing jobs and applying directly are
            always free.
          </p>
          <a className="btn blue" href="/signin">
            Sign in
          </a>
          <a className="btn plain" href="/signup">
            Create account
          </a>
        </Modal>
      )}
      {error && (
        <button className="toast" role="alert" onClick={() => fail("")}>
          {error} ×
        </button>
      )}
    </Session.Provider>
  );
}
