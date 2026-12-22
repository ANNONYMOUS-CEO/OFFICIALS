"use client";
import BackLink from "./BackLink";
import CutoutEditor from "./CutoutEditor";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { download } from "../lib/scan";
import { removePaper } from "../lib/layers";
import { signatureFromPhoto } from "../lib/signature";
import { addShelf } from "../lib/shelf";
import { detectArea } from "../lib/letterhead";
import { KEEP_NAME, addCustomKind, allKinds, customKinds, keep, readKeepers, removeCustomKind, unkeep, type KeepKind } from "../lib/keepers";

type KindInfo = { id: KeepKind; ico: string; label: string; how: string };
const KINDS: KindInfo[] = [
  { id: "signature", ico: "✍️", label: "Signature", how: "Sign on plain white paper and photograph it. I remove the paper." },
  { id: "logo", ico: "🔰", label: "Logo", how: "Photograph or pick your logo. I remove the background." },
  { id: "stamp", ico: "🔖", label: "Stamp", how: "Stamp a plain white paper and photograph it. I remove the paper." },
  { id: "passport", ico: "🧑", label: "Passport photo", how: "A clear photo of your face. I remove the background. Needs internet the first time." },
  { id: "letterhead", ico: "📄", label: "My own letterhead", how: "A photo or scan of a letterhead you already have. Your typed text is fitted inside it." },
];
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read that picture")); i.src = src; });
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read that picture")); r.readAsDataURL(f); });

const CUSTOM_HOW = "Photograph or pick it. I can remove the paper behind it. Then save it under this name.";
export default function ScanMine({ embedded = false }: { embedded?: boolean }) {
  const [kind, setKind] = useState<KeepKind>("signature"); const [custom, setCustom] = useState<{ id: string; label: string }[]>([]); const [newName, setNewName] = useState(""); const [clean, setClean] = useState(true); const [src, setSrc] = useState<string | null>(null); const [wh, setWh] = useState<[number, number]>([0, 0]);
  const [origUrl, setOrigUrl] = useState(""); const [cutOpen, setCutOpen] = useState(false); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [mine, setMine] = useState<ReturnType<typeof readKeepers>>({}); const pick = useRef<HTMLInputElement>(null); const cam = useRef<HTMLInputElement>(null);
  useEffect(() => { const k = new URLSearchParams(location.search).get("kind") as KeepKind | null; setCustom(customKinds()); if (k && allKinds().includes(k)) setKind(k); setMine(readKeepers()); }, []);
  const cu = custom.find((c) => c.id === kind); const info: KindInfo = KINDS.find((k) => k.id === kind) || { id: kind, ico: "⭐", label: cu?.label || kind, how: CUSTOM_HOW }; const has = !!mine[kind];
  async function process(f: File | undefined) {
    if (!f) return; setErr(""); setMsg(""); setSrc(null); setBusy("Cleaning the picture…");
    try {
      try { setOrigUrl(await fileUrl(f)); } catch { setOrigUrl(""); }
      let out: string;
      if (kind === "signature") out = await signatureFromPhoto(f);
      else if (kind === "logo" || kind === "stamp" || (cu && clean)) out = await removePaper(f);
      else if (cu) out = await fileUrl(f);
      else if (kind === "passport") {
        const im = await loadImg(await fileUrl(f)); const sc = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
        try { const { cutOut } = await import("../lib/cutout"); out = (await cutOut(c)).toDataURL("image/png"); } catch { throw new Error("I could not remove the background. It needs internet the first time. Check your connection and try again."); }
      } else { const im = await loadImg(await fileUrl(f)); const sc = Math.min(1, 1600 / im.naturalWidth); const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL("image/jpeg", 0.88); }
      const im2 = await loadImg(out); setWh([im2.naturalWidth, im2.naturalHeight]); setSrc(out);
    } catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); if (pick.current) pick.current.value = ""; if (cam.current) cam.current.value = ""; }
  }
  const [shelfName, setShelfName] = useState("");
  async function toShelf() {
    if (!src) return; setErr(""); setMsg("");
    try { await addShelf(kind, shelfName, src, wh[0], wh[1]); setMsg(`Put on my shelf as “${shelfName.trim() || "No name"}”. My main ${KEEP_NAME[kind]} is not changed. Choose it any time with “Choose another”.`); setShelfName(""); setSrc(null); } catch (e) { setErr((e as Error).message || "Could not save it"); }
  }
  async function save() {
    if (!src) return; setErr(""); setMsg("");
    if (has && !confirm(`This replaces your saved ${KEEP_NAME[kind]}. Only one is kept. Continue?`)) return;
    try {
      keep(kind, { src, w: wh[0], h: wh[1], name: "Saved by me" }); setMine(readKeepers());
      if (kind === "signature") { try { if (localStorage.getItem("token")) await api("/me/signature", "PUT", { data: src }); } catch { /* the phone copy is saved */ } }
      let extra = ""; if (kind === "letterhead") { const a = await detectArea(src); extra = ` Your text will sit ${a.top} mm from the top and ${a.bottom} mm from the bottom, inside it.`; }
      setMsg(`Saved as my ${KEEP_NAME[kind]}. The old one is gone.${extra} You will find “Use my ${KEEP_NAME[kind]}” in every document.`); setSrc(null);
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <main className={embedded ? undefined : "wrap"} style={embedded ? undefined : { maxWidth: 640 }}>
      {!embedded && <p style={{ margin: 0 }}><BackLink href="/studio/scan">← Scan and pick</BackLink></p>}
      {!embedded && <h1>My things I use often</h1>}
      <p className="muted">These are saved on this device and show up in every typing page and design, ready to tick. Only one of each is kept. Saving a new one replaces the old one. Need something not listed? Add a name below.</p>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }} role="tablist" aria-label="What is it">{[...KINDS, ...custom.map((c) => ({ id: c.id, ico: "⭐", label: c.label, how: CUSTOM_HOW }))].map((k) => <button key={k.id} type="button" role="tab" aria-selected={kind === k.id} className={kind === k.id ? "bt sm" : "bt ghost sm"} onClick={() => { setKind(k.id); setSrc(null); setMsg(""); setErr(""); }} style={{ margin: 0 }}>{k.ico} {k.label}</button>)}</div>
      <div style={{ display: "flex", gap: ".4rem", marginTop: ".5rem", flexWrap: "wrap" }}>
        <input aria-label="A new name for something I use often" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Something else I use often, for example My name" maxLength={30} style={{ flex: "1 1 200px", margin: 0 }} />
        <button type="button" className="bt ghost sm" style={{ margin: 0 }} onClick={() => { try { const id = addCustomKind(newName); setCustom(customKinds()); setKind(id); setNewName(""); setSrc(null); setMsg(`“${KEEP_NAME[id]}” is now in my list. Scan it and save it.`); setErr(""); } catch (e) { setErr((e as Error).message); } }}>＋ Add to my list</button>
      </div>
      <section className="card" style={{ padding: ".7rem", margin: ".7rem 0", display: "grid", gap: ".5rem" }}>
        <p style={{ margin: 0 }}>{info.how}</p>
        {cu && <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 20, height: 20 }} checked={clean} onChange={(e) => setClean(e.target.checked)} />Remove the paper behind it</label>}
        {cu && <button type="button" className="bt ghost sm" style={{ margin: 0, justifySelf: "start" }} onClick={() => { if (confirm(`Take “${cu.label}” out of my list? Its saved picture goes too.`)) { removeCustomKind(cu.id); setCustom(customKinds()); setMine(readKeepers()); setKind("signature"); setSrc(null); } }}>Take this name out of my list</button>}
        {has && <div style={{ display: "flex", gap: ".6rem", alignItems: "center" }}><img src={mine[kind]!.src} alt={`My saved ${KEEP_NAME[kind]}`} style={{ height: 52, maxWidth: 120, objectFit: "contain", background: "#f3f6f4", borderRadius: 6 }} /><span className="muted" style={{ flex: 1 }}>This is my saved {KEEP_NAME[kind]} now.</span><button type="button" className="bt ghost sm" onClick={() => { unkeep(kind); setMine(readKeepers()); }}>Forget it</button></div>}
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={() => cam.current?.click()} disabled={!!busy}>📷 Take a photo</button><button type="button" className="bt ghost" onClick={() => pick.current?.click()} disabled={!!busy}>Pick from my device</button>
        </div>
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={(e) => void process(e.target.files?.[0])} /><input ref={pick} type="file" accept="image/*" hidden aria-label="Pick a picture" onChange={(e) => void process(e.target.files?.[0])} />
        {busy && <p role="status" className="muted" style={{ margin: 0 }}>{busy}</p>}{err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}{msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
        {src && <>
          {kind !== "letterhead" && origUrl && <button type="button" className="bt" onClick={() => setCutOpen(true)} style={{ margin: 0, justifySelf: "start" }}>✂ Fix the edges or remove the background</button>}
          <div style={{ background: "repeating-conic-gradient(#e6ece9 0% 25%, #fff 0% 50%) 0 0/16px 16px", borderRadius: 8, padding: 8, textAlign: "center" }}><img src={src} alt="Cleaned picture" style={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain" }} /></div>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><input aria-label="Whose is this one (shelf name)" value={shelfName} onChange={(e) => setShelfName(e.target.value)} placeholder="Or a name, for example Mr Okoro" maxLength={40} style={{ flex: "1 1 180px", margin: 0 }} /><button type="button" className="bt ghost" onClick={() => void toShelf()}>Put on my shelf under that name</button><button type="button" className="bt" onClick={save}>{has ? `Save as my ${KEEP_NAME[kind]} (replaces the old one)` : `Save as my ${KEEP_NAME[kind]}`}</button>
            <button type="button" className="bt ghost" onClick={async () => { const b = await (await fetch(src)).blob(); download(b, `${KEEP_NAME[kind].replace(/\s+/g, "-")}.${b.type.includes("png") ? "png" : "jpg"}`); }}>Download</button><button type="button" className="bt ghost" onClick={() => setSrc(null)}>Try another</button></div>
          <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>To use a different one just once, for someone else, open Type a document and tap “Use another just now”. That one is not saved.</p></>}
      </section>
    {cutOpen && origUrl && <CutoutEditor orig={origUrl} auto={kind === "signature" || kind === "stamp" ? "paper" : kind === "passport" ? "person" : "solid"} title={`Fix my ${KEEP_NAME[kind]}`} onClose={() => setCutOpen(false)} onDone={(png, w, h) => { setSrc(png); setWh([w, h]); setCutOpen(false); setMsg("Updated. Save it when you are happy."); }} />}
    </main>
  );
}
