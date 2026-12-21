"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

type Q = { id: string; about: string; name: string; contact: string; text: string; read: boolean; created: string };

export default function Enquiries() {
  const [d, setD] = useState<{ items: Q[]; warning: string } | null>(null); const [err, setErr] = useState("");
  const load = () => api("/me/enquiries").then(setD).catch((e) => { try { if (!localStorage.getItem("token")) { location.replace("/login?next=/enquiries"); return; } } catch { /* blocked */ } setErr((e as Error).message); });
  useEffect(() => { load(); }, []);
  async function mark(id: string) { try { await api(`/me/enquiries/${id}/read`, "POST"); load(); } catch (e) { setErr((e as Error).message); } }
  async function del(id: string) { if (!confirm("Delete this enquiry?")) return; try { await api(`/me/enquiries/${id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  if (!d && !err) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div className="wide">
      <h1>Enquiries</h1>
      <p className="muted">Messages from people who wrote to you without an account.</p>
      {d && <p className="safety" role="note"><b>Stay careful.</b> {d.warning}</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {d && !d.items.length && <p className="muted">No enquiries yet.</p>}
      {d?.items.map((q) => (
        <div className="card" key={q.id} style={{ marginBottom: ".6rem", opacity: q.read ? 0.75 : 1 }}>
          <b>{q.name}</b> {!q.read && <span className="badge">new</span>} <span className="muted">about {q.about}</span>
          <p style={{ margin: ".3rem 0" }}>{q.text}</p>
          <p style={{ margin: ".3rem 0" }}>Reach them on <a href={q.contact.includes("@") ? `mailto:${q.contact}` : `tel:${q.contact}`}>{q.contact}</a></p>
          <button type="button" className="bt ghost sm" onClick={() => mark(q.id)} disabled={q.read}>Mark as read</button>{" "}
          <button type="button" className="bt ghost sm" onClick={() => del(q.id)}>Delete</button>
        </div>
      ))}
    </div>
  );
}
