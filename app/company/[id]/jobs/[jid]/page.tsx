"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../../../lib/api";
import { APP_STATUS } from "../../../../../lib/jobs";

export default function Applicants() {
  const params = useParams() as { id: string; jid: string };
  const [job, setJob] = useState<any>(null);
  const [apps, setApps] = useState<any[] | null>(null);
  const [note, setNote] = useState("");
  const load = () => api(`/jobs/${params.jid}/applications`).then(setApps).catch(() => (location.href = `/company/${params.id}`));
  useEffect(() => { api(`/jobs/${params.jid}`).then(setJob); load(); }, [params.jid]);
  async function status(id: string, s: string) { try { await api(`/applications/${id}/status`, "POST", { status: s }); load(); } catch (e) { setNote((e as Error).message); } }
  async function hire(a: any) {
    if (!confirm(`Hire ${a.applicant.full_name || a.applicant.username}? They will be invited to join your company and must accept.`)) return;
    try { const r = await api(`/applications/${a.id}/hire`, "POST"); setNote(r.invited ? "Invitation sent. They are hired once they accept." : "Marked as hired."); load(); }
    catch (e) { setNote((e as Error).message); }
  }
  if (!apps) return <p>Loading applicants</p>;
  return (
    <>
      <h1>{job?.title || "Applicants"}</h1>
      <nav><a href={`/company/${params.id}/jobs`}>Back to jobs</a></nav>
      <p role="status">{note}</p>
      {apps.length === 0 && <p>No one has applied yet.</p>}
      {apps.map((a) => {
        const p = a.applicant, cv = p.cv || { experience: [], education: [] };
        return (
          <div className="card" key={a.id} style={{ marginBottom: 16 }}>
            {p.photo && <img src={p.photo} alt="" width={80} height={80} style={{ borderRadius: "50%", objectFit: "cover" }} />}
            <h2 style={{ margin: 0 }}>{p.full_name || p.username}</h2>
            <p><span className="badge">{a.status === "new" ? "New" : APP_STATUS[a.status]}</span> <span className="muted">{p.headline}</span></p>
            {p.location && <p>Location: {p.location}</p>}
            {p.skills && <p>Skills: {p.skills}</p>}
            {p.bio && <p>{p.bio}</p>}
            {(p.phone || p.email) ? <p>Contact: {[p.phone, p.email].filter(Boolean).join(" | ")}</p> : <p className="muted">This person did not share contact details.</p>}
            {a.message && <p><strong>Message:</strong> {a.message}</p>}
            {cv.experience.length > 0 && <><h3>Experience</h3>{cv.experience.map((x: any, i: number) => <p key={i}><strong>{x.role}</strong>, {x.company} ({x.period})<br />{x.details}</p>)}</>}
            {cv.education.length > 0 && <><h3>Education</h3>{cv.education.map((x: any, i: number) => <p key={i}><strong>{x.qualification}</strong>, {x.school} ({x.period})</p>)}</>}
            {a.status !== "hired" && (
              <p>
                <button onClick={() => status(a.id, "shortlisted")}>Shortlist</button>{" "}
                <button onClick={() => hire(a)}>Hire and invite to company</button>{" "}
                <button className="link" onClick={() => status(a.id, "rejected")}>Not selected</button>
              </p>
            )}
          </div>
        );
      })}
    </>
  );
}
