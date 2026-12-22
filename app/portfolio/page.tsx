"use client";
import VoiceBar from "../../components/VoiceBar";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { fileToDataUrl } from "../../lib/img";

const blank = { title: "", text: "", year: "", link: "", images: [] as string[], public: true };
export default function Portfolio() {
  const [rows, setRows] = useState<any[] | null>(null); const [f, setF] = useState<(typeof blank & { id?: string }) | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [me, setMe] = useState("");
  const load = () => api("/me/portfolio").then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/portfolio"); return; } } catch { /* storage blocked */ }
    load(); api("/me").then((r) => setMe(r?.username || "")).catch(() => undefined);
  }, []);
  async function add(file?: File) { if (!file || !f) return; try { setF({ ...f, images: [...f.images, await fileToDataUrl(file, 1000)] }); setErr(""); } catch (e) { setErr((e as Error).message); } }
  async function save() {
    if (!f) return; setBusy(true); setErr("");
    try { const { id, ...body } = f; if (id) await api(`/me/portfolio/${id}`, "PUT", body); else await api("/me/portfolio", "POST", body); setF(null); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function del(p: any) { if (!confirm(`Delete "${p.title}"?`)) return; try { await api(`/me/portfolio/${p.id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div className="wide">
      <h1>My portfolio</h1>
      <p className="muted">Show your best work on your public page{me && <> (<a href={`/u/${me}`}>see it</a>)</>}. Add up to 20 pieces, each with up to 3 pictures.</p>
      {err && <p className="err" role="alert">{err}</p>}
      {!f && <button type="button" className="bt" onClick={() => setF({ ...blank })}>Add a piece</button>}
      {f && (
        <div className="card" style={{ margin: ".8rem 0" }}>
          <label>Title<input value={f.title} maxLength={100} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
          <label>About this work<textarea rows={4} maxLength={800} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /><VoiceBar value={f.text} onChange={(v) => { setF({ ...f, text: v }); }} showResult={false} /></label>
          <label>Year<input value={f.year} maxLength={4} onChange={(e) => setF({ ...f, year: e.target.value })} /></label>
          <label>Link (https, optional)<input value={f.link} maxLength={300} onChange={(e) => setF({ ...f, link: e.target.value })} /></label>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", margin: ".5rem 0" }}>{f.images.map((s, i) => <span key={i}><img src={s} alt={`Picture ${i + 1}`} height={70} style={{ borderRadius: 8 }} /><br /><button type="button" className="link" onClick={() => setF({ ...f, images: f.images.filter((_, j) => j !== i) })}>Remove</button></span>)}</div>
          {f.images.length < 3 && <label>Add a picture<input type="file" accept="image/png,image/jpeg" onChange={(e) => { add(e.target.files?.[0]); e.target.value = ""; }} /></label>}
          <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={f.public} onChange={(e) => setF({ ...f, public: e.target.checked })} />Show on my public page</label>
          <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" disabled={busy || f.title.trim().length < 2} onClick={save}>Save</button><button type="button" className="bt ghost" onClick={() => setF(null)}>Cancel</button></div>
        </div>)}
      {!rows.length && !f && <p className="muted">Nothing here yet. Add a website you built, a design, a project or a job you are proud of.</p>}
      {rows.map((p) => (
        <div className="card" key={p.id} style={{ marginTop: ".7rem" }}>
          <p style={{ margin: 0 }}><b>{p.title}</b>{p.year && <span className="muted"> · {p.year}</span>} {!p.public && <span className="badge">Hidden</span>}</p>
          {p.images?.length > 0 && <div style={{ display: "flex", gap: ".3rem", margin: ".4rem 0" }}>{p.images.map((s: string, i: number) => <img key={i} src={s} alt="" height={60} style={{ borderRadius: 8 }} />)}</div>}
          <div style={{ display: "flex", gap: ".4rem" }}><button type="button" className="bt ghost sm" onClick={() => setF({ id: p.id, title: p.title, text: p.text, year: p.year, link: p.link, images: p.images, public: p.public })}>Edit</button><button type="button" className="bt ghost sm" onClick={() => del(p)}>Delete</button></div>
        </div>))}
    </div>
  );
}
