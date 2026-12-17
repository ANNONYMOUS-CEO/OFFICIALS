"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import AuthShell from "../../components/AuthShell";

export default function Reset() {
  const [token, setToken] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setToken(new URLSearchParams(location.search).get("token") || "");
    history.replaceState(null, "", "/reset"); // keep the secret out of the address bar and history
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError("");
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("again")) { setError("The two passwords are not the same."); return; }
    setBusy(true);
    try {
      await api("/password/reset", "POST", { token, password: f.get("password") });
      try { localStorage.removeItem("token"); } catch { /* storage blocked */ }
      setDone(true);
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  return (
    <AuthShell heading="Choose a new password">
      <div className="auth-card">
        <h1>New password</h1>
        {token === null ? null : done ? (
          <>
            <p>Your password is changed. Sign in with the new one.</p>
            <a className="bt" href="/login" style={{ marginTop: ".6rem" }}>Sign in</a>
          </>
        ) : !token ? (
          <>
            <p className="err" role="alert">This link is not complete. Ask for a new one.</p>
            <a className="bt" href="/forgot">Send a new link</a>
          </>
        ) : (
          <form onSubmit={submit}>
            <label>New password<input name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /></label>
            <label>Type it again<input name="again" type="password" minLength={8} maxLength={72} autoComplete="new-password" required /></label>
            <p className="muted" style={{ fontSize: ".82rem" }}>At least 8 characters. You will be signed out everywhere.</p>
            {error && <div className="err" role="alert">{error}{error.includes("expired") && <> <a href="/forgot" style={{ color: "inherit", fontWeight: 700 }}>Get a new link</a></>}</div>}
            <button className="fullbtn" disabled={busy}>{busy ? "Saving" : "Save new password"}</button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
