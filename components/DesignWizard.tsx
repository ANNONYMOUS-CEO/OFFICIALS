"use client";
import { useBackLayer } from "../lib/backlayer";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { activeSpaceId } from "../lib/spaces";
import { canDictate, startDictation, type Dictation } from "../lib/dictate";
import { download } from "../lib/scan";
import { removePaper } from "../lib/layers";
import { signatureFromPhoto } from "../lib/signature";
import { readKeepers } from "../lib/keepers";
import ShelfSheet from "./ShelfSheet";
import { addShelf } from "../lib/shelf";
import { keep } from "../lib/keepers";
import { cleanAnswer } from "../lib/answers";
import { parseItems, type DKind, type DField, type Vals } from "../lib/studiokinds";
import { COLOR_SCHEMES, type ColorScheme } from "./design-studio/colorSchemes";

type Item = { description: string; qty: string; unitPrice: string };
type Mine = { name?: string; address?: string; phone?: string; email?: string; logo: string | null; sig: string | null; stamp: string | null };
const todayStr = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read the picture")); r.readAsDataURL(f); });
async function asDataUrl(src: string | null | undefined): Promise<string | null> {
  if (!src) return null; if (src.startsWith("data:")) return src;
  try { const r = await fetch(src, { mode: "cors" }); const b = await r.blob(); return await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(new Error("x")); fr.readAsDataURL(b); }); } catch { return null; }
}

/** Asks the questions for one design, one at a time, then shows it in every style so the person can pick, download or save. */
export default function DesignWizard({ kind, onClose }: { kind: DKind; onClose: () => void }) {
  useBackLayer(true, onClose);

  const fields = kind.fields; const n = fields.length;
  const [step, setStep] = useState<"ask" | "result">("ask"); const [i, setI] = useState(0); const [vals, setVals] = useState<Vals>({});
  useBackLayer(step === "ask" && i > 0, () => go(i - 1)); useBackLayer(step === "result", () => setStep("ask"));
  const [items, setItems] = useState<Item[]>([{ description: "", qty: "1", unitPrice: "" }]);
  const [mine, setMine] = useState<Mine>({ logo: null, sig: null, stamp: null }); const [logoPick, setLogoPick] = useState<"saved" | "other" | "none">("saved");
  const [designI, setDesignI] = useState(0); const [scheme, setScheme] = useState<ColorScheme | undefined>(undefined); const [side, setSide] = useState<"front" | "back">("front");
  const [useSig, setUseSig] = useState(false); const [useStamp, setUseStamp] = useState(false); const [foot, setFoot] = useState(true); const [otherSig, setOtherSig] = useState<string | null>(null); const [otherStamp, setOtherStamp] = useState<string | null>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [talk, setTalk] = useState(false); const dict = useRef<Dictation | null>(null);
  const can = typeof window !== "undefined" && canDictate(); const stage = useRef<HTMLDivElement>(null); const savedBrand = useRef<Mine | null>(null);

  // what the person already saved: business details, logo, signature, stamp
  useEffect(() => {
    let live = true;
    (async () => {
      const space = activeSpaceId(); const m: Mine = { logo: null, sig: null, stamp: null }; const pre: Vals = {}; const guestTok = (() => { try { return localStorage.getItem("token"); } catch { return null; } })();
      if (guestTok) {
        try { const b = await api(`/brand/${encodeURIComponent(space)}`); if (b) { m.name = b.name; m.address = b.address; m.phone = b.phone; m.email = b.email; m.logo = await asDataUrl(b.logo); } } catch { /* none */ }
        try { m.sig = await asDataUrl((await api("/me/signature")).signature); } catch { /* none */ }
        const c = /^company:(.+)$/.exec(space); if (c) { try { m.stamp = await asDataUrl((await api(`/companies/${c[1]}`)).stamp); } catch { /* none */ } }
      }
      try { const k = readKeepers(); if (k.logo) m.logo = k.logo.src; if (k.signature) m.sig = k.signature.src; if (k.stamp) m.stamp = k.stamp.src; } catch { /* none */ } // what I saved in My things comes first
      for (const f of fields) { if (f.brand === "name" && m.name) pre[f.k] = m.name; if (f.brand === "address" && m.address) pre[f.k] = m.address; if (f.brand === "phone" && m.phone) pre[f.k] = m.phone; if (f.brand === "email" && m.email) pre[f.k] = m.email; if (f.brand === "today") pre[f.k] = todayStr(); if (f.brand === "logo" && m.logo) pre[f.k] = m.logo; }
      if (!live) return; savedBrand.current = m; setMine(m); setVals((v) => ({ ...pre, ...v })); if (!m.logo) setLogoPick("other");
    })();
    return () => { live = false; dict.current?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const f: DField = fields[Math.min(i, n - 1)]; const set = (k: string, v: string) => setVals((x) => ({ ...x, [k]: v }));
  const stopTalk = () => { dict.current?.(); dict.current = null; setTalk(false); };
  function speak() { if (dict.current) { stopTalk(); return; } const base = vals[f.k] ? vals[f.k].replace(/\s*$/, " ") : ""; setTalk(true); dict.current = startDictation("en-NG", (t) => set(f.k, base + t), (why) => { setTalk(false); dict.current = null; if (why) setErr(why); }); }
  const [shelfFor, setShelfFor] = useState<null | "logo" | "signature" | "stamp">(null);
  async function takeShelf(k: "logo" | "signature" | "stamp", p: { src: string; w?: number; h?: number }, once: boolean) {
    if (!once) { const old = readKeepers()[k]; if (old && old.src !== p.src) { try { await addShelf(k, "Earlier main one", old.src, old.w, old.h); } catch { /* fine */ } } try { keep(k, { src: p.src, w: p.w, h: p.h, name: "Saved by me" }); setMine((m) => ({ ...m, [k === "signature" ? "sig" : k]: p.src })); } catch (e) { setErr((e as Error).message); } }
    if (k === "logo") { set("companyLogo", p.src); setLogoPick("other"); } else if (k === "signature") { setOtherSig(p.src); setUseSig(true); } else { setOtherStamp(p.src); setUseStamp(true); }
  }
  const [sug, setSug] = useState<null | { k: string; raw: string; value: string; next: number }>(null); const skipSug = useRef<Record<string, string>>({});
  function go(idx: number, force = false) {
    const cur = fields[Math.min(i, fields.length - 1)];
    if (!force && idx > i && cur && cur.type === "text") { const raw = vals[cur.k] || ""; const c = cleanAnswer(cur.label, raw); if (c.trim() && c !== raw.trim() && skipSug.current[cur.k] !== raw) { stopTalk(); setSug({ k: cur.k, raw, value: c, next: idx }); return; } }
    setSug(null); stopTalk(); setErr(""); if (idx >= n) { const ok = fields[i].type === "items" ? true : true; void ok; finish(); return; } setI(Math.max(0, idx)); }
  function finish() { set("items", JSON.stringify(items.filter((r) => r.description || r.unitPrice).map((r) => ({ description: r.description, qty: Number(r.qty) || 1, unitPrice: Number(String(r.unitPrice).replace(/[^0-9.]/g, "")) || 0 })))); setStep("result"); }
  async function attach(file: File | undefined, key: string) { if (!file) return; try { set(key, await fileUrl(file)); if (key === "companyLogo") setLogoPick("other"); } catch (e) { setErr((e as Error).message); } }
  const logoChoice = (pick: "saved" | "other" | "none") => { setLogoPick(pick); if (pick === "saved") set("companyLogo", mine.logo || ""); if (pick === "none") set("companyLogo", ""); };

  const data = useMemo(() => kind.data({ ...vals, items: vals.items ?? JSON.stringify(items.filter((r) => r.description || r.unitPrice).map((r) => ({ description: r.description, qty: Number(r.qty) || 1, unitPrice: Number(String(r.unitPrice).replace(/[^0-9.]/g, "")) || 0 }))) }), [vals, items, kind]);
  const D = kind.designs[Math.min(designI, kind.designs.length - 1)]; const Comp = side === "back" && D.BackComponent ? D.BackComponent : D.Component;
  const sigSrc = otherSig || mine.sig; const stampSrc = otherStamp || mine.stamp;
  const Piece = ({ d, s }: { d: typeof D; s: "front" | "back" }) => { const C = s === "back" && d.BackComponent ? d.BackComponent : d.Component; return <div className={foot ? "" : "nofoot"} style={{ position: "relative", width: kind.w, height: kind.h }}><C data={data} colorScheme={scheme} />
    {kind.marks && s === "front" && useSig && sigSrc && <img src={sigSrc} alt="" style={{ position: "absolute", left: 70, bottom: 150, width: 170, maxHeight: 80, objectFit: "contain" }} />}
    {kind.marks && s === "front" && useStamp && stampSrc && <img src={stampSrc} alt="" style={{ position: "absolute", left: 300, bottom: 128, width: 120, maxHeight: 120, objectFit: "contain" }} />}</div>; };
  const prevW = typeof window !== "undefined" ? Math.min(kind.size === "a4" ? 380 : 380, window.innerWidth - 48) : 340; const sc = prevW / kind.w;
  const hasBack = !!D.BackComponent;

  async function render(s: "front" | "back"): Promise<HTMLCanvasElement> {
    const html2canvas = (await import("html2canvas")).default; const host = document.createElement("div"); host.style.cssText = "position:fixed;left:-20000px;top:0;background:#fff"; document.body.appendChild(host);
    const { createRoot } = await import("react-dom/client"); const root = createRoot(host); root.render(<Piece d={D} s={s} />); await new Promise((r) => setTimeout(r, 350));
    try { const node = host.firstElementChild as HTMLElement; await Promise.all(Array.from(node.querySelectorAll("img")).map((im) => (im.complete ? Promise.resolve() : new Promise<void>((r) => { im.onload = () => r(); im.onerror = () => r(); })))); return await html2canvas(node, { scale: kind.size === "a4" ? 2 : 4, backgroundColor: null, useCORS: true, logging: false }); } finally { root.unmount(); host.remove(); }
  }
  const slug = (kind.label + "-" + (vals.companyName || "")).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const blobOf = (c: HTMLCanvasElement, type = "image/png", q = 0.92) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not save the picture"))), type, q));
  async function act(what: string, fn: () => Promise<void>) { setErr(""); setMsg(""); setBusy(what); try { await fn(); } catch (e) { setErr((e as Error).message || "That did not work"); } finally { setBusy(""); } }
  const dlPic = () => act("Making the picture…", async () => { const c = await render(side); download(await blobOf(c), `${slug}${side === "back" ? "-back" : ""}.png`); setMsg("Picture saved."); });
  const dlPdf = () => act("Making the PDF…", async () => {
    const { jsPDF } = await import("jspdf"); const [w, h] = kind.mm; const doc = new jsPDF({ unit: "mm", format: [w, h], orientation: w > h ? "landscape" : "portrait", compress: true });
    const sides: ("front" | "back")[] = hasBack ? ["front", "back"] : ["front"];
    for (let k = 0; k < sides.length; k++) { const c = await render(sides[k]); if (k) doc.addPage([w, h], w > h ? "landscape" : "portrait"); doc.addImage(c.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, w, h, undefined, "FAST"); }
    download(doc.output("blob"), `${slug}.pdf`); setMsg(hasBack ? "PDF saved with the front and the back." : "PDF saved.");
  });
  const saveDesign = () => act("Saving to your designs…", async () => {
    try { if (!localStorage.getItem("token")) throw new Error("Sign in to keep this in your designs. You can still download it."); } catch (e) { throw e; }
    const f = await import("fabric"); const sides: ("front" | "back")[] = hasBack ? ["front", "back"] : ["front"]; const pages: string[] = []; let thumb: string | null = null;
    for (const s of sides) {
      const c = await render(s); const url = c.toDataURL("image/jpeg", 0.9); const el = document.createElement("canvas"); const sc2 = new f.StaticCanvas(el, { width: kind.w, height: kind.h, backgroundColor: "#ffffff" });
      const im = await f.FabricImage.fromURL(url); im.set({ left: 0, top: 0, scaleX: kind.w / c.width, scaleY: kind.h / c.height }); sc2.add(im); sc2.renderAll(); pages.push(JSON.stringify(sc2.toJSON())); sc2.dispose();
      if (!thumb) { const t = document.createElement("canvas"); t.width = 160; t.height = Math.round((160 * c.height) / c.width); t.getContext("2d")!.drawImage(c, 0, 0, t.width, t.height); thumb = t.toDataURL("image/jpeg", 0.7); }
    }
    await api(`/designs?space=${encodeURIComponent(activeSpaceId())}`, "POST", { name: `${kind.label}${vals.companyName ? " - " + vals.companyName : ""}`.slice(0, 80), size: kind.size, w: kind.w, h: kind.h, pages, thumb });
    setMsg("Saved in My designs. In Documentation, tap Insert, then From Studio, to use it.");
  });

  const setItem = (r: number, p: Partial<Item>) => setItems((a) => a.map((x, j) => (j === r ? { ...x, ...p } : x)));
  const isLast = i === n - 1; const needs = !f.optional && f.type !== "items" && f.type !== "logo" && f.type !== "photo" && !(vals[f.k] || "").trim();

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={`Design: ${kind.label}`}>
      <div className="sheet-in" style={{ maxHeight: "94vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".4rem" }}>
          {step === "ask" ? <h2 style={{ margin: 0 }}>{kind.label}</h2> : <button type="button" className="bt ghost sm" onClick={() => { setStep("ask"); setI(n - 1); }}>← Change my answers</button>}
          <button type="button" className="bt ghost sm" onClick={() => { stopTalk(); onClose(); }}>Close</button>
        </div>

        {step === "ask" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
          <p className="muted" style={{ margin: 0 }} aria-live="polite">{kind.label} · question {i + 1} of {n}</p>
          <div style={{ height: 6, background: "var(--line,#d6dfdb)", borderRadius: 4 }}><div style={{ width: `${((i + 1) / n) * 100}%`, height: 6, background: "var(--seal,#0f6b56)", borderRadius: 4 }} /></div>
          <h3 style={{ margin: ".2rem 0 0" }}>{f.label}</h3>{f.hint && <p className="muted" style={{ margin: 0 }}>{f.hint}</p>}
          {(!f.type || f.type === "text" || f.type === "long") && <>
            <textarea aria-label={f.label} rows={f.type === "long" ? 5 : 2} value={vals[f.k] || ""} onChange={(e) => set(f.k, e.target.value)} style={{ margin: 0 }} />
            {can && <div><button type="button" className={talk ? "bt" : "bt ghost"} onClick={speak}>{talk ? "■ Stop speaking" : "🎤 Speak this"}</button></div>}</>}
          {f.type === "logo" && <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: ".4rem" }}><legend className="muted">Which logo?</legend>
            {mine.logo && <label className="qs-item" style={{ textAlign: "left", display: "flex", gap: ".5rem", alignItems: "center" }}><input type="radio" name="logo" checked={logoPick === "saved"} onChange={() => logoChoice("saved")} style={{ width: "auto" }} /><img src={mine.logo} alt="" style={{ width: 44, height: 44, objectFit: "contain", background: "#f3f6f4", borderRadius: 6 }} /><span><b>Use my saved logo</b></span></label>}
            <label className="qs-item" style={{ textAlign: "left", display: "flex", gap: ".5rem", alignItems: "center" }}><input type="radio" name="logo" checked={logoPick === "other"} onChange={() => setLogoPick("other")} style={{ width: "auto" }} /><span style={{ flex: 1 }}><b>Attach a different one</b>{logoPick === "other" && <><br /><input type="file" accept="image/*" aria-label="Attach a logo" onChange={(e) => attach(e.target.files?.[0], "companyLogo")} />{vals.companyLogo && logoPick === "other" && <img src={vals.companyLogo} alt="Chosen logo" style={{ height: 44, display: "block", marginTop: 4 }} />}</>}</span></label>
            <label className="qs-item" style={{ textAlign: "left", display: "flex", gap: ".5rem", alignItems: "center" }}><input type="radio" name="logo" checked={logoPick === "none"} onChange={() => logoChoice("none")} style={{ width: "auto" }} /><span><b>No logo</b></span></label></fieldset>}
          {f.type === "logo" && <button type="button" className="bt ghost sm" aria-label="Choose another logo" onClick={() => setShelfFor("logo")} style={{ justifySelf: "start" }}>Choose another logo from my shelf</button>}
          {f.type === "photo" && <div style={{ display: "grid", gap: ".4rem" }}><input type="file" accept="image/*" aria-label="Attach their photo" onChange={(e) => attach(e.target.files?.[0], f.k)} />{vals[f.k] && <img src={vals[f.k]} alt="Chosen photo" style={{ height: 80, borderRadius: 6 }} />}<p className="muted" style={{ margin: 0 }}>You can skip this and the card shows initials.</p></div>}
          {f.type === "items" && <div style={{ display: "grid", gap: ".5rem" }}>
            {items.map((r, j) => <div key={j} className="card" style={{ padding: ".5rem", display: "grid", gap: ".3rem" }}>
              <input aria-label={`Item ${j + 1} description`} placeholder="What is it? For example: Cement, 50kg bag" value={r.description} onChange={(e) => setItem(j, { description: e.target.value })} style={{ margin: 0 }} />
              <div style={{ display: "flex", gap: ".4rem" }}><input aria-label={`Item ${j + 1} quantity`} inputMode="decimal" placeholder="How many" value={r.qty} onChange={(e) => setItem(j, { qty: e.target.value })} style={{ margin: 0 }} /><input aria-label={`Item ${j + 1} price of one`} inputMode="decimal" placeholder="Price of one" value={r.unitPrice} onChange={(e) => setItem(j, { unitPrice: e.target.value })} style={{ margin: 0 }} />
                {items.length > 1 && <button type="button" className="bt ghost sm" aria-label={`Remove item ${j + 1}`} onClick={() => setItems((a) => a.filter((_, k) => k !== j))}>✕</button>}</div></div>)}
            <button type="button" className="bt ghost" onClick={() => setItems((a) => [...a, { description: "", qty: "1", unitPrice: "" }])}>＋ Add another item</button></div>}
          {shelfFor && <ShelfSheet kind={shelfFor} name={shelfFor} main={readKeepers()[shelfFor]} onOnce={(p) => void takeShelf(shelfFor, p, true)} onMain={(p) => void takeShelf(shelfFor, p, false)} onClose={() => setShelfFor(null)} />}
          {err && <p className="err" role="alert">{err}</p>}
          {sug && <div className="card" role="group" aria-label="Suggestion" style={{ padding: ".6rem", display: "grid", gap: ".4rem", borderLeft: "5px solid #0f6b56" }}><b>Use this?</b><span style={{ fontSize: "1.05rem", overflowWrap: "anywhere" }}>“{sug.value}”</span><span className="muted" style={{ fontSize: ".85rem" }}>You wrote: {sug.raw}</span>
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={() => { const s0 = sug; setVals((v) => ({ ...v, [s0.k]: s0.value })); setSug(null); go(s0.next, true); }}>✓ Accept</button><button type="button" className="bt ghost" onClick={() => { const s0 = sug; skipSug.current[s0.k] = s0.raw; setSug(null); go(s0.next, true); }}>No, keep mine</button></div></div>}
          {!sug && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            {i > 0 && <button type="button" className="bt ghost" onClick={() => go(i - 1)}>← Back</button>}
            {f.optional && <button type="button" className="bt ghost" onClick={() => go(i + 1)}>Skip</button>}
            <button type="button" className="bt" disabled={needs} onClick={() => go(i + 1)}>{isLast ? "Show my design" : "Next →"}</button>
          </div>}
        </div>}

        {step === "result" && <div style={{ display: "grid", gap: ".6rem", marginTop: ".6rem" }}>
          <p className="muted" style={{ margin: 0 }}>Pick the style you like. Tap a colour to change it.</p>
          <div style={{ display: "flex", gap: ".5rem", overflowX: "auto", paddingBottom: ".3rem" }} role="tablist" aria-label="Styles">
            {kind.designs.map((d, k) => { const w = kind.size === "a4" ? 64 : 110; const s2 = w / kind.w; const C = d.Component; return <button key={d.id} type="button" role="tab" aria-selected={designI === k} aria-label={`Style ${d.name}`} onClick={() => { setDesignI(k); setSide("front"); }} style={{ flex: "0 0 auto", padding: 0, border: designI === k ? "2px solid var(--seal,#0f6b56)" : "2px solid #d6dfdb", borderRadius: 8, background: "#fff", textAlign: "center", width: w + 4 }}>
              <div style={{ width: w, height: kind.h * s2, overflow: "hidden", position: "relative", margin: "0 auto", pointerEvents: "none" }}><div style={{ width: kind.w, height: kind.h, transform: `scale(${s2})`, transformOrigin: "top left" }}><div className="nofoot"><C data={data} colorScheme={scheme} /></div></div></div><small style={{ display: "block", fontSize: ".7rem", padding: "2px 2px 3px" }}>{d.name}</small></button>; })}
          </div>
          <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }} aria-label="Colours">
            <button type="button" className={!scheme ? "bt sm" : "bt ghost sm"} onClick={() => setScheme(undefined)}>Original</button>
            {COLOR_SCHEMES.map((c) => <button key={c.id} type="button" aria-label={`Colour ${c.name}`} aria-pressed={scheme?.id === c.id} onClick={() => setScheme(c)} style={{ width: 34, height: 34, borderRadius: "50%", border: scheme?.id === c.id ? "3px solid #14201b" : "2px solid #fff", boxShadow: "0 0 0 1px #9ab2a8", background: `linear-gradient(135deg, ${c.accent} 55%, ${c.text} 55%)`, padding: 0 }} />)}
          </div>
          {hasBack && <div style={{ display: "flex", gap: ".4rem" }}><button type="button" className={side === "front" ? "bt sm" : "bt ghost sm"} onClick={() => setSide("front")}>Front</button><button type="button" className={side === "back" ? "bt sm" : "bt ghost sm"} onClick={() => setSide("back")}>Back</button></div>}
          <div ref={stage} style={{ width: prevW, height: kind.h * sc, overflow: "hidden", border: "1px solid #d6dfdb", margin: "0 auto", background: "#fff" }} aria-label="Your design"><div style={{ width: kind.w, height: kind.h, transform: `scale(${sc})`, transformOrigin: "top left" }}><Piece d={D} s={side} /></div></div>
          {kind.marks && <div style={{ display: "grid", gap: ".35rem" }}>
            <p style={{ margin: 0 }}><b>Add to this {kind.label.toLowerCase()}</b></p>
            <label style={{ display: "flex", gap: ".5rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={useSig} disabled={!sigSrc} onChange={(e) => setUseSig(e.target.checked)} />{sigSrc ? <img src={sigSrc} alt="" style={{ height: 28 }} /> : null}My signature{!sigSrc && <span className="muted"> (none saved yet)</span>}</label>
            <label style={{ margin: 0 }}>Or attach a signature<input type="file" accept="image/*" aria-label="Attach a signature" onChange={async (e) => { const fl = e.target.files?.[0]; if (!fl) return; try { setOtherSig(await signatureFromPhoto(fl)); setUseSig(true); } catch (x) { setErr((x as Error).message); } }} /></label><button type="button" className="bt ghost sm" aria-label="Choose another signature" onClick={() => setShelfFor("signature")} style={{ justifySelf: "start" }}>Choose another signature from my shelf</button>
            <label style={{ display: "flex", gap: ".5rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={useStamp} disabled={!stampSrc} onChange={(e) => setUseStamp(e.target.checked)} />{stampSrc ? <img src={stampSrc} alt="" style={{ height: 28 }} /> : null}My stamp{!stampSrc && <span className="muted"> (none saved yet)</span>}</label>
            <label style={{ margin: 0 }}>Or attach a stamp<input type="file" accept="image/*" aria-label="Attach a stamp" onChange={async (e) => { const fl = e.target.files?.[0]; if (!fl) return; try { setOtherStamp(await removePaper(fl)); setUseStamp(true); } catch (x) { setErr((x as Error).message); } }} /></label><button type="button" className="bt ghost sm" aria-label="Choose another stamp" onClick={() => setShelfFor("stamp")} style={{ justifySelf: "start" }}>Choose another stamp from my shelf</button>
          </div>}
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={foot} onChange={(e) => setFoot(e.target.checked)} />Show the small “Made with Officials” note at the bottom</label>
          {busy && <p role="status" className="muted" style={{ margin: 0 }}>{busy}</p>}{msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}{err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            <button type="button" className="bt" disabled={!!busy} onClick={dlPic}>Download picture</button>
            <button type="button" className="bt" disabled={!!busy} onClick={dlPdf}>Download PDF</button>
            <button type="button" className="bt ghost" disabled={!!busy} onClick={saveDesign}>Save to My designs</button>
          </div>
        </div>}
      </div>
    </div>
  );
}
void parseItems;
