"use client";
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
  if (!signedIn) return <p><a className="btn" href="/">Log in to send a message</a></p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <form onSubmit={send}>
      <p className="safety" role="note"><b>Stay careful.</b> Do not pay before you have seen the work or met the person, and never share your password or codes.</p>
      <label>Your message<textarea rows={3} required value={text} onChange={(e) => setText(e.target.value)} /></label>
      <button>Send message</button>
      <p role="alert">{error}</p>
    </form>
  );
}
