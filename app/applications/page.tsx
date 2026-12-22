"use client";
import { utc } from "../../lib/time";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { APP_STATUS } from "../../lib/jobs";

export default function Applications() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [note, setNote] = useState("");
  const load = () => api("/applications/mine").then(setRows).catch(() => (location.href = "/"));
  useEffect(() => { load(); }, []);
  async function withdraw(id: string) {
    if (!confirm("Withdraw this application?")) return;
    try { await api(`/applications/${id}`, "DELETE"); load(); } catch (e) { setNote((e as Error).message); }
  }
  if (!rows) return <p>Loading your applications</p>;
  return (
    <>
      <h1>My applications</h1>
      <nav><a href="/jobs">Find jobs</a><a href="/profile">Profile</a><a href="/company">Company</a></nav>
      {rows.length === 0 && <p>You have not applied for any job yet.</p>}
      {rows.map((a) => (
        <div className="row" key={a.id}>
          <a href={`/jobs/${a.job_id}`}><strong>{a.job_title}</strong></a> at {a.company_name}<br />
          <span className="badge">{APP_STATUS[a.status]}</span> <span className="muted">{utc(a.created).toLocaleDateString()}</span>
          {a.status !== "hired" && <button className="link" onClick={() => withdraw(a.id)}>Withdraw</button>}
          {a.status === "hired" && <p>Check <a href="/company">Company</a> for your invitation.</p>}
        </div>
      ))}
      <p role="alert">{note}</p>
    </>
  );
}
