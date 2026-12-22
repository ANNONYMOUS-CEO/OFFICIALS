"use client";
import { useRef, useState } from "react";
import { useBackLayer } from "../lib/backlayer";
import { cleanFor, type Pic } from "../lib/cleanpic";
import { cloudShelf, cloudShelfPull, listShelf, type ShelfItem } from "../lib/shelf";
import { readKeepers } from "../lib/keepers";
import { signedIn } from "../lib/cloud";
import { designPicture, listMyDesigns, type DesignRow } from "../lib/designimg";
/** "Where is it from?": the one question asked every time something is added. The answer is a picture, handed back. */
export default function SourceSheet({ kind, name, onPick, onClose }: { kind: string; name: string; onPick: (p: Pic) => void | Promise<void>; onClose: () => void }) {
  useBackLayer(true, onClose);
  const [view, setView] = useState<"menu" | "app" | "cloud" | "studio">("menu"); const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const [app, setApp] = useState<{ label: string; src: string; w?: number; h?: number }[]>([]); const [cloud, setCloud] = useState<{ id: string; label: string }[]>([]); const [designs, setDesigns] = useState<DesignRow[]>([]);
  const file = useRef<HTMLInputElement>(null); const online = typeof window !== "undefined" && signedIn();
  async function give(p: Pic) { try { await onPick(p); onClose(); } catch (e) { setErr((e as Error).message || "Could not use that one"); } }
  async function fromFile(f?: File) { if (!f) return; setErr(""); setBusy("Cleaning the picture…"); try { await give(await cleanFor(kind, f)); } catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); if (file.current) file.current.value = ""; } }
  async function openApp() { setView("app"); const main = readKeepers()[kind]; const sh: ShelfItem[] = await listShelf(kind); setApp([...(main ? [{ label: "My main one", src: main.src, w: main.w, h: main.h }] : []), ...sh.map((x) => ({ label: x.label, src: x.src, w: x.w, h: x.h }))]); }
  async function openCloud() { setView("cloud"); setBusy("Looking in your cloud…"); try { setCloud(await cloudShelf(kind)); } catch (e) { setErr((e as Error).message || "Could not reach your cloud."); } finally { setBusy(""); } }
  async function openStudio() { setView("studio"); setBusy("Looking at your Studio designs…"); try { setDesigns(await listMyDesigns()); } catch (e) { setDesigns([]); setErr((e as Error).message || "Could not reach your Studio. Check your internet and sign in."); } finally { setBusy(""); } }
  const Big = (ico: string, t: string, sub: string, f: () => void, dis = false) => <button type="button" className="qs-item" style={{ textAlign: "left" }} onClick={f} disabled={dis} aria-label={t}><span className="ico" aria-hidden="true">{ico}</span><span style={{ flex: 1 }}><b>{t}</b><br /><span className="muted">{sub}</span></span></button>;
  return <div className="sheet" role="dialog" aria-modal="true" aria-label={`Where is the ${name} from?`} style={{ zIndex: 230 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="sheet-in" style={{ maxWidth: "36rem", display: "grid", gap: ".5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>{view === "menu" ? `Where is the ${name} from?` : "Pick one"}</h2><button type="button" className="bt ghost sm" aria-label={view === "menu" ? "Close" : "Back"} onClick={view === "menu" ? onClose : () => { setView("menu"); setErr(""); }}>{view === "menu" ? "✕" : "← Back"}</button></div>
      {err && <p className="err" role="alert">{err}</p>}{busy && <p role="status" className="muted">{busy}</p>}
      {view === "menu" && <>
        {Big("📱", "From my device files or gallery", "Pick a photo or a picture from your device", () => file.current?.click())}
        {Big("📦", "From this app's saved things", "What you already saved here", () => void openApp())}
        {Big("🎨", "From my Studio", "A design you made in the Studio", () => void openStudio())}
        {Big("☁", "From my cloud", online ? "Your cloud storage" : "Sign in to use your cloud", () => void openCloud(), !online)}
        <a className="qs-item" href={`/studio/scan?tab=mine&kind=${kind}`} style={{ textAlign: "left" }}><span className="ico" aria-hidden="true">📷</span><span style={{ flex: 1 }}><b>Scan a new one</b><br /><span className="muted">Take a photo and I clean it for you</span></span></a>
      </>}
      {view === "app" && (app.length === 0 ? <p className="muted">Nothing saved here yet for the {name}.</p> : app.map((a, i) => <button key={i} type="button" className="qs-item" style={{ textAlign: "left", display: "flex", gap: ".6rem", alignItems: "center" }} aria-label={`Pick ${a.label}`} onClick={() => void give(a)}><img src={a.src} alt="" style={{ height: kind === "letterhead" ? 52 : 40, maxWidth: 110, objectFit: kind === "letterhead" ? "cover" : "contain", background: "#fff", borderRadius: 6 }} /><b>{a.label}</b></button>))}
      {view === "cloud" && !busy && (cloud.length === 0 ? <p className="muted">Nothing in your cloud for the {name} yet.</p> : cloud.map((c) => <button key={c.id} type="button" className="qs-item" style={{ textAlign: "left" }} aria-label={`Pick ${c.label} from my cloud`} onClick={async () => { setBusy("Copying…"); try { const d = await cloudShelfPull(c.id); await give(d); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); } }}><b>{c.label}</b></button>))}
      {view === "studio" && !busy && (designs.length === 0 ? <p className="muted">{err ? "" : <>No Studio designs found. <a href="/studio/designs">Open the Studio</a> and make one first.</>}</p> : designs.map((d) => <button key={d.id} type="button" className="qs-item" style={{ textAlign: "left" }} aria-label={`Pick ${d.name}`} onClick={async () => { setBusy("Getting your design…"); try { const r = await designPicture(d.id); await give({ src: r.src, w: r.w, h: r.h }); } catch (e) { setErr((e as Error).message || "Could not get that design"); } finally { setBusy(""); } }}><b>{d.name}</b>{(d as { from?: string }).from && <span className="muted"> · {(d as { from?: string }).from}</span>}</button>))}
      <input ref={file} type="file" accept="image/*" hidden aria-label={`Pick a ${name} from my device`} onChange={(e) => void fromFile(e.target.files?.[0])} />
    </div></div>;
}
