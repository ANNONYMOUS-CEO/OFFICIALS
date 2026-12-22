"use client";
import BackLink from "../../../../components/BackLink";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";

export default function CompanyLinks() {
  const params = useParams() as { id: string };
  const id = params.id; const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [f, setF] = useState({ username: "", type: "member", label: "", org: "" }); const [edit, setEdit] = useState<any>(null);
  const load = () => api(`/companies/${id}/links`).then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace(`/login?next=/company/${id}/links`); return; } } catch { /* storage blocked */ } load(); /* eslint-disable-next-line */ }, [id]);
  async function invite() { setErr(""); setOk(""); try { await api(`/companies/${id}/links`, "POST", { ...f, username: f.username.trim().replace(/^@/, "") }); setOk("Invitation sent"); setF({ ...f, username: "", label: "", org: "" }); load(); } catch (e) { setErr((e as Error).message); } }
  async function save() { try { await api(`/companies/${id}/links/${edit.id}`, "PUT", { label: edit.label, org: edit.org, dues: edit.dues, dues_until: edit.dues_until || null }); setEdit(null); load(); } catch (e) { setErr((e as Error).message); } }
  async function remove(l: any) { if (!confirm(`Remove ${l.username}?`)) return; try { await api(`/companies/${id}/links/${l.id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 100 }} /></div>;
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><BackLink href={`/company/${id}`}>← Company</BackLink></p>
      <h1>Members and partners</h1>
      <p className="muted">Invite people outside your staff. They get their own account that only shows what you share with them: notices (tick the box when you post in the hub) and documents (choose “Members only” or “Partners only” in the Documents tab).</p>
      {err && <p className="err" role="alert">{err}</p>}{ok && <p className="badge" role="status">{ok}</p>}
      <div className="card">
        <label>Their username<input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></label>
        <label>They are a<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="member">Member (belongs to our organisation)</option><option value="partner">Partner (supplier, contractor or client)</option></select></label>
        <label>{f.type === "member" ? "Tier (optional, like Gold)" : "Role (optional, like Supplier)"}<input value={f.label} maxLength={40} onChange={(e) => setF({ ...f, label: e.target.value })} /></label>
        {f.type === "partner" && <label>Their firm<input value={f.org} maxLength={100} onChange={(e) => setF({ ...f, org: e.target.value })} /></label>}
        <button type="button" className="bt" style={{ marginTop: ".6rem" }} disabled={f.username.trim().length < 3} onClick={invite}>Send invitation</button>
      </div>
      {edit && <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>{edit.username}</h2>
        <label>{edit.type === "member" ? "Tier" : "Role"}<input value={edit.label} maxLength={40} onChange={(e) => setEdit({ ...edit, label: e.target.value })} /></label>
        {edit.type === "partner" && <label>Their firm<input value={edit.org} maxLength={100} onChange={(e) => setEdit({ ...edit, org: e.target.value })} /></label>}
        {edit.type === "member" && <><label>Dues<select value={edit.dues} onChange={(e) => setEdit({ ...edit, dues: e.target.value })}><option value="none">Not applicable</option><option value="paid">Paid</option><option value="owing">Owing</option></select></label>
          <label>Paid up until<input type="date" value={edit.dues_until || ""} onChange={(e) => setEdit({ ...edit, dues_until: e.target.value })} /></label></>}
        <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" onClick={save}>Save</button><button type="button" className="bt ghost" onClick={() => setEdit(null)}>Cancel</button></div>
      </div>}
      {rows.map((l) => (
        <div className="card" key={l.id} style={{ marginTop: ".7rem" }}>
          <p style={{ margin: 0 }}><b>@{l.username}</b> <span className="badge">{l.type === "member" ? "Member" : "Partner"}</span> <span className="badge">{l.status === "invited" ? "Waiting for reply" : "Active"}</span></p>
          <p className="muted" style={{ margin: ".2rem 0" }}>{[l.number, l.label, l.org, l.type === "member" && l.status === "active" && `dues: ${l.dues}`].filter(Boolean).join(" · ")}</p>
          <div style={{ display: "flex", gap: ".4rem" }}><button type="button" className="bt ghost sm" onClick={() => setEdit({ ...l })}>Edit</button><button type="button" className="bt ghost sm" onClick={() => remove(l)}>Remove</button></div>
        </div>))}
    </div>
  );
}
