"use client";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { activeSpaceId, loadSpaces, shownName } from "../../../lib/spaces";
import { SIZES, TEMPLATES, type Brand } from "../../../lib/templates";
import BrandForm, { EMPTY_BRAND } from "../../../components/BrandForm";

type Row = { id: string; name: string; size: string; pages_count: number; thumb: string | null; updated: string };

export default function Designs() {
  const [space, setSpace] = useState(""); const [label, setLabel] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null); const [brand, setBrand] = useState<Brand | null>(null);
  const [showBrand, setShowBrand] = useState(false); const [err, setErr] = useState("");
  const [guest, setGuest] = useState(false);
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { setGuest(true); setSpace("personal"); setLabel("you"); setRows([]); setBrand({ ...EMPTY_BRAND }); return; } } catch { /* storage blocked */ }
    (async () => {
      try {
        const list = await loadSpaces(); const id = activeSpaceId(); const s = list.find((x) => x.id === id) || list[0];
        const sid = s?.id || "personal"; setSpace(sid); setLabel(s ? shownName(s) : "Personal");
        const [d, b] = await Promise.all([api(`/designs?space=${encodeURIComponent(sid)}`), api(`/brand/${encodeURIComponent(sid)}`)]);
        setRows(Array.isArray(d) ? d : []); setBrand({ ...EMPTY_BRAND, ...(b || {}) });
      } catch (e) { setErr((e as Error).message); setRows([]); }
    })();
  }, []);
  async function remove(id: string) {
    if (!confirm("Delete this design for good?")) return;
    try { await api(`/designs/${id}`, "DELETE"); setRows((r) => (r || []).filter((x) => x.id !== id)); } catch (e) { setErr((e as Error).message); }
  }
  if (!rows || !brand) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  const q = encodeURIComponent(space);
  return (
    <div className="wide">
      <h1>My designs</h1>
      <p className="muted">For {label}. Letters, memos, invoices, certificates, ID cards and more, all in your brand.</p>
      {guest && <p className="safety" role="note"><b>You are trying this as a visitor.</b> Design and download as much as you like, free. <a href="/register?next=/studio/designs">Create a free account</a> to save your designs and use your brand kit.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <h2>Start a new one</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(10rem,1fr))", gap: ".6rem" }}>
        <a className="tl" href="/docs/pack"><b>Scan and pack</b><span>Snap papers, clean them, one numbered PDF · Free, on your phone</span></a>
        {TEMPLATES.map((t) => <a key={t.id} className="tl" href={`/studio/editor?space=${q}&tpl=${t.id}`}><b>{t.name}</b><span>{t.note} · {SIZES[t.size].label}</span></a>)}
      </div>
      {!guest && <h2>Saved</h2>}
      {!guest && !rows.length && <p className="muted">Nothing saved yet.</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(9rem,1fr))", gap: ".7rem" }}>
        {rows.map((r) => (
          <div className="card" key={r.id}>
            <a href={`/studio/editor?space=${q}&id=${r.id}`}>{r.thumb ? <img src={r.thumb} alt="" style={{ width: "100%", border: "1px solid #d6dfdb" }} /> : <div className="skel" style={{ height: 90 }} />}<b>{r.name}</b></a>
            <p className="muted" style={{ margin: ".2rem 0" }}>{r.pages_count} page{r.pages_count === 1 ? "" : "s"}</p>
            <button type="button" className="bt ghost sm" onClick={() => remove(r.id)}>Delete</button>
          </div>
        ))}
      </div>
      <p style={{ marginTop: "1rem" }}>{!guest && <button type="button" className="bt ghost" onClick={() => setShowBrand(!showBrand)}>{showBrand ? "Hide brand kit" : "Brand kit"}</button>} <a href="/studio">Quick cards, flyers and logos</a></p>
      {showBrand && <BrandForm space={space} brand={brand} onSaved={setBrand} />}
    </div>
  );
}
