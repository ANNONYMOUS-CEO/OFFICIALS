"use client";
import { useState } from "react";
import { api } from "../../lib/api";
import AuthShell from "../../components/AuthShell";

export default function Forgot() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      await api("/password/forgot", "POST", { email: new FormData(e.currentTarget).get("email") });
      setSent(true);
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  return (
    <AuthShell heading="Back in, in a minute">
      <div className="auth-card">
        <h1>Forgot your password?</h1>
        {sent ? (
          <>
            <p>If that email has an Officials account, we have sent a link to choose a new password. It works for 1 hour.</p>
            <p className="muted">Nothing arrived? Check your spam folder, or try again in a few minutes.</p>
          </>
        ) : (
          <>
            <p className="muted">Enter your email and we will send you a link.</p>
            <form onSubmit={submit}>
              <label>Email<input name="email" type="email" autoComplete="email" required /></label>
              {error && <div className="err" role="alert">{error}</div>}
              <button className="fullbtn" disabled={busy}>{busy ? "Sending" : "Send me the link"}</button>
            </form>
          </>
        )}
        <p style={{ textAlign: "center", marginTop: "1.2rem" }}><a href="/login" style={{ color: "var(--seal)", fontWeight: 700 }}>Back to sign in</a></p>
      </div>
    </AuthShell>
  );
}
