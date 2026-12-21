"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { safeNext } from "../../lib/feed";
import AuthShell from "../../components/AuthShell";
import Icon from "../../components/Icon";
import { askQuickStart, rememberCurrent } from "../../lib/accounts";

const TYPES = [
  { value: "individual", icon: "user", label: "Individual", desc: "Your profile, CV, cover letters and photo. Find work and be found.", next: "/profile" },
  { value: "business", icon: "store", label: "Business or professional", desc: "A public page with your work, products and services, plus a QR code for your cards.", next: "/business" },
  { value: "company", icon: "building", label: "Company", desc: "Run your company: team, letters for approval with stamp, jobs and hiring.", next: "/company/new" },
] as const;

export default function Register() {
  const [step, setStep] = useState(1);
  const [type, setType] = useState<(typeof TYPES)[number]["value"]>("individual");
  const [form, setForm] = useState({ full_name: "", username: "", email: "", phone: "", password: "" });
  const [by, setBy] = useState<"email" | "phone">("email");
  const [error, setError] = useState("");
  const [qs, setQs] = useState("");
  useEffect(() => setQs(location.search), []);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const { token } = await api("/register", "POST", { full_name: form.full_name, username: form.username, password: form.password, account_type: type, remember: true,
        ...(by === "phone" ? { phone: form.phone } : { email: form.email }) });
      localStorage.setItem("token", token);
      askQuickStart(); rememberCurrent();
      const chosen = TYPES.find((t) => t.value === type)!;
      const nx = new URLSearchParams(location.search).get("next"); location.href = nx ? safeNext(nx, chosen.next) : "/welcome?go=" + encodeURIComponent(chosen.next);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <AuthShell heading="Everything you do at work, in one app">
      <div className="auth-card">
        <a className="brand hide-d" href="/" style={{ marginBottom: "1rem" }}>
          <span className="mark"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><circle cx="12" cy="12" r="7" /></svg></span>Officials</a>
        <div className="steps" aria-hidden="true"><i className="on" /><i className={step === 2 ? "on" : ""} /></div>
        {step === 1 ? (
          <>
            <h1>Who is this account for?</h1>
            <p className="muted">You can add business pages and companies later, whatever you pick.</p>
            <div className="types" role="radiogroup" aria-label="Account type">
              {TYPES.map((t) => (
                <button key={t.value} type="button" role="radio" aria-checked={type === t.value} className={`type ${type === t.value ? "on" : ""}`} onClick={() => setType(t.value)}>
                  <span className="ico"><Icon name={t.icon} /></span>
                  <span style={{ color: "var(--ink)" }}><b>{t.label}</b><span>{t.desc}</span></span>
                </button>
              ))}
            </div>
            <button type="button" className="fullbtn" onClick={() => setStep(2)}>Continue</button>
          </>
        ) : (
          <form onSubmit={submit}>
            <h1>Create your account</h1>
            <p className="muted">{TYPES.find((t) => t.value === type)!.label} account. Free.</p>
            <label>{type === "company" ? "Your full name" : "Full name"}<input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} autoComplete="name" required maxLength={100} /></label>
            <label>Username
              <input value={form.username} onChange={(e) => set("username", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                     pattern="[a-z0-9_]{3,30}" title="3 to 30 small letters, numbers or _" autoComplete="username" required />
            </label>
            <p className="muted" style={{ fontSize: ".82rem", margin: ".3rem 0 0" }}>Your page will be at officials/u/{form.username || "username"}</p>
            <div className="by" role="radiogroup" aria-label="Sign up with">
              <button type="button" role="radio" aria-checked={by === "email"} className={by === "email" ? "on" : ""} onClick={() => setBy("email")}>Email</button>
              <button type="button" role="radio" aria-checked={by === "phone"} className={by === "phone" ? "on" : ""} onClick={() => setBy("phone")}>Phone number</button>
            </div>
            {by === "email"
              ? <label>Email<input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" required /></label>
              : <label>Phone number<input type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" placeholder="0803 123 4567" required minLength={10} maxLength={20} /></label>}
            <p className="muted" style={{ fontSize: ".82rem", margin: ".3rem 0 0" }}>One is enough. You can start straight away and confirm it later.</p>
            <label>Password<input type="password" value={form.password} onChange={(e) => set("password", e.target.value)} minLength={8} maxLength={72} autoComplete="new-password" required /></label>
            <p className="muted" style={{ fontSize: ".82rem", margin: ".3rem 0 0" }}>At least 8 characters.</p>
            {error && <div className="err" role="alert">{error}</div>}
            <button className="fullbtn" disabled={busy}>{busy ? "Creating your account" : "Create account"}</button>
            <p className="muted" style={{ fontSize: ".82rem", textAlign: "center" }}>By creating an account you agree to the <a href="/terms">Terms</a> and the <a href="/privacy">Privacy Policy</a>.</p>
            <button type="button" className="link" onClick={() => setStep(1)} style={{ display: "block", margin: "1rem auto 0" }}>Back</button>
          </form>
        )}
        <p style={{ textAlign: "center", marginTop: "1.2rem" }}>Already have an account? <a href={"/login" + qs} style={{ color: "var(--seal)", fontWeight: 700 }}>Sign in</a></p>
      </div>
    </AuthShell>
  );
}
