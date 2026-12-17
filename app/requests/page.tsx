"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import RequestDocs from "../../components/RequestDocs";

type Row = { id: string; when?: string | null; slug: string; business: string; text: string; status: string; at: string };
const LABEL: Record<string, string> = { pending: "Waiting", accepted: "Accepted", declined: "Declined", done: "Done", cancelled: "Cancelled" };

export default function Requests() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const load = () => api("/requests/mine").then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => location.replace("/login?next=/requests"));
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/requests"); return; } } catch { /* storage blocked */ }
    load();
  }, []);
  async function cancel(id: string) {
    try { await api(`/requests/${id}/status`, "PUT", { status: "cancelled" }); load(); } catch (e) { setErr((e as Error).message); }
  }
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div className="wide">
      <h1>My requests</h1>
      <p className="muted">Work you asked businesses to do. When a job is done, you can leave a review marked “verified job”.</p>
      {err && <p className="err" role="alert">{err}</p>}
      {!rows.length && <p className="muted">You have not asked any business for work yet.</p>}
      {rows.map((r) => (
        <div className="card" key={r.id} style={{ marginBottom: ".8rem" }}>
          <p style={{ margin: 0 }}><a href={`/b/${r.slug}`}><b>{r.business}</b></a> <span className="badge">{LABEL[r.status] || r.status}</span></p>
          <p style={{ margin: ".4rem 0", whiteSpace: "pre-wrap" }}>{r.text}{r.when && <span className="badge">Wanted {r.when}</span>}</p>
          <RequestDocs rid={r.id} />
          {r.status === "done" && <a className="bt sm" href={`/b/${r.slug}#reviews`}>Leave a review</a>}
          {(r.status === "pending" || r.status === "accepted") && <button type="button" className="bt ghost sm" onClick={() => cancel(r.id)}>Cancel request</button>}
        </div>
      ))}
    </div>
  );
}
