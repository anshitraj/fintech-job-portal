"use client";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useAccount } from "./Account";

export function AuthForm({ signup, recovery = false }: { signup: boolean; recovery?: boolean }) {
  const { providers, ready } = useAccount();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, show] = useState(false);
  const [email, setEmail] = useState("");
  const [next, step] = useState(false);
  async function request(path: string, body: object) {
    const nextPage = path === "sign-up/email" ? "/onboarding" : "/dashboard";
    fail("");
    setBusy(true);
    try {
      const r = await fetch("/api/auth/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, callbackURL: nextPage }),
      });
      const result = await r.json();
      if (!r.ok)
        throw Error(result.message || "Sign-in failed. Please check the details and try again.");
      location.assign(result.url || nextPage);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please try again.");
      setBusy(false);
    }
  }
  function social(provider: "linkedin" | "google") {
    if (!providers[provider])
      return fail(
        (provider === "linkedin" ? "LinkedIn" : "Google") +
          " sign-in is not configured on this server yet. You can continue with email.",
      );
    request("sign-in/social", {
      provider,
      errorCallbackURL: "/signin",
      newUserCallbackURL: "/onboarding",
    });
  }
  return (
    <main className="authPage">
      <section className="authCard">
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>
          {signup ? "Save jobs and track your applications." : "Sign in to your job dashboard."}
        </p>
        {!next && (
          <>
            <button
              disabled={!ready || busy}
              className="btn plain"
              onClick={() => social("google")}
            >
              <img src="/marks/google.com.png" alt="" width="20" />
              Continue with Google
            </button>
            <button
              disabled={!ready || busy}
              className="btn plain"
              onClick={() => social("linkedin")}
            >
              <span className="linkedin">in</span>Continue with LinkedIn
            </button>
            <div className="or">or</div>
          </>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!next) {
              step(true);
              fail("");
              return;
            }
            const fields = new FormData(e.currentTarget);
            const name =
              email
                .split("@")[0]
                .split("+")[0]
                .replace(/[._-]/g, " ")
                .replace(/\b\w/g, (c) => c.toUpperCase())
                .slice(0, 50) || "Applicant";
            request(signup ? "sign-up/email" : "sign-in/email", {
              email,
              password: fields.get("password"),
              ...(signup ? { name } : {}),
            });
          }}
        >
          <label>
            Email address
            <input
              required
              type="email"
              value={email}
              placeholder="Enter your email"
              autoComplete="email"
              readOnly={next}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {next && (
            <>
              <button
                type="button"
                className="textLink"
                onClick={() => {
                  step(false);
                  fail("");
                }}
              >
                Change email
              </button>
              <label>
                {signup ? "Create a password" : "Password"}
                <span className="pass">
                  <input
                    required
                    autoFocus
                    name="password"
                    type={visible ? "text" : "password"}
                    placeholder={signup ? "At least 10 characters" : "Enter your password"}
                    minLength={signup ? 10 : 1}
                    maxLength={128}
                    autoComplete={signup ? "new-password" : "current-password"}
                  />
                  <button
                    aria-label={visible ? "Hide password" : "Show password"}
                    type="button"
                    onClick={() => show(!visible)}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>
            </>
          )}
          {recovery && next && (
            <a className="textLink" href="/reset-password">
              Forgot password?
            </a>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="btn blue" disabled={busy}>
            {busy
              ? "Please wait…"
              : !next
                ? "Continue with email"
                : signup
                  ? "Create account"
                  : "Sign in"}{" "}
            <ArrowRight size={16} />
          </button>
        </form>
        <p>
          {signup ? "Already have an account?" : "New to fintech.jobs?"}{" "}
          <a href={signup ? "/signin" : "/signup"}>{signup ? "Sign in" : "Sign up"}</a>
        </p>
        <a className="guest" href="/jobs" onClick={() => sessionStorage.removeItem("pending")}>
          Browse without an account
        </a>
      </section>
    </main>
  );
}
