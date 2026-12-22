"use client";
import BackLink from "../../../../components/BackLink";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";

type S = { username: string; name: string; photo: string | null; position: string; department: string; manager: string | null; joined: string; staff_no: string; role: string; card?: string | null; card_expires?: string | null };
const CARD: Record<string, string> = { active: "Card active", expired: "Card expired", revoked: "Card revoked" };

export default function Staff() {
  const params = useParams() as { id: string };
  const id = params.id;
  const [rows, setRows] = useState<S[] | null>(null); const [can, setCan] = useState(false); const [company, setCompany] = useState("");
  const [tab, setTab] = useState<"list" | "chart">("list"); const [edit, setEdit] = useState<S | null>(null);
  const [form, setForm] = useState({ position: "", department: "", manager: "", joined: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [q, setQ] = useState("");
  const load = () => api(`/companies/${id}/staff`).then((r) => { setRows(Array.isArray(r?.items) ? r.items : []); setCan(!!r?.can_edit); setCompany(r?.company || ""); }).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace(`/login?next=/company/${id}/staff`); return; } } catch { /* storage blocked */ }
    load(); // eslint-disable-next-line
  }, [id]);
  function startEdit(s: S) { setEdit(s); setForm({ position: s.position, department: s.department, manager: s.manager || "", joined: s.joined || "" }); }
  async function save() {
    if (!edit) return; setBusy(true); setErr("");
    try { await api(`/companies/${id}/staff/${edit.username}`, "PUT", { position: form.position, department: form.department, manager: form.manager || null, joined: form.joined || null }); setEdit(null); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const person = (x: { name: string; position: string; staff_no: string; expires: string; token: string; photo?: string | null }) => ({ name: x.name, title: x.position, staff_id: x.staff_no, expiry: x.expires, url: `${location.origin}/v/${x.token}`, photo: x.photo });
  function toEditor(list: any[]) { try { sessionStorage.setItem("officials_cards", JSON.stringify(list.map(person))); } catch { setErr("Your browser blocked storage, so the card cannot be opened"); return; } location.href = `/studio/editor?space=${encodeURIComponent("company:" + id)}&tpl=idcard&people=1`; }
  async function card(s: S) { setErr(""); try { const k = await api(`/companies/${id}/staff/${s.username}/card`, "POST", {}); toEditor([{ ...k, expires: k.expires, token: k.token, position: k.position || s.position }]); } catch (e) { setErr((e as Error).message); } }
  async function bulk() { setErr(""); try { const r = await api(`/companies/${id}/cards/bulk`, "POST"); toEditor(Array.isArray(r?.items) ? r.items : []); } catch (e) { setErr((e as Error).message); } }
  async function revoke(s: S) { if (!confirm(`Cancel ${s.name}'s ID card? Scanning it will say it is no longer valid.`)) return; try { await api(`/companies/${id}/staff/${s.username}/card/revoke`, "POST"); load(); } catch (e) { setErr((e as Error).message); } }

  if (!rows) return <div className="wide"><div className="skel" style={{ height: 140 }} /></div>;
  const shown = rows.filter((s) => !q.trim() || [s.name, s.username, s.position, s.department, s.staff_no].join(" ").toLowerCase().includes(q.toLowerCase()));
  const nameOf = (u: string | null) => rows.find((r) => r.username === u)?.name || u;
  // org chart: people with no (known) manager are at the top
  const by: Record<string, S[]> = {}; const known = new Set(rows.map((r) => r.username));
  rows.forEach((r) => { const k = r.manager && known.has(r.manager) ? r.manager : ""; (by[k] = by[k] || []).push(r); });
  const Node = ({ s, depth }: { s: S; depth: number }) => (
    <div style={{ marginLeft: depth ? 18 : 0, borderLeft: depth ? "2px solid #c9d6d1" : "none", paddingLeft: depth ? 10 : 0 }}>
      <div className="card" style={{ margin: ".4rem 0", padding: ".5rem .8rem" }}><b>{s.name}</b><br /><span className="muted">{[s.position, s.department].filter(Boolean).join(" · ") || "No position yet"}</span></div>
      {(by[s.username] || []).map((c) => <Node key={c.username} s={c} depth={depth + 1} />)}
    </div>);
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><BackLink href={`/company/${id}`}>← {company}</BackLink></p>
      <h1>Staff</h1>
      <div role="tablist" style={{ display: "flex", gap: ".4rem", margin: ".6rem 0" }}>
        {(["list", "chart"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => setTab(t)}>{t === "list" ? "Directory" : "Org chart"}</button>)}
        {can && <button type="button" className="bt ghost sm" style={{ margin: 0 }} onClick={bulk}>ID cards for everyone</button>}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {tab === "list" && <>
        <input aria-label="Search staff" placeholder="Search name, position, department or staff number" value={q} onChange={(e) => setQ(e.target.value)} />
        {edit && (
          <div className="card" style={{ margin: ".8rem 0" }}>
            <h2 style={{ marginTop: 0 }}>{edit.name}</h2>
            <label>Position<input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} maxLength={80} /></label>
            <label>Department<input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} maxLength={80} /></label>
            <label>Reports to<select value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })}><option value="">Nobody (top of the chart)</option>{rows.filter((r) => r.username !== edit.username).map((r) => <option key={r.username} value={r.username}>{r.name}</option>)}</select></label>
            <label>Start date<input type="date" value={form.joined} onChange={(e) => setForm({ ...form, joined: e.target.value })} /></label>
            <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" disabled={busy} onClick={save}>Save</button><button type="button" className="bt ghost" onClick={() => setEdit(null)}>Cancel</button></div>
          </div>)}
        {!shown.length && <p className="muted">No one found.</p>}
        {shown.map((s) => (
          <div className="card" key={s.username} style={{ marginTop: ".7rem", display: "flex", gap: ".8rem" }}>
            {s.photo ? <img src={s.photo} alt="" width={52} height={52} style={{ borderRadius: "50%", objectFit: "cover" }} /> : <div className="skel" style={{ width: 52, height: 52, borderRadius: "50%" }} />}
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0 }}><b>{s.name}</b> <span className="muted">@{s.username}</span></p>
              <p className="muted" style={{ margin: ".15rem 0" }}>{[s.position, s.department].filter(Boolean).join(" · ") || "No position yet"} · {s.staff_no}{s.manager && ` · reports to ${nameOf(s.manager)}`}</p>
              {can && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
                {s.card && <span className="badge">{CARD[s.card]}</span>}
                <button type="button" className="bt ghost sm" onClick={() => startEdit(s)}>Edit</button>
                <button type="button" className="bt ghost sm" onClick={() => card(s)}>{s.card === "active" ? "New ID card" : "Make ID card"}</button>
                {s.card === "active" && <button type="button" className="bt ghost sm" onClick={() => revoke(s)}>Cancel card</button>}
              </div>}
            </div>
          </div>))}
      </>}
      {tab === "chart" && <div>{(by[""] || []).map((s) => <Node key={s.username} s={s} depth={0} />)}</div>}
    </div>
  );
}
