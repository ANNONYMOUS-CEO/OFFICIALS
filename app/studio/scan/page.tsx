"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../lib/api";
import { download } from "../../../lib/scan";
import { removePaper } from "../../../lib/layers";
import { signatureFromPhoto } from "../../../lib/signature";
import { detectArea } from "../../../lib/letterhead";
import { KEEP_NAME, keep, readKeepers, unkeep, type KeepKind } from "../../../lib/keepers";

const KINDS: { id: KeepKind; ico: string; label: string; how: string }[] = [
  { id: "signature", ico: "✍️", label: "Signature", how: "Sign on plain white paper and photograph it. I remove the paper." },
  { id: "logo", ico: "🔰", label: "Logo", how: "Photograph or pick your logo. I remove the background." },
  { id: "stamp", ico: "🔖", label: "Stamp", how: "Stamp a plain white paper and photograph it. I remove the paper." },
  { id: "passport", ico: "🧑", label: "Passport photo", how: "A clear photo of your face. I remove the background. Needs internet the first time." },
  { id: "letterhead", ico: "📄", label: "My own letterhead", how: "A photo or scan of a letterhead you already have. Your typed text is fitted inside it." },
];
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read that picture")); i.src = src; });
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read that picture")); r.readAsDataURL(f); });

export default function ScanClean() {
  const [kind, setKind] = useState<KeepKind>("signature"); const [src, setSrc] = useState<string | null>(null); const [wh, setWh] = useState<[number, number]>([0, 0]);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [mine, setMine] = useState<ReturnType<typeof readKeepers>>({}); const pick = useRef<HTMLInputElement>(null); const cam = useRef<HTMLInputElement>(null);
  useEffect(() => { const k = new URLSearchParams(location.search).get("kind") as KeepKind | null; if (k && KINDS.some((x) => x.id === k)) setKind(k); setMine(readKeepers()); }, []);
  const info = KINDS.find((k) => k.id === kind)!; const has = !!mine[kind];
  async function process(f: File | undefined) {
    if (!f) return; setErr(""); setMsg(""); setSrc(null); setBusy("Cleaning the picture…");
    try {
      let out: string;
      if (kind === "signature") out = await signatureFromPhoto(f);
      else if (kind === "logo" || kind === "stamp") out = await removePaper(f);
      else if (kind === "passport") {
        const im = await loadImg(await fileUrl(f)); const sc = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
        try { const { cutOut } = await import("../../../lib/cutout"); out = (await cutOut(c)).toDataURL("image/png"); } catch { throw new Error("I could not remove the background. It needs internet the first time. Check your connection and try again."); }
      } else { const im = await loadImg(await fileUrl(f)); const sc = Math.min(1, 1600 / im.naturalWidth); const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL("image/jpeg", 0.88); }
      const im2 = await loadImg(out); setWh([im2.naturalWidth, im2.naturalHeight]); setSrc(out);
    } catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); if (pick.current) pick.current.value = ""; if (cam.current) cam.current.value = ""; }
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
    <main className="wrap" style={{ maxWidth: 640 }}>
      <p style={{ margin: 0 }}><a href="/studio">← Studio</a></p>
      <h1>Scan and clean</h1>
      <p className="muted">Photograph or pick a signature, logo, stamp, passport photo or your own letterhead. I clean it and you save it. Only one of each is kept as “mine”. Saving a new one replaces the old one.</p>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }} role="tablist" aria-label="What is it">{KINDS.map((k) => <button key={k.id} type="button" role="tab" aria-selected={kind === k.id} className={kind === k.id ? "bt sm" : "bt ghost sm"} onClick={() => { setKind(k.id); setSrc(null); setMsg(""); setErr(""); }} style={{ margin: 0 }}>{k.ico} {k.label}</button>)}</div>
      <section className="card" style={{ padding: ".7rem", margin: ".7rem 0", display: "grid", gap: ".5rem" }}>
        <p style={{ margin: 0 }}>{info.how}</p>
        {has && <div style={{ display: "flex", gap: ".6rem", alignItems: "center" }}><img src={mine[kind]!.src} alt={`My saved ${KEEP_NAME[kind]}`} style={{ height: 52, maxWidth: 120, objectFit: "contain", background: "#f3f6f4", borderRadius: 6 }} /><span className="muted" style={{ flex: 1 }}>This is my saved {KEEP_NAME[kind]} now.</span><button type="button" className="bt ghost sm" onClick={() => { unkeep(kind); setMine(readKeepers()); }}>Forget it</button></div>}
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={() => cam.current?.click()} disabled={!!busy}>📷 Take a photo</button><button type="button" className="bt ghost" onClick={() => pick.current?.click()} disabled={!!busy}>Pick from my phone</button>
        </div>
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={(e) => void process(e.target.files?.[0])} /><input ref={pick} type="file" accept="image/*" hidden aria-label="Pick a picture" onChange={(e) => void process(e.target.files?.[0])} />
        {busy && <p role="status" className="muted" style={{ margin: 0 }}>{busy}</p>}{err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}{msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
        {src && <>
          <div style={{ background: "repeating-conic-gradient(#e6ece9 0% 25%, #fff 0% 50%) 0 0/16px 16px", borderRadius: 8, padding: 8, textAlign: "center" }}><img src={src} alt="Cleaned picture" style={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain" }} /></div>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={save}>{has ? `Save as my ${KEEP_NAME[kind]} (replaces the old one)` : `Save as my ${KEEP_NAME[kind]}`}</button>
            <button type="button" className="bt ghost" onClick={async () => { const b = await (await fetch(src)).blob(); download(b, `${KEEP_NAME[kind].replace(/\s+/g, "-")}.${b.type.includes("png") ? "png" : "jpg"}`); }}>Download</button><button type="button" className="bt ghost" onClick={() => setSrc(null)}>Try another</button></div>
          <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>To use a different one just once, for someone else, open Type a document and tap “Use another just now”. That one is not saved.</p></>}
      </section>
    </main>
  );
}
