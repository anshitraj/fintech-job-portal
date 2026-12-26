"use client";

import { useState, useEffect } from "react";
export function ResetPassword({ enabled }: { enabled: boolean }) {
  const [token, change] = useState(""),
    [error, fail] = useState(""),
    [done, complete] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (query.has("error")) fail("This link is invalid or has expired. Request a new one below.");
    change(query.get("token") || "");
  }, []);
  return (
    <main className="authPage">
      <section className="authCard">
        <h1>{token ? "Choose a password" : "Reset password"}</h1>
        {!enabled ? (
          <p>Email recovery is unavailable on this server.</p>
        ) : done ? (
          <p role="status">{done}</p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              wait(true);
              fail("");
              try {
                const result = await fetch(
                  "/api/auth/" + (token ? "reset-password" : "request-password-reset"),
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(
                      token
                        ? { token, newPassword: fields.get("password") }
                        : {
                            email: fields.get("email"),
                            redirectTo: location.origin + "/reset-password",
                          },
                    ),
                  },
                );
                if (!result.ok) {
                  fail(
                    result.status === 429
                      ? "Please wait before trying again."
                      : token
                        ? "This link may have expired. Request another reset."
                        : "Unable to request a reset. Please retry.",
                  );
                  return;
                }
                complete(
                  token
                    ? "Your password was updated. Sign in with your new password."
                    : "If you have an account, a reset link will arrive by email. It expires in 30 minutes.",
                );
                history.replaceState(null, "", "/reset-password");
              } catch {
                fail("Unable to connect. Please try again.");
              } finally {
                wait(false);
              }
            }}
          >
            {token ? (
              <label>
                New password
                <input
                  type="password"
                  name="password"
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="At least 10 characters"
                />
              </label>
            ) : (
              <label>
                Email address
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  placeholder="Enter your email"
                />
              </label>
            )}
            {error && (
              <p role="alert" className="error">
                {error} {token && <a href="/reset-password">Request a new link</a>}
              </p>
            )}
            <button className="btn blue" disabled={busy}>
              {busy ? "Please wait…" : token ? "Update password" : "Email me a reset link"}
            </button>
          </form>
        )}
        <a className="guest" href="/signin">
          Back to sign in
        </a>
      </section>
    </main>
  );
}
