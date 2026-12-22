"use client";
import { utc } from "../../../lib/time";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { kindName, openData } from "../../../lib/vault";

const DUES: Record<string, string> = { none: "Not applicable", paid: "Paid", owing: "Owing" };
export default function LinkHome() {
  const params = useParams() as { lid: string };
  const lid = params.lid; const [h, setH] = useState<any>(null); const [err, setErr] = useState("");
  const load = () => api(`/links/${lid}/home`).then(setH).catch((e) => setErr(e.message));
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace(`/login?next=/link/${lid}`); return; } } catch { /* storage blocked */ } load(); /* eslint-disable-next-line */ }, [lid]);
  async function read(p: any) { try { await api(`/links/${lid}/posts/${p.id}/read`, "POST"); load(); } catch (e) { setErr((e as Error).message); } }
  async function open(d: any) { try { const r = await api(`/links/${lid}/docs/${d.id}`); if (r.file) openData(r.file); } catch (e) { setErr((e as Error).message); } }
  if (err && !h) return <div className="wide"><p className="err" role="alert">{err}</p><a href="/links">Back to invitations</a></div>;
  if (!h) return <div className="wide"><div className="skel" style={{ height: 140 }} /></div>;
  const member = h.type === "member";
  return (
    <div className="wide">
      <div style={{ display: "flex", gap: ".8rem", alignItems: "center" }}>
        {h.logo && <img src={h.logo} alt="" width={56} height={56} style={{ objectFit: "contain" }} />}
        <div><h1 style={{ margin: 0 }}>{h.company_name}</h1><p className="muted" style={{ margin: 0 }}>{member ? "Member" : "Partner"} space{h.tagline && ` · ${h.tagline}`}</p></div>
      </div>
      <section className="card" style={{ marginTop: ".8rem" }}>
        <p style={{ margin: 0 }}><b>{member ? "Member" : "Partner"} number:</b> {h.number}</p>
        {h.label && <p style={{ margin: ".2rem 0" }}><b>{member ? "Tier" : "Role"}:</b> {h.label}</p>}
        {!member && h.org && <p style={{ margin: ".2rem 0" }}><b>Your firm:</b> {h.org}</p>}
        {member && <p style={{ margin: ".2rem 0" }}><b>Dues:</b> {DUES[h.dues]}{h.dues_until && ` · until ${h.dues_until}`}</p>}
        {h.company_slug && <p style={{ margin: ".2rem 0" }}><a href={`/c/${h.company_slug}`}>View company page</a></p>}
        {(h.phone || h.email) && <p className="muted" style={{ margin: ".2rem 0" }}>{[h.phone, h.email].filter(Boolean).join(" · ")}</p>}
      </section>
      {err && <p className="err" role="alert">{err}</p>}
      <h2>Notices</h2>
      {!h.posts.length && <p className="muted">No notices yet.</p>}
      {h.posts.map((p: any) => (
        <div className="card" key={p.id} style={{ marginTop: ".6rem", borderLeft: !p.read ? "4px solid #c99a2e" : undefined }}>
          <p style={{ margin: 0 }}><b>{p.title}</b> <span className="muted">{utc(p.created).toLocaleDateString()}</span></p>
          <p style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>
          {!p.read ? <button type="button" className="bt sm" onClick={() => read(p)}>Mark as read</button> : <span className="badge">Read</span>}
        </div>))}
      <h2>Documents shared with you</h2>
      {!h.docs.length && <p className="muted">Nothing shared yet.</p>}
      {h.docs.map((d: any) => <p key={d.id}><b>{d.title}</b> <span className="muted">{kindName(d.kind)}</span> {d.has_file && <button type="button" className="link" onClick={() => open(d)}>Open</button>}</p>)}
    </div>
  );
}
