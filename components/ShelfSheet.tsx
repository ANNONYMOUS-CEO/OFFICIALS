"use client";
import { useBackLayer } from "../lib/backlayer";
import { useCallback, useEffect, useRef, useState } from "react";
import { addShelf, cloudShelf, cloudShelfPull, deleteShelf, listShelf, shelfToCloud, type ShelfItem } from "../lib/shelf";
import { signedIn } from "../lib/cloud";
import { loadScaled, toJpeg } from "../lib/scan";
import { signatureFromPhoto } from "../lib/signature";
import { loadImg, removePaper } from "../lib/layers";
type Pic = { src: string; w?: number; h?: number };
/** "Choose another one": pick from everything saved (this device or the cloud), add one from the device, or keep the current main one on the shelf for later. */
export default function ShelfSheet({ kind, name, main, onOnce, onMain, onClose }: { kind: string; name: string; main?: Pic; onOnce: (p: Pic) => void; onMain: (p: Pic) => void; onClose: () => void }) {
  useBackLayer(true, onClose);

  const [items, setItems] = useState<ShelfItem[]>([]); const [cloud, setCloud] = useState<{ id: string; label: string }[] | null>(null);
  const [label, setLabel] = useState(""); const [toCloud, setToCloud] = useState(false); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null); const online = typeof window !== "undefined" && signedIn();
  const load = useCallback(async () => setItems(await listShelf(kind)), [kind]);
  useEffect(() => { void load(); }, [load]);
  async function clean(f: File): Promise<Pic> {
    if (kind === "letterhead") { const c = await loadScaled(f, 1600); return { src: toJpeg(c, 1600, 0.85), w: c.width, h: c.height }; }
    const src = kind === "signature" ? await signatureFromPhoto(f) : await removePaper(f); try { const im = await loadImg(src); return { src, w: im.naturalWidth, h: im.naturalHeight }; } catch { return { src }; }
  }
  async function saveIt(p: Pic, lab: string) { const it = await addShelf(kind, lab, p.src, p.w, p.h); if (toCloud && online) { try { await shelfToCloud(it); } catch (e) { setErr((e as Error).message || "Could not copy it to your cloud."); } } await load(); return it; }
  async function fromPhone(f: File | undefined) {
    if (!f) return; setErr(""); setMsg(""); setBusy("Cleaning the picture…");
    try { const p = await clean(f); if (label.trim()) { await saveIt(p, label); setMsg(`Saved on the shelf as “${label.trim()}”.`); setLabel(""); } else { onOnce(p); onClose(); } }
    catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); if (file.current) file.current.value = ""; }
  }
  async function shelveMain() { if (!main) return; setErr(""); try { await saveIt(main, label || "My main one"); setMsg(`My main ${name} is on the shelf${label.trim() ? ` as “${label.trim()}”` : ""}.`); setLabel(""); } catch (e) { setErr((e as Error).message); } }
  async function showCloud() { setErr(""); setBusy("Looking in your cloud…"); try { setCloud(await cloudShelf(kind)); } catch (e) { setErr((e as Error).message || "Could not reach your cloud."); } finally { setBusy(""); } }
  async function pull(id: string) { setBusy("Copying to this device…"); try { await cloudShelfPull(id); await load(); setMsg("Copied to this device's shelf."); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); } }
  return <div className="sheet" role="dialog" aria-modal="true" aria-label={`Choose another ${name}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="sheet-in" style={{ maxWidth: "42rem", display: "grid", gap: ".6rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>Choose another {name}</h2><button type="button" className="bt ghost sm" onClick={onClose} aria-label="Close">✕</button></div>
      {err && <p className="err" role="alert">{err}</p>}{busy && <p className="muted" role="status">{busy}</p>}{msg && <p className="muted" role="status">{msg}</p>}
      <h3 style={{ margin: 0, fontSize: "1rem" }}>In the app (saved on this device)</h3>
      {items.length === 0 && <p className="muted" style={{ margin: 0 }}>Nothing on the shelf yet. Add one below, or put my main one on the shelf.</p>}
      {items.map((it) => <div key={it.id} className="card" style={{ padding: ".5rem", display: "grid", gap: ".35rem" }}>
        <div style={{ display: "flex", gap: ".6rem", alignItems: "center" }}><img src={it.src} alt="" style={{ height: kind === "letterhead" ? 56 : 44, maxWidth: 110, objectFit: kind === "letterhead" ? "cover" : "contain", background: "#fff", borderRadius: 6 }} /><b style={{ overflowWrap: "anywhere" }}>{it.label}</b></div>
        <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }}>
          <button type="button" className="bt sm" aria-label={`Use ${it.label} just now`} onClick={() => { onOnce(it); onClose(); }} style={{ margin: 0 }}>Use just now</button>
          <button type="button" className="bt ghost sm" aria-label={`Make ${it.label} my main one`} onClick={() => { onMain(it); onClose(); }} style={{ margin: 0 }}>Make it my main one</button>
          {online && <button type="button" className="bt ghost sm" aria-label={`Copy ${it.label} to my cloud`} onClick={async () => { try { await shelfToCloud(it); setMsg(`“${it.label}” is in your cloud too.`); } catch (e) { setErr((e as Error).message || "Could not copy it."); } }} style={{ margin: 0 }}>Copy to my cloud</button>}
          <button type="button" className="bt ghost sm" aria-label={`Delete ${it.label} from the shelf`} onClick={async () => { await deleteShelf(it.id); await load(); }} style={{ margin: 0 }}>Delete</button></div></div>)}
      <h3 style={{ margin: 0, fontSize: "1rem" }}>Add one</h3>
      <label style={{ margin: 0 }}>Whose is it? (a customer or a name, optional)<input aria-label="Name for this one" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="For example: Mr Okoro" /></label>
      {online && <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={toCloud} onChange={(e) => setToCloud(e.target.checked)} />Keep a copy in my cloud too</label>}
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
        <button type="button" className="bt" onClick={() => file.current?.click()}>📱 From my device files or gallery</button>
        <a className="bt ghost" href={`/studio/scan?tab=mine&kind=${kind}`}>🎨 From the Studio</a>
        {main && <button type="button" className="bt ghost" onClick={() => void shelveMain()}>Put my main one on the shelf</button>}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>With a name filled in, the picture goes on the shelf. With no name, it is used just now and not kept.</p>
      <input ref={file} type="file" accept="image/*" hidden aria-label={`Pick a ${name} from my device`} onChange={(e) => void fromPhone(e.target.files?.[0])} />
      <h3 style={{ margin: 0, fontSize: "1rem" }}>In my cloud</h3>
      {!online ? <p className="muted" style={{ margin: 0 }}>Sign in to use your cloud shelf.</p> : cloud === null ? <button type="button" className="bt ghost" onClick={() => void showCloud()}>☁ Look in my cloud</button> :
        cloud.length === 0 ? <p className="muted" style={{ margin: 0 }}>Nothing in your cloud for this yet.</p> : cloud.map((c) => <div key={c.id} style={{ display: "flex", gap: ".5rem", alignItems: "center", justifyContent: "space-between" }}><b>{c.label}</b><button type="button" className="bt ghost sm" aria-label={`Copy ${c.label} from my cloud`} onClick={() => void pull(c.id)} style={{ margin: 0 }}>Copy to this device</button></div>)}
    </div></div>;
}
