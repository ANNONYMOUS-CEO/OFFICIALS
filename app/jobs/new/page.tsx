"use client";
import VoiceBar from "../../../components/VoiceBar";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { JOB_TYPES } from "../../../lib/jobs";
import { CITIES } from "../../../lib/ng";

const blank = { title: "", description: "", city: "", state: "", type: "full-time", pay: "", business: "" };

export default function NewJob() {
  const [f, setF] = useState(blank);
  const [biz, setBiz] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/jobs/new"); return; } } catch { /* blocked */ }
    api("/businesses/mine").then((r) => setBiz(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);
  const set = (k: string, v: string) => setF((o) => ({ ...o, [k]: v }));
  async function post(e: React.FormEvent) {
    e.preventDefault(); setNote(""); setBusy(true);
    try { await api("/me/jobs", "POST", { ...f, business: f.business || null }); location.href = "/jobs/mine"; }
    catch (err) { setNote((err as Error).message); setBusy(false); }
  }
  return (
    <div className="wide">
      <h1>Post a job</h1>
      <p className="muted">Say what you need. People apply with their CV and you choose. Works for a person, a shop or a service. Running a company with a team? <a href="/company">Post from your company</a> instead.</p>
      <form onSubmit={post} className="card">
        {biz.length > 0 && <label>Post as<select value={f.business} onChange={(e) => set("business", e.target.value)}><option value="">Myself</option>{biz.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select></label>}
        <label>Job title<input value={f.title} required minLength={3} maxLength={100} onChange={(e) => set("title", e.target.value)} placeholder="Driver, cleaner, shop assistant" /></label>
        <label>What is the work, and what do you need?<textarea rows={6} value={f.description} required minLength={10} maxLength={5000} onChange={(e) => set("description", e.target.value)} /><VoiceBar value={f.description} onChange={(v) => { set("description", v); }} showResult={false} /></label>
        <label>City<select value={f.city ? `${f.city}|${f.state}` : ""} onChange={(e) => { const [c, s] = e.target.value.split("|"); setF((o) => ({ ...o, city: c || "", state: s || "" })); }}><option value="">Pick a city</option>{CITIES.map((c) => <option key={c.city} value={`${c.city}|${c.state}`}>{c.city}, {c.state}</option>)}</select></label>
        <label>Type of work<select value={f.type} onChange={(e) => set("type", e.target.value)}>{JOB_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Pay (optional)<input value={f.pay} maxLength={60} onChange={(e) => set("pay", e.target.value)} placeholder="N150,000 monthly" /></label>
        <button className="bt" disabled={busy}>{busy ? "Posting" : "Post job"}</button>
        <p role="alert" className="err">{note}</p>
      </form>
    </div>
  );
}
