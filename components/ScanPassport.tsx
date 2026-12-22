"use client";
import BackLink from "./BackLink";
import { useEffect, useMemo, useRef, useState } from "react";
import { keep, readKeepers } from "../lib/keepers";
import { download } from "../lib/scan";
import CameraSheet from "./CameraSheet";
import ShareSheet, { type ShareOption } from "./ShareSheet";
import { BGS, PAPERS, SIZES, bestGrid, cellOrder, framingProblems, gridFor, maxGrid, planCrop, renderPhoto, sheetPdf, sheetPicture } from "../lib/passportphoto";
import type { Analysis } from "../lib/passportml";

const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read that picture")); i.src = src; });
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read that picture")); r.readAsDataURL(f); });
const MM600 = 600 / 25.4;

/** Passport photo: snap or pick, I cut you out, frame the head to the Nigerian 35 x 45 mm rules, put you on the colour you choose, clean the light and skin a little, then give one photo or a sheet to print and cut. */
export default function ScanPassport({ embedded = false }: { embedded?: boolean }) {
  const [an, setAn] = useState<Analysis | null>(null); const [bg, setBg] = useState("#ffffff"); const [sizeId, setSizeId] = useState("ng");
  const [adj, setAdj] = useState({ zoom: 1, up: 0, side: 0 }); const [bright, setBright] = useState(1); const [smooth, setSmooth] = useState(0.35); const [straight, setStraight] = useState(true);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [cam, setCam] = useState<null | "user" | "environment">(null); const pick = useRef<HTMLInputElement>(null); const [has, setHas] = useState(false);
  const [edit, setEdit] = useState<"auto" | "manual">("auto"); const [autoFix, setAutoFix] = useState(true); const [moreBg, setMoreBg] = useState(false); const [mode, setMode] = useState<"one" | "sheet">("one"); const [shelf, setShelf] = useState<{ id: number; url: string }[]>([]);
  const [paperId, setPaperId] = useState("a4"); const [cols, setCols] = useState(4); const [rows, setRows] = useState(5); const [fill, setFill] = useState<string>("all"); const [copies, setCopies] = useState<Record<number, number>>({}); const [lines, setLines] = useState(true); const [sheetUrl, setSheetUrl] = useState("");
  useEffect(() => { setHas(!!readKeepers().passport); }, []);
  const size = SIZES.find((z) => z.id === sizeId) || SIZES[0]; const paper = PAPERS.find((z) => z.id === paperId) || PAPERS[0];
  async function process(f: File | undefined) {
    if (!f) return; setErr(""); setMsg(""); setAn(null); setBusy("Finding you and removing the background…");
    try {
      const im = await loadImg(await fileUrl(f)); const sc = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
      let r: Analysis; try { const { analyse } = await import("../lib/passportml"); r = await analyse(c); } catch { throw new Error("I could not find you in the photo or remove the background. It needs internet the first time. Check your connection and try again."); }
      setAn(r); setAdj({ zoom: 1, up: 0, side: 0 }); setBright(1); setSmooth(0.35); setStraight(true); setAutoFix(true); setEdit("auto");
    } catch (e) { setErr((e as Error).message || "Could not use that photo"); } finally { setBusy(""); if (pick.current) pick.current.value = ""; }
  }
  const problems = useMemo(() => (an ? framingProblems({ w: an.cut.width, h: an.cut.height, crownY: an.crownY, subject: an.subject, face: an.face, headL: an.headL, headR: an.headR }) : []), [an]);
  const photo = useMemo(() => { // the finished photo, at 600 dots per inch
    if (!an || !an.face) return null; const W = Math.round(size.w * MM600), H = Math.round(size.h * MM600);
    return renderPhoto(an.cut, planCrop(an.crownY, an.face, size, W, H, adj, straight), size, bg, { bright, smooth, auto: autoFix }, W, H);
  }, [an, size, adj, straight, bg, bright, smooth, autoFix]);
  const photoUrl = useMemo(() => (photo ? photo.toDataURL("image/jpeg", 0.95) : ""), [photo]);
  const sheetPhotos = shelf.length ? shelf.map((s) => s.url) : photoUrl ? [photoUrl] : [];
  const mx = maxGrid(paper, size); const grid = gridFor(paper, size, Math.min(cols, mx.cols), Math.min(rows, mx.rows)) || gridFor(paper, size, 1, 1)!; const cap = grid.cols * grid.rows; const fillN = fill === "all" ? cap : Math.min(Number(fill), cap);
  const copiesArr = shelf.length > 1 ? shelf.map((x, i) => copies[x.id] ?? Math.floor(fillN / shelf.length) + (i < fillN % shelf.length ? 1 : 0)) : undefined; const copiesSum = copiesArr ? copiesArr.reduce((x, y) => x + y, 0) : 0;
  const order = cellOrder(grid, Math.max(1, sheetPhotos.length), fillN, copiesArr); const shown = order.length;
  const quick = (n: number) => { const g = bestGrid(paper, size, n); if (!g) return; setCols(g.cols); setRows(g.rows); setFill(String(n)); setCopies({}); };
  useEffect(() => { // a small picture of the sheet to look at
    if (mode !== "sheet" || !sheetPhotos.length) { setSheetUrl(""); return; } let live = true;
    void Promise.all(sheetPhotos.map(loadImg)).then((ims) => { if (!live) return; const cs = ims.map((im) => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d")!.drawImage(im, 0, 0); return c; }); setSheetUrl(sheetPicture(cs, paper, size, grid, order, lines, 4).toDataURL("image/jpeg", 0.85)); });
    return () => { live = false; };
  }, [mode, sheetPhotos.join("|").length, shelf.length, photoUrl, paperId, cols, rows, fill, lines, sizeId, JSON.stringify(copiesArr)]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = `passport-photo-${size.w}x${size.h}mm`;
  const [shareOpen, setShareOpen] = useState(false);
  const png = (u: string) => new Promise<Blob>((res, rej) => { void loadImg(u).then((im) => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d")!.drawImage(im, 0, 0); c.toBlob((b) => (b ? res(b) : rej(new Error("Could not make the picture"))), "image/png"); }); });
  const onePdf = async () => { const { jsPDF } = await import("jspdf"); const d = new jsPDF({ unit: "mm", format: [size.w, size.h], orientation: "p" }); d.addImage(photoUrl, "JPEG", 0, 0, size.w, size.h); return d.output("blob"); };
  const sheetJpg = async () => { const ims = await Promise.all(sheetPhotos.map(loadImg)); const cs = ims.map((im) => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d")!.drawImage(im, 0, 0); return c; }); return sheetPicture(cs, paper, size, grid, order, lines); };
  const shareOptions = (): ShareOption[] => mode === "one"
    ? [{ id: "jpg", label: "Picture (JPEG)", hint: `${size.w} × ${size.h} mm, ready to upload or print`, make: async () => ({ blob: await blobOf(photoUrl), name: `${base}.jpg` }) }, { id: "png", label: "Picture (PNG)", make: async () => ({ blob: await png(photoUrl), name: `${base}.png` }) }, { id: "pdf", label: "PDF", hint: "One photo at its exact size", make: async () => ({ blob: await onePdf(), name: `${base}.pdf` }) }]
    : [{ id: "pdf", label: "PDF sheet", hint: `${shown} photos on ${paper.label}, print at 100% size`, make: async () => ({ blob: await pdf(), name: `${base}-sheet.pdf` }) }, { id: "jpg", label: "Picture (JPEG)", hint: "The whole sheet as one picture", make: async () => ({ blob: await new Promise<Blob>((res, rej) => { void sheetJpg().then((c) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not make the picture"))), "image/jpeg", 0.95)); }), name: `${base}-sheet.jpg` }) }, { id: "png", label: "Picture (PNG)", make: async () => ({ blob: await new Promise<Blob>((res, rej) => { void sheetJpg().then((c) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not make the picture"))), "image/png")); }), name: `${base}-sheet.png` }) }];
  const blobOf = async (u: string) => (await fetch(u)).blob();
  const pdf = () => sheetPdf(sheetPhotos, paper, size, grid, order, lines);
  async function print() { try { const b = await pdf(); const u = URL.createObjectURL(b); const w = window.open(u, "_blank"); if (!w) { setErr("Your browser stopped the print window. Allow pop-ups, or download the PDF and print it."); return; } setMsg("The PDF opened. Print it from there at 100% size, not “fit to page”."); } catch (e) { setErr((e as Error).message); } }
  function save() { if (!photoUrl) return; if (has && !confirm("This replaces your saved passport photo. Continue?")) return; try { keep("passport", { src: photoUrl, w: Math.round(size.w * MM600), h: Math.round(size.h * MM600), name: "Saved by me" }); setHas(true); setMsg("Saved as my passport photo. You will find “Use my passport photo” in your typing pages."); } catch (e) { setErr((e as Error).message); } }
  const S = (k: keyof typeof adj, v: number) => setAdj((a) => ({ ...a, [k]: v }));
  return (
    <main className={embedded ? undefined : "wrap"} style={embedded ? undefined : { maxWidth: 600 }}>
      {!embedded && <p style={{ margin: 0 }}><BackLink href="/studio/scan">← Scan and pick</BackLink></p>}
      {!embedded && <h1 style={{ margin: ".3rem 0" }}>Passport photo</h1>}
      <p className="muted">Snap yourself with the front or back camera, or pick a photo. I find your face, remove the background, frame it to the Nigerian passport size (35 × 45 mm, face 70 to 80% of the photo), brighten and smooth it. I do not redraw your face: your eyes and features stay exactly yours.</p>
      <section className="card" style={{ display: "grid", gap: ".6rem" }}>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={() => setCam("user")} disabled={!!busy}>🤳 Front camera</button>
          <button type="button" className="bt" onClick={() => setCam("environment")} disabled={!!busy}>📷 Back camera</button>
          <button type="button" className="bt ghost" onClick={() => pick.current?.click()} disabled={!!busy}>🖼 Pick from my device</button>
        </div>
        <input ref={pick} type="file" accept="image/*" hidden aria-label="Pick a picture" onChange={(e) => void process(e.target.files?.[0])} />
        <p className="muted" style={{ margin: 0, fontSize: ".88rem" }}>Before you snap: face the light, hair off the forehead, both ears, chin and shoulders in view, no cap, look straight into the camera. If one part did not show, snap again with that part showing.</p>
        {busy && <p role="status" className="muted" style={{ margin: 0 }}>{busy}</p>}{err && <p className="err" role="alert">{err}</p>}
        {problems.length > 0 && <div role="alert" style={{ background: "#fff4e5", border: "1px solid #e0a040", borderRadius: 8, padding: ".6rem", color: "#5a3a00" }}><b>Please snap again:</b><ul style={{ margin: ".3rem 0 0 1.1rem", padding: 0 }}>{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>}
        {photo && <>
          <div style={{ display: "flex", gap: ".4rem" }} role="group" aria-label="What do you want">
            <button type="button" className={mode === "one" ? "bt sm" : "bt ghost sm"} aria-pressed={mode === "one"} onClick={() => setMode("one")} style={{ margin: 0 }}>One photo</button>
            <button type="button" className={mode === "sheet" ? "bt sm" : "bt ghost sm"} aria-pressed={mode === "sheet"} onClick={() => setMode("sheet")} style={{ margin: 0 }}>Sheet to print and cut</button>
          </div>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }} role="group" aria-label="How to edit">
            <button type="button" className={edit === "auto" ? "bt sm" : "bt ghost sm"} aria-pressed={edit === "auto"} onClick={() => { setEdit("auto"); setAdj({ zoom: 1, up: 0, side: 0 }); setBright(1); setSmooth(0.35); setStraight(true); setAutoFix(true); }} style={{ margin: 0 }}>✨ Automatic</button>
            <button type="button" className={edit === "manual" ? "bt sm" : "bt ghost sm"} aria-pressed={edit === "manual"} onClick={() => setEdit("manual")} style={{ margin: 0 }}>🎛 Edit it myself</button>
          </div>
          {edit === "auto" && <p className="muted" style={{ margin: 0, fontSize: ".88rem" }}>Done for you: your face found and framed to the passport rules, background changed, light and colour corrected, skin softened, picture sharpened. Just pick the background.</p>}
          <img src={photoUrl} alt="Your passport photo" style={{ width: "100%", maxWidth: 260, justifySelf: "center", border: "1px solid #d6dfdb", borderRadius: 4 }} />
          <div role="group" aria-label="Background colour" style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>{(edit === "manual" || moreBg ? BGS : BGS.filter(([c]) => ["#ffffff", "#2f6fb3", "#c62828"].includes(c))).map(([c, n]) => <button key={c} type="button" aria-label={`${n} background`} aria-pressed={bg === c} className={bg === c ? "bt sm" : "bt ghost sm"} onClick={() => setBg(c)} style={{ margin: 0, display: "inline-flex", gap: ".35rem", alignItems: "center" }}><span style={{ width: 16, height: 16, borderRadius: 3, background: c, border: "1px solid #888", display: "inline-block" }} />{n}</button>)}
            {edit === "auto" && !moreBg && <button type="button" className="bt ghost sm" onClick={() => setMoreBg(true)} style={{ margin: 0 }}>More colours…</button>}
            {(edit === "manual" || moreBg) && <label style={{ margin: 0, display: "inline-flex", gap: ".3rem", alignItems: "center" }}>Other colour<input type="color" aria-label="Pick another background colour" value={bg} onChange={(e) => setBg(e.target.value)} style={{ width: 40, height: 32, padding: 0 }} /></label>}</div>
          <label style={{ margin: 0 }}>Size<select value={sizeId} onChange={(e) => setSizeId(e.target.value)}>{SIZES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</select></label>
          {edit === "manual" && <>
            <label style={{ display: "flex", gap: ".5rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={autoFix} onChange={(e) => setAutoFix(e.target.checked)} />Fix the light, colour and sharpness for me</label>
            <label style={{ margin: 0 }}>Brightness<input type="range" aria-label="Brightness" min={0.8} max={1.3} step={0.02} value={bright} onChange={(e) => setBright(Number(e.target.value))} /></label>
            <label style={{ margin: 0 }}>Smooth the skin<input type="range" aria-label="Smooth the skin" min={0} max={1} step={0.05} value={smooth} onChange={(e) => setSmooth(Number(e.target.value))} /></label>
            <label style={{ margin: 0 }}>Bigger or smaller<input type="range" aria-label="Size of me in the frame" min={0.85} max={1.2} step={0.01} value={adj.zoom} onChange={(e) => S("zoom", Number(e.target.value))} /></label>
            <label style={{ margin: 0 }}>Higher or lower<input type="range" aria-label="Move me up or down" min={-1} max={1} step={0.05} value={adj.up} onChange={(e) => S("up", Number(e.target.value))} /></label>
            <label style={{ margin: 0 }}>Left or right<input type="range" aria-label="Move me left or right" min={-1} max={1} step={0.05} value={adj.side} onChange={(e) => S("side", Number(e.target.value))} /></label>
            <label style={{ display: "flex", gap: ".5rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={straight} onChange={(e) => setStraight(e.target.checked)} />Straighten my head if it is tilted</label></>}
          {mode === "one" ? <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            <button type="button" className="bt" onClick={async () => download(await blobOf(photoUrl), `${base}.jpg`)}>⬇ Download this photo</button>
            <button type="button" className="bt ghost" onClick={() => setShareOpen(true)}>↗ Share</button>
            <button type="button" className="bt ghost" onClick={save}>{has ? "Save as my passport photo (replaces the old one)" : "Save as my passport photo"}</button>
            <button type="button" className="bt ghost" onClick={() => { setShelf((l) => [...l, { id: Date.now(), url: photoUrl }]); setMode("sheet"); }}>＋ Put it on a sheet</button>
          </div> : <>
            <p style={{ margin: 0 }}><b>{shown} photos</b> on this sheet <span className="muted">({grid.cols} across, {grid.rows} down{shown < cap ? `, ${cap - shown} places left empty` : ""})</span></p>
            <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Every photo is exactly {size.w} × {size.h} mm. Gap between photos {grid.gap} mm, page margin {grid.margin} mm.{grid.gap === 0 ? " There is no gap here, so cut along the thin lines." : ""}</p>
            {sheetUrl && <img src={sheetUrl} alt="The sheet of passport photos to print" style={{ width: "100%", maxWidth: 360, justifySelf: "center", border: "1px solid #d6dfdb" }} />}
            <label style={{ margin: 0 }}>Paper<select value={paperId} onChange={(e) => setPaperId(e.target.value)}>{PAPERS.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</select></label>
            <div role="group" aria-label="How many photos" style={{ display: "flex", gap: ".35rem", flexWrap: "wrap", alignItems: "center" }}><span>How many:</span>{[4, 6, 8, 12, 16, 20, 24, 30, 32, 36, 40].filter((n) => n <= mx.cols * mx.rows).map((n) => <button key={n} type="button" className={shown === n && !copiesArr ? "bt sm" : "bt ghost sm"} aria-label={`Make it ${n} photos`} onClick={() => quick(n)} style={{ margin: 0, minWidth: 44 }}>{n}</button>)}</div>
            <div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap" }}>
              <label style={{ margin: 0 }}>Photos across<select value={grid.cols} onChange={(e) => { setCols(Number(e.target.value)); setFill("all"); setCopies({}); }}>{Array.from({ length: mx.cols }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
              <label style={{ margin: 0 }}>Photos down<select value={grid.rows} onChange={(e) => { setRows(Number(e.target.value)); setFill("all"); setCopies({}); }}>{Array.from({ length: mx.rows }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
              <label style={{ margin: 0 }}>Print<select value={fill === "all" ? "all" : String(fillN)} disabled={!!copiesArr} onChange={(e) => setFill(e.target.value)}><option value="all">All {cap} places</option>{[1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 30, 32].filter((n) => n < cap).map((n) => <option key={n} value={n}>Only {n}</option>)}</select></label>
            </div>
            <label style={{ display: "flex", gap: ".5rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={lines} onChange={(e) => setLines(e.target.checked)} />Thin lines to cut along</label>
            <div><b>Photos on this sheet</b> <span className="muted">(add more than one and choose how many copies of each, for example 16 of one and 4 of another)</span>
              <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", marginTop: ".3rem" }}>{shelf.map((s, i) => <span key={s.id} style={{ position: "relative", display: "inline-grid", gap: 2, justifyItems: "center" }}><img src={s.url} alt={`Photo ${i + 1} on the sheet`} style={{ height: 70, border: "1px solid #d6dfdb" }} /><button type="button" aria-label={`Take photo ${i + 1} off the sheet`} onClick={() => setShelf((l) => l.filter((x) => x.id !== s.id))} style={{ position: "absolute", top: -8, right: -8, width: 26, height: 26, borderRadius: "50%", margin: 0, padding: 0 }}>✕</button>{copiesArr && <label style={{ margin: 0, fontSize: ".8rem" }}>Copies<input type="number" aria-label={`Copies of photo ${i + 1}`} min={0} max={cap} value={copiesArr[i]} onChange={(e) => setCopies((m) => ({ ...m, [s.id]: Math.max(0, Math.min(cap, Number(e.target.value) || 0)) }))} style={{ width: 56 }} /></label>}</span>)}
                {!shelf.length && <span className="muted">This photo is used for the whole sheet.</span>}</div>
              {copiesArr && <p className="muted" style={{ margin: ".3rem 0 0" }}>{copiesSum} copies asked for. {copiesSum > cap ? <>That is more than this sheet holds ({cap}). </> : ""}<button type="button" className="bt ghost sm" onClick={() => { const g = bestGrid(paper, size, Math.max(1, copiesSum)); if (g) { setCols(g.cols); setRows(g.rows); setFill("all"); } }} style={{ margin: 0 }}>Make the sheet fit these copies</button></p>}
              <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", marginTop: ".4rem" }}>
                <button type="button" className="bt ghost sm" onClick={() => setShelf((l) => [...l, { id: Date.now(), url: photoUrl }])} style={{ margin: 0 }}>＋ Add this photo to the sheet</button>
                <button type="button" className="bt ghost sm" onClick={() => { setAn(null); setMode("one"); }} style={{ margin: 0 }}>Take another person or look</button></div></div>
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
              <button type="button" className="bt" onClick={async () => download(await pdf(), `${base}-sheet.pdf`)}>⬇ Download sheet (PDF)</button>
              <button type="button" className="bt ghost" onClick={async () => { const ims = await Promise.all(sheetPhotos.map(loadImg)); const cs = ims.map((im) => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d")!.drawImage(im, 0, 0); return c; }); download(await blobOf(sheetPicture(cs, paper, size, grid, order, lines).toDataURL("image/jpeg", 0.95)), `${base}-sheet.jpg`); }}>⬇ Download sheet (picture)</button>
              <button type="button" className="bt ghost" onClick={() => setShareOpen(true)}>↗ Share</button>
              <button type="button" className="bt ghost" onClick={() => void print()}>🖨 Print</button>
            </div></>}
          {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
        </>}
        {!photo && an && !an.face && !busy && <p className="muted" style={{ margin: 0 }}>Snap again and I will try once more.</p>}
      </section>
      {shareOpen && <ShareSheet title="Share" options={shareOptions()} onClose={() => setShareOpen(false)} />}
      {cam && <CameraSheet batch={false} facing={cam} guide onClose={() => setCam(null)} onDone={(f) => { setCam(null); void process(f[0]); }} />}
    </main>
  );
}
