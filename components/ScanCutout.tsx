"use client";
import { useEffect, useRef, useState } from "react";
import CutoutEditor from "./CutoutEditor";
import ShareSheet from "./ShareSheet";
import { download } from "../lib/scan";
import { KEEP_NAME, allKinds, keep, type KeepKind } from "../lib/keepers";

const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read that picture")); r.readAsDataURL(f); });
type Auto = "solid" | "paper" | "person" | "none";
/** Remove the background from any picture: a logo, a signature or stamp on paper, a person. Fix the edges by hand, then download, share, or keep it as my signature, logo, stamp or passport photo. */
export default function ScanCutout({ embedded = false }: { embedded?: boolean }) {
  const [orig, setOrig] = useState(""); const [auto, setAuto] = useState<Auto>("solid"); const [res, setRes] = useState<null | { src: string; w: number; h: number }>(null); const [edit, setEdit] = useState(false); const [share, setShare] = useState(false);
  const [saveAs, setSaveAs] = useState<string>("logo"); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const pick = useRef<HTMLInputElement>(null); const cam = useRef<HTMLInputElement>(null); const [kinds, setKinds] = useState<string[]>([]);
  useEffect(() => { setKinds(allKinds().filter((k) => k !== "letterhead")); }, []);
  async function chosen(f: File | undefined) { if (!f) return; setErr(""); setMsg(""); try { setOrig(await fileUrl(f)); setRes(null); setEdit(true); } catch (e) { setErr((e as Error).message); } if (pick.current) pick.current.value = ""; if (cam.current) cam.current.value = ""; }
  function save() { if (!res) return; setErr(""); try { keep(saveAs as KeepKind, { src: res.src, w: res.w, h: res.h, name: "Saved by me" }); setMsg(`Saved as my ${KEEP_NAME[saveAs as KeepKind] || saveAs}. You will find “Use my ${KEEP_NAME[saveAs as KeepKind] || saveAs}” in your documents.`); } catch (e) { setErr((e as Error).message); } }
  return <main className={embedded ? undefined : "wrap"} style={embedded ? undefined : { maxWidth: 600 }}>
    <p className="muted">Take the background off any picture: your logo, a signature or stamp on paper, a person, anything. I cut it out by myself first. If the edges are rough, fix them like in Word, Photo Lab or Canva: paint over what to remove, paint over what to keep, tap a colour, or draw round it with the pen. Your letterhead does not need this: keep its white space as it is.</p>
    <section className="card" style={{ display: "grid", gap: ".6rem" }}>
      <label style={{ margin: 0 }}>What is the picture?<select value={auto} onChange={(e) => setAuto(e.target.value as Auto)}><option value="solid">A logo or drawing on a plain background</option><option value="paper">A signature or stamp on white paper</option><option value="person">A person or a photo with things behind</option><option value="none">Something else (I will mark it myself)</option></select></label>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={() => pick.current?.click()}>🖼 Pick a picture from my device</button><button type="button" className="bt ghost" onClick={() => cam.current?.click()}>📷 Take a photo</button></div>
      <input ref={pick} type="file" accept="image/*" hidden aria-label="Pick a picture to remove the background from" onChange={(e) => void chosen(e.target.files?.[0])} /><input ref={cam} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo to remove the background from" onChange={(e) => void chosen(e.target.files?.[0])} />
      {err && <p className="err" role="alert">{err}</p>}
      {res && <>
        <img src={res.src} alt="The picture with its background removed" style={{ width: "100%", maxWidth: 320, justifySelf: "center", borderRadius: 6, border: "1px solid #d6dfdb", backgroundImage: "conic-gradient(#ddd 25%,#f4f4f4 0 50%,#ddd 0 75%,#f4f4f4 0)", backgroundSize: "16px 16px" }} />
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={() => setEdit(true)}>✂ Fix the edges again</button><button type="button" className="bt ghost" onClick={async () => download(await (await fetch(res.src)).blob(), "background-removed.png")}>⬇ Download (PNG)</button><button type="button" className="bt ghost" onClick={() => setShare(true)}>↗ Share</button></div>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "end" }}><label style={{ margin: 0 }}>Keep it as my<select value={saveAs} onChange={(e) => setSaveAs(e.target.value)}>{kinds.map((k) => <option key={k} value={k}>{KEEP_NAME[k as KeepKind] || k}</option>)}</select></label><button type="button" className="bt ghost" onClick={save}>Save</button></div>
        {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      </>}
    </section>
    {edit && orig && <CutoutEditor orig={orig} auto={auto} onClose={() => setEdit(false)} onDone={(src, w, h) => { setRes({ src, w, h }); setEdit(false); setMsg(""); }} />}
    {share && res && <ShareSheet title="Share" options={[{ id: "png", label: "Picture (PNG, see-through)", hint: "Keeps the empty background", make: async () => ({ blob: await (await fetch(res.src)).blob(), name: "background-removed.png" }) }]} onClose={() => setShare(false)} />}
  </main>;
}
