"use client";
import VoiceBar from "./VoiceBar";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

/** A small "send a message" form. Starts a chat and opens it. */
export default function MessageBox({ path, extra, label }: { path: string; extra?: object; label: string }) {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { try { setSignedIn(!!localStorage.getItem("token")); } catch { /* storage blocked */ } }, []);
  async function send(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try { const { id } = await api(path, "POST", { ...extra, text }); location.href = `/messages/${id}`; }
    catch (err) { const m = (err as Error).message; setError(m === "Log in again" ? "Log in again, then send your message" : m); }
  }
  const m = /^\/b\/([^/]+)\/message$/.exec(path);
  const target = m ? { to_business: m[1] } : (extra as any)?.username ? { to_user: (extra as any).username } : null;
  if (!signedIn) return target ? <GuestEnquiry target={target} label={label} /> : <p><a className="btn" href="/login">Log in to send a message</a></p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <form onSubmit={send}>
      <p className="safety" role="note"><b>Stay careful.</b> Do not pay before you have seen the work or met the person, and never share your password or codes.</p>
      <label>Your message<textarea rows={3} required value={text} onChange={(e) => setText(e.target.value)} /><VoiceBar value={text} onChange={(v) => { setText(v); }} showResult={false} /></label>
      <button>Send message</button>
      <p role="alert">{error}</p>
    </form>
  );
}

/** Visitors need no account: they leave a name, a way to reach them and a message. The owner sees it in their enquiries. */
function GuestEnquiry({ target, label }: { target: object; label: string }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", contact: "", text: "", website: "" });
  const [error, setError] = useState(""); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try { await api("/enquiries", "POST", { ...target, ...f }); setSent(true); }
    catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  if (sent) return <p className="safety" role="status"><b>Sent.</b> They will reply to the number or email you gave. <a href="/register">Create a free account</a> to chat inside Officials.</p>;
  if (!open) return <p><button type="button" onClick={() => setOpen(true)}>{label}</button> <span className="muted">No account needed</span></p>;
  return (
    <form onSubmit={send}>
      <p className="safety" role="note"><b>Stay careful.</b> Do not pay before you have seen the work or met the person, and never share your password or codes.</p>
      <label>Your name<input required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></label>
      <label>Your phone number or email<input required value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} autoComplete="tel" /></label>
      <label>Your message<textarea rows={3} required minLength={3} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /><VoiceBar value={f.text} onChange={(v) => { setF({ ...f, text: v }); }} showResult={false} /></label>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }} />
      <button disabled={busy}>{busy ? "Sending" : "Send message"}</button>
      <p role="alert">{error}</p>
    </form>
  );
}
