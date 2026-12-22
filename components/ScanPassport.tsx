"use client";
import { useEffect, useRef, useState } from "react";
import { keep, readKeepers } from "../lib/keepers";
import { download } from "../lib/scan";

const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read that picture")); i.src = src; });
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read that picture")); r.readAsDataURL(f); });
const BGS: [string, string][] = [["#ffffff", "White"], ["#dbe9f7", "Light blue"], ["#e6e6e6", "Light grey"]];

/** A first, simple passport photo: the person is cut out, put on a plain background and framed 35 x 45 mm. A fuller version comes later. */
export default function ScanPassport({ embedded = false }: { embedded?: boolean }) {
  const [cut, setCut] = useState<HTMLCanvasElement | null>(null); const [bg, setBg] = useState("#ffffff"); const [zoom, setZoom] = useState(1); const [up, setUp] = useState(0);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [out, setOut] = useState(""); const cam = useRef<HTMLInputElement>(null); const pick = useRef<HTMLInputElement>(null); const [has, setHas] = useState(false);
  useEffect(() => { setHas(!!readKeepers().passport); }, []);
  async function process(f: File | undefined) {
    if (!f) return; setErr(""); setMsg(""); setOut(""); setBusy("Removing the background…");
    try {
      const im = await loadImg(await fileUrl(f)); const sc = Math.min(1, 1100 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
      let r: HTMLCanvasElement; try { const { cutOut } = await import("../lib/cutout"); r = await cutOut(c); } catch { throw new Error("I could not remove the background. It needs internet the first time. Check your connection and try again."); }
      setCut(r); setZoom(1); setUp(0);
    } catch (e) { setErr((e as Error).message || "Could not use that photo"); } finally { setBusy(""); if (cam.current) cam.current.value = ""; if (pick.current) pick.current.value = ""; }
  }
  useEffect(() => { // frame: 35 x 45 mm at 600 px wide; the person fills the frame and sits slightly up
    if (!cut) { setOut(""); return; }
    const W = 600, H = Math.round(W * 45 / 35); const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!; x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const s = Math.max(W / cut.width, H / cut.height) * zoom; const dw = cut.width * s, dh = cut.height * s; x.drawImage(cut, (W - dw) / 2, H - dh - up * H * 0.3, dw, dh);
    setOut(c.toDataURL("image/jpeg", 0.92));
  }, [cut, bg, zoom, up]);
  function save() { if (!out) return; if (has && !confirm("This replaces your saved passport photo. Continue?")) return; try { keep("passport", { src: out, w: 600, h: 771, name: "Saved by me" }); setHas(true); setMsg("Saved as my passport photo. You will find “Use my passport photo” in your typing pages."); } catch (e) { setErr((e as Error).message); } }
  return (
    <main className={embedded ? undefined : "wrap"} style={embedded ? undefined : { maxWidth: 560 }}>
      {!embedded && <p style={{ margin: 0 }}><a href="/studio/scan">← Scan and pick</a></p>}
      {!embedded && <h1 style={{ margin: ".3rem 0" }}>Passport photo</h1>}
      <p className="muted">Stand in good light, face the phone, shoulders in view. I cut you out, put you on a plain background and frame it 35 × 45 mm.</p>
      <section className="card" style={{ display: "grid", gap: ".6rem" }}>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={() => cam.current?.click()} disabled={!!busy}>📷 Take a photo</button><button type="button" className="bt ghost" onClick={() => pick.current?.click()} disabled={!!busy}>Pick from my phone</button></div>
        <input ref={cam} type="file" accept="image/*" capture="user" hidden aria-label="Take a photo" onChange={(e) => void process(e.target.files?.[0])} /><input ref={pick} type="file" accept="image/*" hidden aria-label="Pick a picture" onChange={(e) => void process(e.target.files?.[0])} />
        {busy && <p role="status" className="muted" style={{ margin: 0 }}>{busy}</p>}{err && <p className="err" role="alert">{err}</p>}{msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
        {out && <>
          <img src={out} alt="Your passport photo" style={{ width: "100%", maxWidth: 300, justifySelf: "center", border: "1px solid #d6dfdb", borderRadius: 4 }} />
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }} role="group" aria-label="Background">{BGS.map(([c, n]) => <button key={c} type="button" className={bg === c ? "bt sm" : "bt ghost sm"} aria-pressed={bg === c} onClick={() => setBg(c)} style={{ margin: 0 }}>{n}</button>)}</div>
          <label style={{ margin: 0 }}>Bigger or smaller<input type="range" aria-label="Size of me in the frame" min={0.7} max={1.6} step={0.02} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
          <label style={{ margin: 0 }}>Higher or lower<input type="range" aria-label="Move me up or down" min={-1} max={1} step={0.05} value={up} onChange={(e) => setUp(Number(e.target.value))} /></label>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={save}>{has ? "Save as my passport photo (replaces the old one)" : "Save as my passport photo"}</button><button type="button" className="bt ghost" onClick={async () => download(await (await fetch(out)).blob(), "passport-photo.jpg")}>Download</button></div>
        </>}
      </section>
    </main>
  );
}
