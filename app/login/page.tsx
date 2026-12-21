"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { safeNext } from "../../lib/feed";
import AuthShell from "../../components/AuthShell";
import { askQuickStart, forgetAccount, rememberCurrent, remembered, switchTo, type Remembered } from "../../lib/accounts";

export default function Login() {
  const [error, setError] = useState("");
  const [qs, setQs] = useState("");
  useEffect(() => setQs(location.search), []);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Remembered[]>([]);
  const [other, setOther] = useState(false);
  useEffect(() => setSaved(remembered()), []);
  async function cont(a: Remembered) {
    setError(""); setBusy(true);
    if (await switchTo(a)) { location.href = safeNext(new URLSearchParams(location.search).get("next")); return; }
    setSaved(remembered()); setError("Your saved sign-in for " + a.n + " has run out. Please enter your password."); setOther(true); setBusy(false);
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const fd = new FormData(e.currentTarget);
      const body = { email: String(fd.get("email") || ""), password: String(fd.get("password") || ""), remember: fd.get("remember") === "on" };
      const { token } = await api("/login", "POST", body);
      localStorage.setItem("token", token);
      if (body.remember) { askQuickStart(); rememberCurrent(); }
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
        {saved.length > 0 && !other && (
          <div className="quick" aria-label="Accounts on this device">
            {saved.map((a) => (
              <button key={a.u} type="button" className="qa" disabled={busy} onClick={() => cont(a)}>
                <span className="who">{(a.n.trim()[0] || "?").toUpperCase()}</span>
                <span style={{ flex: 1, textAlign: "left" }}><b>Continue as {a.n}</b><small>@{a.u}</small></span>
                <span role="button" tabIndex={0} aria-label={"Forget " + a.n} className="x" onClick={(e) => { e.stopPropagation(); forgetAccount(a.u); setSaved(remembered()); }}>×</span>
              </button>))}
            {error && <div className="err" role="alert">{error}</div>}
            <button type="button" className="link" onClick={() => setOther(true)}>Use another account</button>
          </div>)}
        {(saved.length === 0 || other) && <form onSubmit={submit}>
          <label>Email, phone number or username<input name="email" autoComplete="username" required maxLength={120} /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
          <p style={{ textAlign: "right", margin: ".4rem 0 0", fontSize: ".9rem" }}><a href="/forgot" style={{ color: "var(--seal)", fontWeight: 600 }}>Forgot password?</a></p>
          <label style={{ display: "flex", alignItems: "center", textTransform: "none", fontWeight: 500 }}><input name="remember" type="checkbox" defaultChecked />Keep me signed in on this device</label>
          {error && <div className="err" role="alert">{error}</div>}
          <button className="fullbtn" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
        </form>}
        <p style={{ textAlign: "center", marginTop: "1.2rem" }}>New here? <a href={"/register" + qs} style={{ color: "var(--seal)", fontWeight: 700 }}>Create a free account</a></p>
        <p style={{ textAlign: "center" }}><a className="muted" href="/">Browse without an account</a></p>
      </div>
    </AuthShell>
  );
}
