"use client";
import VoiceBar from "./VoiceBar";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { resizeJpeg } from "../lib/photo";
import VerifiedBadge from "./VerifiedBadge";

type Req = { id: string; kind: string; ref: string; status: string; note: string };

/** Ask for the verified badge. kind: b = business page, c = company, u = person. */
export default function GetVerified({ kind, refId, verified }: { kind: "b" | "c" | "u"; refId: string; verified: boolean }) {
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [rc, setRc] = useState("");
  const [note, setNote] = useState("");
  const [doc, setDoc] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const ref = kind === "u" ? "" : refId;
  const load = () => api("/trust/mine").then((r) => setReqs(Array.isArray(r) ? r : [])).catch(() => setReqs([]));
  useEffect(() => { load(); }, []);
  if (verified) return <p><VerifiedBadge on /> This {kind === "c" ? "company" : kind === "b" ? "page" : "profile"} is verified.</p>;
  if (!reqs) return null;
  const mine = reqs.filter((r) => r.kind === kind && (kind === "u" || r.ref === refId));
  const pending = mine.find((r) => r.status === "pending");
  const last = mine[0];
  async function pick(f: File | undefined) {
    if (!f) return;
    try { setDoc(await resizeJpeg(f, 1400, 0.75)); } catch { setErr("Use a photo or scan (JPEG or PNG) of the certificate"); }
  }
  async function send() {
    setErr(""); setMsg("");
    try {
      await api("/trust/requests", "POST", { kind, ref, rc_number: rc, note, document: doc });
      setMsg("Request sent. We will review it and tell you here and in your alerts."); load();
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <section aria-label="Get verified" className="card" style={{ marginTop: "1rem" }}>
      <h2 style={{ marginTop: 0 }}>Get verified</h2>
      <p className="muted" style={{ marginTop: 0 }}>A verified badge shows people that we checked who you are. It builds trust and helps you get found.</p>
      {pending ? <p className="badge" role="status">Your request is waiting for review.</p> : (
        <>
          {last?.status === "rejected" && <p className="err" role="status">Not approved{last.note ? `: ${last.note}` : ""}. You can send a new request.</p>}
          {kind !== "u" && <label>CAC number{kind === "c" ? "" : " (if registered)"}<input value={rc} placeholder="RC 1234567" onChange={(e) => setRc(e.target.value)} maxLength={20} /></label>}
          {kind !== "u" && <label>Photo of your certificate (optional)<input type="file" accept="image/jpeg,image/png" onChange={(e) => pick(e.target.files?.[0])} /></label>}
          <label>{kind === "u" ? "Who you are and where we can check it" : "Anything else we should know"}<textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === "u" ? "Example: Licensed plumber, COREN number and page link" : ""} /><VoiceBar value={note} onChange={(v) => { setNote(v); }} showResult={false} /></label>
          <button type="button" className="bt" style={{ marginTop: ".8rem" }} disabled={kind === "c" ? !rc.trim() : kind === "u" ? note.trim().length < 10 : false} onClick={send}>Send for review</button>
        </>
      )}
      {msg && <p className="badge" role="status" style={{ marginTop: ".6rem" }}>{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
