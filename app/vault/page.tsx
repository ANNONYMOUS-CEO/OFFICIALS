"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { PERSONAL_KINDS, STATUS, openData, readDoc } from "../../lib/vault";

const blank = { title: "", kind: "certificate", issued: "", expires: "", file: null as string | null };
export default function MyVault() {
  const [rows, setRows] = useState<any[] | null>(null); const [f, setF] = useState<(typeof blank & { id?: string }) | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const load = () => api("/me/vault").then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace("/login?next=/vault"); return; } } catch { /* storage blocked */ } load(); }, []);
  async function open(d: any) { try { const r = await api(`/me/vault/${d.id}`); if (r.file) openData(r.file); } catch (e) { setErr((e as Error).message); } }
  async function save() {
    if (!f) return; setBusy(true); setErr("");
    try { const { id, ...b } = f; const body = { ...b, issued: b.issued || null, expires: b.expires || null }; if (id) await api(`/me/vault/${id}`, "PUT", body); else await api("/me/vault", "POST", body); setF(null); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function del(d: any) { if (!confirm(`Delete "${d.title}"?`)) return; try { await api(`/me/vault/${d.id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  const warn = rows.filter((d) => d.status === "soon" || d.status === "expired");
  return (
    <div className="wide">
      <h1>My vault</h1>
      <p className="muted">Keep your certificates, degree, reference letters and licences in one private place. Only you can see them. Add an expiry date and we remind you before it runs out.</p>
      {warn.length > 0 && <div className="card" role="status" style={{ borderColor: "#c99a2e" }}><b>Needs attention</b>{warn.map((d) => <p key={d.id} style={{ margin: ".3rem 0" }}>{d.title}: {d.status === "expired" ? "expired" : `expires in ${d.days_left} day${d.days_left === 1 ? "" : "s"}`}</p>)}</div>}
      {err && <p className="err" role="alert">{err}</p>}
      {!f && <button type="button" className="bt" style={{ marginTop: ".6rem" }} onClick={() => setF({ ...blank })}>Add document</button>}
      {f && (
        <div className="card" style={{ margin: ".8rem 0" }}>
          <label>Title<input value={f.title} maxLength={120} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
          <label>Type<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{PERSONAL_KINDS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label>Date issued<input type="date" value={f.issued} onChange={(e) => setF({ ...f, issued: e.target.value })} /></label>
          <label>Expiry date (optional)<input type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} /></label>
          <label>File (PDF, JPEG or PNG){f.id && " - leave empty to keep the old one"}<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={async (e) => { const x = e.target.files?.[0]; if (!x) return; try { setF({ ...f, file: await readDoc(x) }); setErr(""); } catch (z) { setErr((z as Error).message); } }} /></label>
          {f.file && <p className="badge">File ready</p>}
          <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" disabled={busy || f.title.trim().length < 2} onClick={save}>Save document</button><button type="button" className="bt ghost" onClick={() => setF(null)}>Cancel</button></div>
        </div>)}
      {!rows.length && !f && <p className="muted">Your vault is empty.</p>}
      {rows.map((d) => (
        <div className="card" key={d.id} style={{ marginTop: ".7rem" }}>
          <p style={{ margin: 0 }}><b>{d.title}</b> <span className="badge">{STATUS[d.status]}</span></p>
          <p className="muted" style={{ margin: ".2rem 0" }}>{PERSONAL_KINDS.find((k) => k[0] === d.kind)?.[1]}{d.expires && ` · expires ${d.expires}`}</p>
          <div style={{ display: "flex", gap: ".4rem" }}>{d.has_file && <button type="button" className="bt ghost sm" onClick={() => open(d)}>Open</button>}
            <button type="button" className="bt ghost sm" onClick={() => setF({ id: d.id, title: d.title, kind: d.kind, issued: d.issued || "", expires: d.expires || "", file: null })}>Edit</button><button type="button" className="bt ghost sm" onClick={() => del(d)}>Delete</button></div>
        </div>))}
    </div>
  );
}
