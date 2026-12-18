"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { typeLabel } from "../../../lib/jobs";

export default function MyJobs() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [note, setNote] = useState("");
  const load = () => api("/me/jobs").then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => (location.href = "/login?next=/jobs/mine"));
  useEffect(() => { load(); }, []);
  async function toggle(j: any) { try { await api(`/jobs/${j.id}/open`, "PUT", { open: j.status !== "open" }); load(); } catch (e) { setNote((e as Error).message); } }
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div className="wide">
      <h1>Jobs I posted</h1>
      <p><a className="bt" href="/jobs/new">Post a job</a></p>
      <p role="alert">{note}</p>
      {rows.length === 0 && <div className="empty"><h2>No jobs yet</h2><p>Post what you need done. People can apply with their CV, and you choose.</p></div>}
      {rows.map((j) => (
        <div className="card" key={j.id} style={{ marginBottom: ".7rem" }}>
          <b>{j.title}</b> <span className="badge">{j.status === "open" ? "Open" : "Closed"}</span>
          <p className="muted" style={{ margin: ".2rem 0" }}>{typeLabel(j.type)}{j.pay && ` | ${j.pay}`} | {[j.city, j.state].filter(Boolean).join(", ")}</p>
          <p><b>{j.applicants}</b> applicant{j.applicants === 1 ? "" : "s"}{j.new > 0 && <span className="badge gold" style={{ marginLeft: ".4rem" }}>{j.new} new</span>}</p>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            <a className="bt sm" href={`/jobs/mine/${j.id}`}>See applicants</a>
            <a className="bt ghost sm" href={`/jobs/${j.id}`}>View public page</a>
            <button type="button" className="bt ghost sm" onClick={() => toggle(j)}>{j.status === "open" ? "Close this job" : "Open it again"}</button>
          </div>
        </div>))}
    </div>
  );
}
