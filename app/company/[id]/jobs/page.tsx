"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";
import { JOB_TYPES, typeLabel } from "../../../../lib/jobs";

const blank = { title: "", description: "", city: "", state: "", type: "full-time", pay: "" };

export default function CompanyJobs() {
  const params = useParams() as { id: string };
  const [jobs, setJobs] = useState<any[] | null>(null);
  const [f, setF] = useState(blank);
  const [note, setNote] = useState("");
  const load = () => api(`/companies/${params.id}/jobs`).then(setJobs).catch(() => (location.href = `/company/${params.id}`));
  useEffect(() => { load(); }, [params.id]);
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  async function post(e: React.FormEvent) {
    e.preventDefault(); setNote("");
    try { await api(`/companies/${params.id}/jobs`, "POST", f); setF(blank); load(); } catch (err) { setNote((err as Error).message); }
  }
  async function toggle(j: any) { await api(`/jobs/${j.id}/open`, "PUT", { open: j.status !== "open" }); load(); }
  if (!jobs) return <p>Loading jobs</p>;
  return (
    <>
      <h1>Jobs and hiring</h1>
      <nav><a href={`/company/${params.id}`}>Back to company</a></nav>
      {jobs.length === 0 && <p>You have not posted a job yet.</p>}
      {jobs.map((j) => (
        <div className="row" key={j.id}>
          <strong>{j.title}</strong> <span className="badge">{j.status === "open" ? "Open" : "Closed"}</span><br />
          <span className="muted">{typeLabel(j.type)} | {j.applicants} applicant{j.applicants === 1 ? "" : "s"}</span><br />
          <a href={`/company/${params.id}/jobs/${j.id}`}>See applicants</a> | <a href={`/jobs/${j.id}`}>View public page</a>
          <button className="link" onClick={() => toggle(j)}>{j.status === "open" ? "Close this job" : "Open it again"}</button>
        </div>
      ))}
      <h2>Post a job</h2>
      <form onSubmit={post}>
        <label>Job title<input value={f.title} required minLength={3} onChange={(e) => set("title", e.target.value)} /></label>
        <label>Details: what the work is and what you need<textarea rows={6} value={f.description} required minLength={10} onChange={(e) => set("description", e.target.value)} /></label>
        <label>City or town<input value={f.city} onChange={(e) => set("city", e.target.value)} /></label>
        <label>State<input value={f.state} onChange={(e) => set("state", e.target.value)} /></label>
        <label>Type of work<select value={f.type} onChange={(e) => set("type", e.target.value)}>{JOB_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Pay (optional)<input value={f.pay} onChange={(e) => set("pay", e.target.value)} placeholder="N150,000 monthly" /></label>
        <button>Post job</button>
      </form>
      <p role="alert">{note}</p>
    </>
  );
}
