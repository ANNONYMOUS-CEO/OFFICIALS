"use client";
import VoiceBar from "../../../components/VoiceBar";
import { useParams } from "next/navigation";
import VerifiedBadge from "../../../components/VerifiedBadge";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import ReportButton from "../../../components/ReportButton";
import { typeLabel } from "../../../lib/jobs";

export default function JobPage() {
  const params = useParams() as { id: string };
  const [j, setJ] = useState<any>(null);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState("");
  const [share, setShare] = useState(true);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    api(`/jobs/${params.id}`).then(setJ).catch((e) => setError(e.message));
    try { setSignedIn(!!localStorage.getItem("token")); } catch { /* storage blocked */ }
  }, [params.id]);
  if (error) return <p>{error}</p>;
  if (!j) return <p>Loading job</p>;

  async function apply(e: React.FormEvent) {
    e.preventDefault(); setNote("");
    try { await api(`/jobs/${params.id}/apply`, "POST", { message, share_contact: share }); setDone(true); }
    catch (err) { const m = (err as Error).message; setNote(m === "Log in again" ? "Log in again, then apply" : m); }
  }
  return (
    <div className="wide">
      <div className="card">
        <span className="kind job">{typeLabel(j.type)}</span>
        <h1 style={{ marginTop: ".3rem" }}>{j.title}</h1>
        <p><strong>{j.page ? <a href={j.page}>{j.company_name}</a> : j.company_name}</strong><VerifiedBadge on={j.company_verified} /><br /><span className="muted">{[j.city, j.state].filter(Boolean).join(", ")}{j.pay && ` | ${j.pay}`}</span></p>
        <h2>About the job</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{j.description}</p>
      </div>
      <div className="card" style={{ marginTop: ".8rem" }}>
        {j.mine ? <p><a className="bt" href={`/jobs/mine/${params.id}`}>See applicants</a> <span className="muted">This is your job.</span></p>
          : j.status !== "open" ? <p><span className="badge">This job is closed</span></p>
          : done || j.applied ? <p><strong>Your application was sent.</strong> <a href="/applications">See your applications</a></p>
          : !signedIn ? <p><a className="bt" href={`/login?next=/jobs/${params.id}`}>Log in to apply</a> <a className="bt ghost" href="/register">Create free account</a></p>
          : (
            <form onSubmit={apply}>
              <h2 style={{ marginTop: 0 }}>Apply for this job</h2>
              {j.has_cv ? <p className="muted">They will see your name, photo, headline, skills and your CV as it is now. <a href="/cv">Check your CV</a></p>
                : <p className="err" style={{ margin: 0 }}>You have no CV yet. Applications with a CV are chosen far more often. <a href="/cv">Build your CV first</a> (it takes a few minutes), or apply without one.</p>}
              <label>Message (optional)<textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Say why you are a good fit" /><VoiceBar value={message} onChange={(v) => { setMessage(v); }} showResult={false} /></label>
              <label><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />Share my phone number and email</label>
              <button className="bt">Send application</button>
            </form>
          )}
        <p role="alert">{note}</p>
      </div>
      <p style={{ marginTop: ".8rem" }}><ReportButton kind="jobs" id={params.id} label="Report this job" /> <a href="/jobs" style={{ marginLeft: ".8rem" }}>More jobs</a></p>
    </div>
  );
}
