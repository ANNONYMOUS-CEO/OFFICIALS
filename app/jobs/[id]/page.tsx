"use client";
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
    <div className="card">
      <h1>{j.title}</h1>
      <p><strong>{j.company_name}</strong><VerifiedBadge on={j.company_verified} /><br /><span className="muted">{[j.city, j.state].filter(Boolean).join(", ")} | {typeLabel(j.type)}{j.pay && ` | ${j.pay}`}</span></p>
      <p style={{ whiteSpace: "pre-wrap" }}>{j.description}</p>
      {j.status !== "open" ? <p><span className="badge">This job is closed</span></p>
        : done ? <p><strong>Your application was sent.</strong> <a href="/applications">See your applications</a></p>
        : !signedIn ? <p><a className="btn" href="/">Create an account or log in to apply</a></p>
        : (
          <form onSubmit={apply}>
            <h2>Apply for this job</h2>
            <p className="muted">The company will see your name, photo, headline, about, skills, location and CV as they are now. <a href="/cv">Check your CV</a> first.</p>
            <label>Message to the company (optional)<textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
            <label><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />Share my phone number and email with this company</label>
            <button>Send application</button>
          </form>
        )}
      <p role="alert">{note}</p>
      <ReportButton kind="jobs" id={params.id} label="Report this job" />
      <nav><a href="/jobs">More jobs</a></nav>
    </div>
  );
}
