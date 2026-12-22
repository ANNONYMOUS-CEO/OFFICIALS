"use client";
import BackLink from "../../components/BackLink";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { fileToDataUrl } from "../../lib/img";
import Lightbox, { type Slide } from "../../components/Lightbox";

type D = { id: string; kind: string; title: string; url: string; thumb: string };
const full = (s: string) => (s.startsWith("http") ? s : (process.env.NEXT_PUBLIC_API_URL || "") + s);
const KINDS: [string, string][] = [["cv", "CV"], ["certificate", "Certificate"], ["letter", "Letter"], ["other", "Other document"]];

export default function Documents() {
  const [d, setD] = useState<{ items: D[]; max: number; cv_on: boolean } | null>(null);
  const [kind, setKind] = useState("cv"); const [title, setTitle] = useState("");
  const [err, setErr] = useState(""); const [ok, setOk] = useState(""); const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const load = () => api("/me/docs").then(setD).catch(() => { location.href = "/login?next=/documents"; });
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace("/login?next=/documents"); return; } } catch { /* blocked */ } load(); }, []);
  async function upload(f?: File) {
    if (!f) return; setErr(""); setOk(""); setBusy(true);
    try {
      const data = await fileToDataUrl(f, 1400);
      await api("/me/docs", "POST", { kind, title: title.trim() || KINDS.find((k) => k[0] === kind)![1], data });
      setTitle(""); setOk("Added"); await load();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function make() { setErr(""); setOk(""); setBusy(true); try { await api("/me/docs/from-profile", "POST"); setOk("A CV picture was made from your profile"); await load(); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  async function del(id: string) { if (!confirm("Remove this document?")) return; try { await api(`/me/docs/${id}`, "DELETE"); await load(); } catch (e) { setErr((e as Error).message); } }
  if (!d) return <div className="wide"><div className="skel" style={{ height: 160 }} /></div>;
  const slides: Slide[] = d.items.map((x) => ({ src: x.url, label: x.title || x.kind }));
  return (
    <div className="wide">
      <h1>My CV and documents</h1>
      <p className="muted">Add your CV, certificates, letters and other papers as pictures (JPG or PNG photos work). They show as slides on your feed card, and people can zoom in. The CV picture is the big picture on your card.</p>
      {!d.cv_on && <p className="safety" role="note"><b>Your CV is switched off,</b> so nobody else can see these yet. <a href="/cvcard">Switch it on</a> when you are ready.</p>}
      {err && <p className="err" role="alert">{err}</p>}{ok && <p className="badge" role="status">{ok}</p>}
      <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>Add a document</h2>
        <label>What is it?
          <select value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Name (optional)<input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="For example: B.Sc. certificate" /></label>
        <label>Picture of the document<input type="file" accept="image/*" disabled={busy || d.items.length >= d.max} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
        <p className="muted" style={{ margin: ".2rem 0" }}>{d.items.length} of {d.max} used. Do not add ID card or passport numbers.</p>
        <button type="button" className="bt ghost" onClick={make} disabled={busy || d.items.length >= d.max}>Make a CV picture from my profile</button>
      </div>
      {d.items.length === 0 && <p className="muted">Nothing added yet.</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(9rem,1fr))", gap: ".7rem" }}>
        {d.items.map((x, n) => (
          <div className="card" key={x.id}>
            <button type="button" onClick={() => setOpen(n)} style={{ all: "unset", cursor: "zoom-in", display: "block", width: "100%" }} aria-label={`Open ${x.title || x.kind}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={full(x.thumb)} alt="" style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", objectPosition: "top", border: "1px solid #d6dfdb", background: "#f3f5f4" }} />
            </button>
            <p style={{ margin: ".3rem 0 0" }}><b>{x.title || x.kind}</b> <span className="badge">{KINDS.find((k) => k[0] === x.kind)?.[1] || x.kind}</span></p>
            <button type="button" className="bt ghost sm" onClick={() => del(x.id)}>Remove</button>
          </div>
        ))}
      </div>
      <p style={{ marginTop: "1rem" }}><BackLink href="/cvcard">← My CV on the feed</BackLink></p>
      {open !== null && <Lightbox slides={slides} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
