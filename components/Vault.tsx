"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { KINDS, STATUS, VIS, kindName, openData, readDoc } from "../lib/vault";

type Doc = { id: string; title: string; kind: string; visibility: string; number: string; issued: string | null; expires: string | null; status: string; days_left: number | null; has_file: boolean; file_type: string | null };
const blank = { title: "", kind: "cac_certificate", visibility: "private", number: "", issued: "", expires: "", file: null as string | null };

export default function Vault({ cid }: { cid: string }) {
  const [rows, setRows] = useState<Doc[] | null>(null); const [can, setCan] = useState(false);
  const [form, setForm] = useState<(typeof blank & { id?: string }) | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const load = () => api(`/companies/${cid}/vault`).then((r) => { setRows(Array.isArray(r?.items) ? r.items : []); setCan(!!r?.can_edit); }).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [cid]);
  async function open(d: Doc) { try { const r = await api(`/companies/${cid}/vault/${d.id}`); if (r.file) openData(r.file); else setErr("No file was uploaded for this document"); } catch (e) { setErr((e as Error).message); } }
  async function save() {
    if (!form) return; setBusy(true); setErr("");
    try {
      const body = { title: form.title, kind: form.kind, visibility: form.visibility, number: form.number, issued: form.issued || null, expires: form.expires || null, file: form.file };
      if (form.id) await api(`/companies/${cid}/vault/${form.id}`, "PUT", body); else await api(`/companies/${cid}/vault`, "POST", body);
      setForm(null); load();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function del(d: Doc) { if (!confirm(`Delete "${d.title}"?`)) return; try { await api(`/companies/${cid}/vault/${d.id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  if (!rows) return <div className="skel" style={{ height: 100 }} />;
  const warn = rows.filter((d) => d.status === "soon" || d.status === "expired");
  return (
    <div>
      {warn.length > 0 && <div className="card" role="status" style={{ borderColor: "#c99a2e", marginBottom: ".8rem" }}>
        <b>Needs attention</b>{warn.map((d) => <p key={d.id} style={{ margin: ".3rem 0" }}>{d.title}: {d.status === "expired" ? "expired" : `expires in ${d.days_left} day${d.days_left === 1 ? "" : "s"}`}</p>)}</div>}
      {err && <p className="err" role="alert">{err}</p>}
      {can && !form && <button type="button" className="bt" onClick={() => setForm({ ...blank })}>Add document</button>}
      {form && (
        <div className="card" style={{ margin: ".8rem 0" }}>
          <label>Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={120} /></label>
          <label>Type<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{KINDS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label>Number (RC, TIN, licence)<input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} maxLength={60} /></label>
          <label>Date issued<input type="date" value={form.issued} onChange={(e) => setForm({ ...form, issued: e.target.value })} /></label>
          <label>Expiry date (we remind you 30 days before)<input type="date" value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} /></label>
          <label>Who can see it<select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>{VIS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label>File (PDF, JPEG or PNG){form.id && " - leave empty to keep the old one"}<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setForm({ ...form, file: await readDoc(f) }); setErr(""); } catch (x) { setErr((x as Error).message); } }} /></label>
          {form.file && <p className="badge">File ready</p>}
          <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" disabled={busy || form.title.trim().length < 2} onClick={save}>Save document</button><button type="button" className="bt ghost" onClick={() => setForm(null)}>Cancel</button></div>
        </div>
      )}
      {!rows.length && <p className="muted">No documents yet. Keep your CAC certificate, tax clearance, pension, licences and contracts here, so nothing expires unnoticed.</p>}
      {rows.map((d) => (
        <div className="card" key={d.id} style={{ marginTop: ".7rem" }}>
          <p style={{ margin: 0 }}><b>{d.title}</b> <span className="badge" style={d.status === "expired" ? { background: "#f6d6d6", color: "#8a1c1c" } : d.status === "soon" ? { background: "#f7e6bd" } : undefined}>{STATUS[d.status]}</span></p>
          <p className="muted" style={{ margin: ".2rem 0" }}>{kindName(d.kind)}{d.number && ` · ${d.number}`}{d.expires && ` · expires ${d.expires}`} · {VIS.find((v) => v[0] === d.visibility)?.[1]}</p>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            {d.has_file && <button type="button" className="bt ghost sm" onClick={() => open(d)}>Open</button>}
            {can && <><button type="button" className="bt ghost sm" onClick={() => setForm({ id: d.id, title: d.title, kind: d.kind, visibility: d.visibility, number: d.number, issued: d.issued || "", expires: d.expires || "", file: null })}>Edit</button>
              <button type="button" className="bt ghost sm" onClick={() => del(d)}>Delete</button></>}
          </div>
        </div>
      ))}
    </div>
  );
}
