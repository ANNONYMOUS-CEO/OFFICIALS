"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { pathFor } from "../../lib/feed";

type Row = { kind: "b" | "u" | "jobs" | "r" | "l"; ref: string; title: string; count: number; reasons: string[]; hidden: boolean };
const WHAT = { b: "Business page", u: "Person", jobs: "Job", r: "Review", l: "Listing" } as const;

type Trust = { id: string; kind: "b" | "c" | "u"; name: string; by: string; rc_number: string; note: string; document: string | null };
const TWHAT = { b: "Business page", c: "Company", u: "Person" } as const;

function TrustQueue() {
  const [rows, setRows] = useState<Trust[]>([]);
  const [err, setErr] = useState("");
  const [why, setWhy] = useState<Record<string, string>>({});
  const load = () => api("/admin/trust").then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  async function decide(t: Trust, approve: boolean) {
    try { await api("/admin/trust/decide", "POST", { id: t.id, approve, note: why[t.id] || "" }); load(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <section aria-label="Verification requests" style={{ marginBottom: "2rem" }}>
      <h1>Verification requests</h1>
      {err && <p className="err" role="alert">{err}</p>}
      {!rows.length && <p className="muted">No requests waiting.</p>}
      {rows.map((t) => (
        <div className="card" key={t.id} style={{ marginBottom: ".8rem" }}>
          <p style={{ margin: 0 }}><span className="badge">{TWHAT[t.kind]}</span> <b>{t.name}</b> <span className="muted">asked by @{t.by}</span></p>
          {t.rc_number && <p style={{ margin: ".3rem 0" }}>CAC number: <b>{t.rc_number}</b></p>}
          {t.note && <p style={{ margin: ".3rem 0", whiteSpace: "pre-wrap" }}>{t.note}</p>}
          {t.document && <p><a href={t.document} target="_blank" rel="noopener noreferrer">Open certificate photo</a></p>}
          <label>Note to the person (shown if you reject)<input value={why[t.id] || ""} maxLength={300} onChange={(e) => setWhy({ ...why, [t.id]: e.target.value })} /></label>
          <div style={{ display: "flex", gap: ".5rem", marginTop: ".8rem" }}>
            <button type="button" className="bt sm" onClick={() => decide(t, true)}>Approve</button>
            <button type="button" className="bt ghost sm" onClick={() => decide(t, false)}>Reject</button>
          </div>
        </div>
      ))}
    </section>
  );
}

export default function Admin() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const load = () => api("/admin/reports").then(setRows).catch((e) => setError(e.message === "Admins only" ? "This page is for moderators only." : e.message));
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/admin"); return; } } catch { /* storage blocked */ }
    load();
  }, []);
  async function decide(r: Row, action: "dismiss" | "hide" | "restore") {
    try { await api("/admin/reports/decide", "POST", { kind: r.kind, ref: r.ref, action }); load(); }
    catch (e) { setError((e as Error).message); }
  }
  if (error) return <p role="alert">{error}</p>;
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div>
      <TrustQueue />
      <h1>Reports to review</h1>
      {!rows.length && <p className="muted">Nothing to review. All clear.</p>}
      {rows.map((r) => (
        <div className="card" key={r.kind + r.ref} style={{ marginBottom: ".8rem" }}>
          <p><span className="badge">{WHAT[r.kind]}</span> {r.hidden && <span className="badge">Hidden</span>}</p>
          <h2 style={{ margin: ".2rem 0" }}>{r.title}</h2>
          <p className="muted">{r.count} report{r.count > 1 ? "s" : ""}</p>
          <ul>{r.reasons.map((x, i) => <li key={i}>{x}</li>)}</ul>
          {r.kind !== "r" && <a className="bt ghost sm" href={pathFor({ kind: r.kind === "jobs" ? "job" : r.kind === "u" ? "person" : r.kind === "l" ? "listing" : "business", id: r.ref } as never)}>Open</a>}{" "}
          {r.hidden
            ? <button type="button" onClick={() => decide(r, "restore")}>Show again</button>
            : <button type="button" onClick={() => decide(r, "hide")}>Hide it</button>}{" "}
          <button type="button" className="link" onClick={() => decide(r, "dismiss")}>Dismiss</button>
        </div>
      ))}
    </div>
  );
}
