"use client";
import VoiceBar from "./VoiceBar";
import { useState } from "react";
import { api } from "../lib/api";

/** "Report" link with a small form. Needs a signed-in person, so reports can be traced and cannot be spammed anonymously. */
export default function ReportButton({ kind, id, label = "Report this page" }: { kind: "b" | "u" | "jobs" | "r" | "l"; id: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);

  function start() {
    let signedIn = false;
    try { signedIn = !!localStorage.getItem("token"); } catch { /* storage blocked */ }
    if (!signedIn) { location.href = `/login?next=${encodeURIComponent(location.pathname)}`; return; }
    setOpen(true);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault(); setNote("");
    try { await api("/reports", "POST", { kind, ref: id, reason }); setSent(true); setOpen(false); setReason(""); }
    catch (err) { setNote((err as Error).message); }
  }
  if (sent) return <p role="status" className="muted">Thank you. Our team will look into it.</p>;
  return open ? (
    <form onSubmit={send} className="card" style={{ marginTop: ".8rem" }}>
      <label>What is wrong?
        <textarea rows={3} maxLength={500} required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: scam, fake, rude, wrong information" /><VoiceBar value={reason} onChange={(v) => { setReason(v); }} showResult={false} />
      </label>
      <button>Send report</button> <button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button>
      <p role="alert">{note}</p>
    </form>
  ) : <button type="button" className="link" onClick={start}>{label}</button>;
}
