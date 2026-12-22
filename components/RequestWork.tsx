"use client";
import VoiceBar from "./VoiceBar";
import { useState } from "react";
import { api } from "../lib/api";

/** A customer asks a business for work. When the business marks it done, the customer's review is marked "verified job". */
export default function RequestWork({ slug, name }: { slug: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [when, setWhen] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  async function send() {
    setErr("");
    try {
      await api(`/b/${slug}/requests`, "POST", { text, when: when || null });
      setMsg(`Sent to ${name}. Track it under My requests.`); setText(""); setOpen(false);
    } catch (e) {
      const m = (e as Error).message;
      if (/log in/i.test(m)) location.href = `/login?next=/b/${slug}`; else setErr(m);
    }
  }
  return (
    <div style={{ margin: ".8rem 0" }}>
      {msg && <p className="badge" role="status">{msg} <a href="/requests">My requests</a></p>}
      {!open ? <button type="button" className="bt" onClick={() => { if (!localStorage.getItem("token")) { location.href = `/login?next=/b/${slug}`; return; } setOpen(true); }}>Request work</button> : (
        <div className="card">
          <label>What do you need done?<textarea rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Describe the job and the place" /><VoiceBar value={text} onChange={(v) => { setText(v); }} showResult={false} /></label>
          <label>Day you would like it (optional)<input type="date" value={when} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setWhen(e.target.value)} /></label>
          <div style={{ display: "flex", gap: ".5rem", marginTop: ".8rem" }}>
            <button type="button" className="bt" disabled={text.trim().length < 5} onClick={send}>Send request</button>
            <button type="button" className="bt ghost" onClick={() => setOpen(false)}>Cancel</button>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      )}
    </div>
  );
}
