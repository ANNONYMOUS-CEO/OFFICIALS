"use client";
import VoiceBar from "../../../components/VoiceBar";
import { useState } from "react";
import { loadMine } from "../../../lib/mydetails";
import { download, loadScaled } from "../../../lib/scan";
import { projectPdf, type Photo, type Project } from "../../../lib/projectpdf";
import OutputSheet from "../../../components/OutputSheet";
const uid = () => Math.random().toString(36).slice(2, 8);
const EMPTY: Project = { name: "", client: "", place: "", start: "", end: "", value: "", status: "Completed", summary: "", scope: "", result: "", prepared: "", signer: "", role: "", accent: "#0f6b56", photos: [] };

export default function ProjectDoc() {
  const [p, setP] = useState<Project>(EMPTY); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [prev, setPrev] = useState(false); const [stage, setStage] = useState<Photo["stage"]>("after");
  const set = (x: Partial<Project>) => setP((o) => ({ ...o, ...x }));
  async function add(list: FileList | null) {
    const files = list ? Array.from(list) : []; if (!files.length) return; setErr(""); const made: Photo[] = [];
    for (const f of files) { try { made.push({ id: uid(), canvas: await loadScaled(f, 1600), caption: "", stage }); } catch { setErr(`"${f.name}" is not a picture.`); } }
    setP((o) => ({ ...o, photos: [...o.photos, ...made] }));
  }
  const upd = (id: string, x: Partial<Photo>) => setP((o) => ({ ...o, photos: o.photos.map((h) => (h.id === id ? { ...h, ...x } : h)) }));
  const del = (id: string) => setP((o) => ({ ...o, photos: o.photos.filter((h) => h.id !== id) }));
  async function make() { if (!p.name.trim()) { setErr("Give the project a name first."); return; } setErr(""); setMsg("Making PDF…"); try { download(await projectPdf(p), `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project"}.pdf`); setMsg("Done."); } catch (e) { setMsg(""); setErr((e as Error).message || "Could not make the PDF"); } }
  const T = (k: keyof Project, label: string, ph = "", max = 120) => <label>{label}<input value={p[k] as string} onChange={(e) => set({ [k]: e.target.value } as Partial<Project>)} placeholder={ph} maxLength={max} /></label>;
  return (
    <main className="wrap" style={{ maxWidth: 760 }}>
      <h1>Project documentation</h1>
      <p className="muted">Fill in the facts, add your photos with a short caption each, and get one report PDF with a cover, details, photos before, during and after, and a sign-off page. Good for tenders and clients.</p>
      <section className="card">
        {T("name", "Project name", "For example: Wuse bridge repair", 100)}{T("client", "Client", "Who it was for")}{T("place", "Location", "Town and state")}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".6rem" }}>{T("start", "Started", "March 2024", 30)}{T("end", "Finished", "June 2024", 30)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".6rem" }}>{T("value", "Contract value (optional)", "₦ or NGN 12,500,000", 40)}{T("status", "Status", "Completed", 30)}</div>
        <label>Summary<textarea rows={3} value={p.summary} onChange={(e) => set({ summary: e.target.value })} placeholder="What was the job, in a few sentences?" maxLength={1200} /><VoiceBar value={p.summary} onChange={(v) => { set({ summary: v }); }} showResult={false} /></label>
        <label>Scope of work (one item per line)<textarea rows={4} value={p.scope} onChange={(e) => set({ scope: e.target.value })} placeholder={"Site clearing\nDrainage\nTarring 2 km"} maxLength={1500} /><VoiceBar value={p.scope} onChange={(v) => { set({ scope: v }); }} showResult={false} /></label>
        <label>Result and handover<textarea rows={3} value={p.result} onChange={(e) => set({ result: e.target.value })} placeholder="How it ended, what the client received" maxLength={1200} /><VoiceBar value={p.result} onChange={(v) => { set({ result: v }); }} showResult={false} /></label>
      </section>
      <section className="card" style={{ marginTop: ".8rem" }}>
        <h2 style={{ marginTop: 0 }}>Photos ({p.photos.length})</h2>
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", alignItems: "flex-end" }}>
          <label style={{ margin: 0 }}>These photos show<select value={stage} onChange={(e) => setStage(e.target.value as Photo["stage"])}><option value="before">Before the work</option><option value="during">During the work</option><option value="after">The finished work</option></select></label>
          <label className="bt" style={{ cursor: "pointer", margin: 0 }}>Add photos<input type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} /></label>
        </div>
        <ul style={{ listStyle: "none", padding: 0, margin: ".6rem 0 0", display: "grid", gap: ".5rem" }}>
          {p.photos.map((h, i) => (
            <li key={h.id} style={{ display: "flex", gap: ".6rem", border: "1px solid #d6dfdb", borderRadius: 8, padding: ".4rem", alignItems: "center" }}>
              <img src={h.canvas.toDataURL("image/jpeg", 0.4)} alt={`Photo ${i + 1}`} style={{ width: 72, height: 54, objectFit: "cover", borderRadius: 4 }} />
              <div style={{ flex: 1 }}>
                <input aria-label={`Caption for photo ${i + 1}`} value={h.caption} onChange={(e) => upd(h.id, { caption: e.target.value })} placeholder="Caption: what does this show?" maxLength={140} style={{ margin: 0 }} />
                <select aria-label={`Stage of photo ${i + 1}`} value={h.stage} onChange={(e) => upd(h.id, { stage: e.target.value as Photo["stage"] })} style={{ margin: ".25rem 0 0", fontSize: ".8rem" }}><option value="before">Before</option><option value="during">During</option><option value="after">Completed</option></select>
              </div>
              <button type="button" className="bt ghost sm" aria-label={`Remove photo ${i + 1}`} onClick={() => del(h.id)}>✕</button>
            </li>))}
        </ul>
      </section>
      <section className="card" style={{ marginTop: ".8rem" }}>
        {T("prepared", "Prepared by", "Your company name")}
        <button type="button" className="bt ghost sm" onClick={async () => { const m = await loadMine(); if (m) set({ prepared: m.name }); else setErr("Sign in to use your saved details, or type them above."); }}>Use my details</button>
        <span className="muted"> Or type the name of whoever you are doing this for.</span>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".6rem" }}>{T("signer", "Sign-off by (optional)", "Client's representative")}{T("role", "Their position", "Project manager")}</div>
        <label>Colour<input type="color" value={p.accent} onChange={(e) => set({ accent: e.target.value })} style={{ height: 42, padding: 2 }} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button type="button" className="bt" onClick={() => { if (!p.name.trim()) { setErr("Give the project a name first."); return; } setErr(""); setPrev(true); }}>Preview and download</button> <button type="button" className="bt ghost" onClick={make}>Download PDF</button>{msg && <span role="status"> {msg}</span>}
        <p className="safety" role="note" style={{ marginTop: ".6rem" }}>Only show a client's name and site photos with their permission. Keep ID numbers and bank details out of reports you share.</p>
      </section>
      {prev && <OutputSheet name={p.name} make={() => projectPdf(p)} onClose={() => setPrev(false)} />}
    </main>
  );
}
