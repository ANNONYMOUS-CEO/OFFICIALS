"use client";
import { utc } from "../lib/time";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Row = { id: string; when?: string | null; text: string; status: string; at: string; customer: string | null };
const NEXT: Record<string, [string, string][]> = { pending: [["accepted", "Accept"], ["declined", "Decline"]], accepted: [["done", "Mark as done"]] };

/** The business owner's inbox of work requests. */
export default function BusinessRequests({ slug }: { slug: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const load = () => api(`/businesses/${slug}/requests`).then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setRows([]); setErr(e.message); });
  useEffect(() => { load(); }, [slug]);
  async function set(id: string, status: string) {
    try { await api(`/requests/${id}/status`, "PUT", { status }); setErr(""); load(); } catch (e) { setErr((e as Error).message); }
  }
  if (!rows) return null;
  return (
    <section aria-label="Work requests" className="card" style={{ marginTop: "1rem" }}>
      <h2 style={{ marginTop: 0 }}>Work requests</h2>
      <p className="muted" style={{ marginTop: 0 }}>When you mark a job as done, the customer's review is marked “verified job”.</p>
      {err && <p className="err" role="alert">{err}</p>}
      {!rows.length && <p className="muted">No requests yet.</p>}
      {rows.map((r) => (
        <div key={r.id} style={{ borderTop: "1px solid var(--line)", padding: ".7rem 0" }}>
          <p style={{ margin: 0 }}><b>{r.customer}</b> <span className="badge">{r.status}</span> <span className="muted">{utc(r.at).toLocaleDateString()}</span>{r.when && <span className="badge">Wanted {r.when}</span>}</p>
          <p style={{ margin: ".3rem 0", whiteSpace: "pre-wrap" }}>{r.text}</p>
          {(NEXT[r.status] || []).map(([s, label]) => <button type="button" key={s} className={s === "declined" ? "bt ghost sm" : "bt sm"} style={{ marginRight: ".4rem" }} onClick={() => set(r.id, s)}>{label}</button>)}
        </div>
      ))}
    </section>
  );
}
