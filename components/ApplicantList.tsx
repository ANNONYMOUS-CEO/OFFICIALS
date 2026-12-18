"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { APP_STATUS } from "../lib/jobs";

/** Everyone who applied for one job, with their CV, and the three decisions. Used by companies and by people hiring directly. */
export default function ApplicantList({ jid, back, hireText, onDenied }: { jid: string; back: { href: string; label: string }; hireText: string; onDenied: () => void }) {
  const [job, setJob] = useState<any>(null);
  const [apps, setApps] = useState<any[] | null>(null);
  const [note, setNote] = useState("");
  const [show, setShow] = useState("all");
  const load = () => api(`/jobs/${jid}/applications`).then((r) => setApps(Array.isArray(r) ? r : [])).catch(onDenied);
  useEffect(() => { api(`/jobs/${jid}`).then(setJob).catch(() => {}); load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [jid]);
  async function status(id: string, s: string) { try { await api(`/applications/${id}/status`, "POST", { status: s }); load(); } catch (e) { setNote((e as Error).message); } }
  async function hire(a: any) {
    if (!confirm(`Choose ${a.applicant.full_name || a.applicant.username}? ${hireText}`)) return;
    try { const r = await api(`/applications/${a.id}/hire`, "POST"); setNote(r.invited ? "Invitation sent. They are hired once they accept." : "Marked as hired. They have been told."); load(); }
    catch (e) { setNote((e as Error).message); }
  }
  if (!apps) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  const count = (s: string) => apps.filter((a) => a.status === s).length;
  const shown = show === "all" ? apps : apps.filter((a) => a.status === show);
  return (
    <div className="wide">
      <h1>{job?.title || "Applicants"}</h1>
      <p><a href={back.href}>{back.label}</a></p>
      <div className="chips" role="tablist" aria-label="Show">
        {[["all", `All (${apps.length})`], ["new", `New (${count("new")})`], ["shortlisted", `Shortlisted (${count("shortlisted")})`], ["hired", `Hired (${count("hired")})`], ["rejected", `Not selected (${count("rejected")})`]].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={show === k} className={`chip ${show === k ? "on" : ""}`} onClick={() => setShow(k)}>{l}</button>))}
      </div>
      <p role="status">{note}</p>
      {apps.length === 0 && <div className="empty"><h2>No one has applied yet</h2><p>Share the job link, or look through CVs on the feed and message people directly.</p><a className="bt" href="/?mode=cv">Browse CVs</a></div>}
      {apps.length > 0 && shown.length === 0 && <p className="muted">Nobody in this group.</p>}
      {shown.map((a) => {
        const p = a.applicant, cv = p.cv || { experience: [], education: [] };
        return (
          <div className="card" key={a.id} style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", gap: ".8rem", alignItems: "center" }}>
              {p.photo ? <img src={p.photo} alt="" width={64} height={64} style={{ borderRadius: "50%", objectFit: "cover" }} /> : <span className="av-s" aria-hidden="true">{(p.full_name || p.username || "?")[0].toUpperCase()}</span>}
              <div><h2 style={{ margin: 0 }}>{p.full_name || p.username}</h2><span className="muted">{p.headline}</span></div>
            </div>
            <p><span className="badge">{a.status === "new" ? "New" : APP_STATUS[a.status]}</span> {p.location && <span className="muted">{p.location}</span>}</p>
            {p.skills && <p>Skills: {p.skills}</p>}
            {p.bio && <p>{p.bio}</p>}
            {(p.phone || p.email) ? <p>Contact: {p.phone && <a href={`tel:${p.phone}`}>{p.phone}</a>}{p.phone && p.email ? " | " : ""}{p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}</p> : <p className="muted">This person did not share contact details. Use Message.</p>}
            {a.message && <p><strong>Message:</strong> {a.message}</p>}
            {cv.experience.length > 0 && <><h3>Experience</h3>{cv.experience.map((x: any, i: number) => <p key={i}><strong>{x.role}</strong>, {x.company} ({x.period})<br />{x.details}</p>)}</>}
            {cv.education.length > 0 && <><h3>Education</h3>{cv.education.map((x: any, i: number) => <p key={i}><strong>{x.qualification}</strong>, {x.school} ({x.period})</p>)}</>}
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
              <a className="bt ghost sm" href={`/u/${p.username}`}>View page</a>
              {a.status !== "hired" && <>
                <button type="button" className="bt sm" onClick={() => status(a.id, "shortlisted")}>Shortlist</button>
                <button type="button" className="bt gold sm" onClick={() => hire(a)}>Choose this person</button>
                <button type="button" className="bt ghost sm" onClick={() => status(a.id, "rejected")}>Not selected</button>
              </>}
            </div>
          </div>);
      })}
    </div>
  );
}
