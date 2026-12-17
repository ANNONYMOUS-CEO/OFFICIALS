"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { dropSpaceCache, announceSpace } from "../../lib/spaces";

export default function Links() {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState("");
  const load = () => api("/links/mine").then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace("/login?next=/links"); return; } } catch { /* storage blocked */ } load(); }, []);
  const act = async (fn: () => Promise<any>) => { try { await fn(); setErr(""); dropSpaceCache(); announceSpace(); load(); } catch (e) { setErr((e as Error).message); } };
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 100 }} /></div>;
  const word = (t: string) => (t === "member" ? "member" : "partner");
  return (
    <div className="wide">
      <h1>Invitations</h1>
      <p className="muted">Companies can invite you as a member (club, association, cooperative) or a partner (supplier, contractor, client). When you accept, you get a separate account under Switch account. They never see your personal details.</p>
      {err && <p className="err" role="alert">{err}</p>}
      {!rows.length && <p className="muted">No invitations or memberships yet.</p>}
      {rows.map((l) => (
        <div className="card" key={l.id} style={{ marginTop: ".7rem" }}>
          <p style={{ margin: 0 }}><b>{l.company}</b> <span className="badge">{l.status === "invited" ? `Invited as ${word(l.type)}` : l.type === "member" ? "Member" : "Partner"}</span></p>
          <p className="muted" style={{ margin: ".2rem 0" }}>{[l.number, l.label, l.org].filter(Boolean).join(" · ")}</p>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            {l.status === "invited" ? <><button type="button" className="bt sm" onClick={() => act(() => api(`/links/${l.id}/respond`, "POST", { accept: true }))}>Accept</button><button type="button" className="bt ghost sm" onClick={() => act(() => api(`/links/${l.id}/respond`, "POST", { accept: false }))}>Decline</button></>
              : <><a className="bt sm" href={`/link/${l.id}`}>Open</a><button type="button" className="bt ghost sm" onClick={() => confirm(`Leave ${l.company}?`) && act(() => api(`/links/${l.id}`, "DELETE"))}>Leave</button></>}
          </div>
        </div>))}
    </div>
  );
}
