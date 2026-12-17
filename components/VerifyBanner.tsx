"use client";
import { useState } from "react";
import { api } from "../lib/api";

/** Shown only when emails can be sent and this account has not confirmed its address yet. */
export default function VerifyBanner({ me }: { me: { email_verified?: boolean; verification_required?: boolean } | null }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  if (!me || me.email_verified || !me.verification_required) return null;
  async function resend() {
    setBusy(true); setNote("");
    try { await api("/email/resend", "POST"); setNote("Sent. Check your inbox and your spam folder."); }
    catch (err) { setNote((err as Error).message); }
    setBusy(false);
  }
  return (
    <div className="next" role="status" style={{ marginBottom: "1rem" }}>
      <div>
        <b>Confirm your email</b>
        <p className="muted" style={{ margin: ".2rem 0 0" }}>We sent you a link. Until you open it you cannot create business pages, message people or appear in the feed.</p>
        {note && <p style={{ margin: ".4rem 0 0", fontWeight: 600 }}>{note}</p>}
      </div>
      <button type="button" className="bt gold" onClick={resend} disabled={busy} style={{ margin: 0 }}>{busy ? "Sending" : "Send the link again"}</button>
    </div>
  );
}
