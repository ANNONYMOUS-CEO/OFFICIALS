"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { safeNext } from "../../lib/feed";
import AuthShell from "../../components/AuthShell";

export default function Login() {
  const [error, setError] = useState("");
  const [qs, setQs] = useState("");
  useEffect(() => setQs(location.search), []);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const { token } = await api("/login", "POST", body);
      localStorage.setItem("token", token);
      location.href = safeNext(new URLSearchParams(location.search).get("next"));
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <AuthShell heading="Welcome back to Officials">
      <div className="auth-card">
        <a className="brand hide-d" href="/" style={{ marginBottom: "1rem" }}>
          <span className="mark"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><circle cx="12" cy="12" r="7" /></svg></span>Officials</a>
        <h1>Sign in</h1>
        <p className="muted">Pick up where you left off.</p>
        <form onSubmit={submit}>
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
          <p style={{ textAlign: "right", margin: ".4rem 0 0", fontSize: ".9rem" }}><a href="/forgot" style={{ color: "var(--seal)", fontWeight: 600 }}>Forgot password?</a></p>
          {error && <div className="err" role="alert">{error}</div>}
          <button className="fullbtn" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
        </form>
        <p style={{ textAlign: "center", marginTop: "1.2rem" }}>New here? <a href={"/register" + qs} style={{ color: "var(--seal)", fontWeight: 700 }}>Create a free account</a></p>
        <p style={{ textAlign: "center" }}><a className="muted" href="/">Browse without an account</a></p>
      </div>
    </AuthShell>
  );
}
