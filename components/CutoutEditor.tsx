"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useBackLayer } from "../lib/backlayer";
import { curvePath, edgeKeyMask, paperMask, refineAlpha, wandMask } from "../lib/cutedit";

type Tool = "erase" | "keep" | "wand" | "pen" | "move"; type Auto = "solid" | "paper" | "person" | "none";
const MAXSIDE = 1100;
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read that picture")); i.src = src; });

/** Background remover. First an automatic cut, then fix it like in Word, Photo Lab or Canva: paint over what to remove, paint over what to keep, tap a colour, or draw an outline with the pen. Everything can be undone. */
export default function CutoutEditor({ orig, auto = "solid", title = "Remove the background", onDone, onClose }: { orig: string; auto?: Auto; title?: string; onDone: (png: string, w: number, h: number) => void; onClose: () => void }) {
  useBackLayer(true, onClose);
  const cv = useRef<HTMLCanvasElement>(null); const O = useRef<ImageData | null>(null); const A = useRef<Uint8ClampedArray | null>(null); const E = useRef<Uint8ClampedArray | null>(null); const dims = useRef({ w: 0, h: 0 });
  const hist = useRef<Uint8ClampedArray[]>([]); const hi = useRef(-1); const [hs, setHs] = useState({ u: false, r: false });
  const [ready, setReady] = useState(false); const [busy, setBusy] = useState("Getting the picture ready…"); const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const [tool, setTool] = useState<Tool>("erase"); const [brush, setBrush] = useState(28); const [tol, setTol] = useState(45); const [contig, setContig] = useState(true); const [autoTol, setAutoTol] = useState(50);
  const [grow, setGrow] = useState(0); const [feather, setFeather] = useState(1); const [bgv, setBgv] = useState<"check" | "white" | "black" | "colour">("check"); const [bgc, setBgc] = useState("#7fb8ff"); const [red, setRed] = useState(true); const [zoom, setZoom] = useState(1);
  const [pts, setPts] = useState<[number, number][]>([]); const [round, setRound] = useState(true); const drawing = useRef(false); const last = useRef<[number, number] | null>(null); const raf = useRef(0);
  const st = useRef({ tool, bgv, bgc, red, pts, round, grow, feather, brush }); st.current = { tool, bgv, bgc, red, pts, round, grow, feather, brush };

  const refine = useCallback(() => { const a = A.current; if (!a) return; const { w, h } = dims.current; E.current = st.current.grow || st.current.feather ? refineAlpha(a, w, h, st.current.grow, st.current.feather) : a; }, []);
  const paint = useCallback((raw = false) => {
    const c = cv.current, o = O.current, a = raw ? A.current : (E.current || A.current); if (!c || !o || !a) return; const { w, h } = dims.current; const g = c.getContext("2d")!; const out = g.createImageData(w, h); const d = out.data, s = o.data; const S = st.current;
    const bc = S.bgv === "colour" ? [parseInt(S.bgc.slice(1, 3), 16), parseInt(S.bgc.slice(3, 5), 16), parseInt(S.bgc.slice(5, 7), 16)] : S.bgv === "white" ? [255, 255, 255] : S.bgv === "black" ? [0, 0, 0] : null;
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) { const i = p * 4; const al = (a[p] / 255) * (s[i + 3] / 255); const chk = bc ? bc : (((x >> 4) ^ (y >> 4)) & 1 ? [235, 235, 235] : [200, 200, 200]);
      let r = chk[0] * (1 - al) + s[i] * al, gg = chk[1] * (1 - al) + s[i + 1] * al, b = chk[2] * (1 - al) + s[i + 2] * al;
      if (S.red && al < 0.5 && s[i + 3] > 40) { r = r * 0.6 + 255 * 0.3 + s[i] * 0.1; gg = gg * 0.6 + 60 * 0.3 + s[i + 1] * 0.1; b = b * 0.6 + 60 * 0.3 + s[i + 2] * 0.1; }
      d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; }
    g.putImageData(out, 0, 0);
    if (S.tool === "pen" && S.pts.length) { g.lineWidth = Math.max(2, w / 300); g.strokeStyle = "#0f6b56"; g.fillStyle = "#fff"; g.beginPath(); for (const s2 of curvePath(S.pts, false, S.round)) { if (s2.type === "M") g.moveTo(s2.v[0], s2.v[1]); else if (s2.type === "L") g.lineTo(s2.v[0], s2.v[1]); else g.bezierCurveTo(s2.v[0], s2.v[1], s2.v[2], s2.v[3], s2.v[4], s2.v[5]); } g.stroke(); S.pts.forEach(([x, y], i) => { g.beginPath(); g.arc(x, y, Math.max(4, w / 120) * (i === 0 ? 1.5 : 1), 0, 7); g.fillStyle = i === 0 ? "#0f6b56" : "#fff"; g.fill(); g.stroke(); }); }
  }, []);
  const repaint = useCallback(() => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => paint(drawing.current)); }, [paint]);
  const snap = () => { const a = A.current; if (!a) return; hist.current = hist.current.slice(0, hi.current + 1); hist.current.push(a.slice()); if (hist.current.length > 25) hist.current.shift(); hi.current = hist.current.length - 1; setHs({ u: hi.current > 0, r: false }); };
  const commit = (next?: Uint8ClampedArray) => { if (next) A.current = next; refine(); snap(); repaint(); };
  const undo = () => { if (hi.current <= 0) return; hi.current--; A.current = hist.current[hi.current].slice(); refine(); setHs({ u: hi.current > 0, r: true }); repaint(); };
  const redo = () => { if (hi.current >= hist.current.length - 1) return; hi.current++; A.current = hist.current[hi.current].slice(); refine(); setHs({ u: true, r: hi.current < hist.current.length - 1 }); repaint(); };

  const runAuto = useCallback(async (kind: Auto, t = autoTol) => {
    const o = O.current; if (!o) return; const { w, h } = dims.current; setErr(""); setNote(""); setBusy(kind === "person" ? "Finding the person… the first time this needs internet." : "Removing the background…");
    try {
      let a: Uint8ClampedArray;
      if (kind === "solid") a = edgeKeyMask(o.data, w, h, t); else if (kind === "paper") a = paperMask(o.data, w, h);
      else if (kind === "person") { const base = document.createElement("canvas"); base.width = w; base.height = h; base.getContext("2d")!.putImageData(o, 0, 0); let cut: HTMLCanvasElement; try { const hook = (window as unknown as { __cutPerson?: (c: HTMLCanvasElement) => Promise<HTMLCanvasElement> }).__cutPerson; cut = hook ? await hook(base) : await (await import("../lib/cutout")).cutOut(base); } catch { throw new Error("I could not find the person. It needs internet the first time. Check your connection and try again."); }
        const d = cut.getContext("2d")!.getImageData(0, 0, w, h).data; a = new Uint8ClampedArray(w * h); for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3]; }
      else a = new Uint8ClampedArray(w * h).fill(255);
      commit(a); setNote(kind === "none" ? "Everything is kept. Paint over what to remove." : "Done. Zoom in and fix any rough places with the tools below.");
    } catch (e) { setErr((e as Error).message || "Could not remove the background"); } finally { setBusy(""); }
  }, [autoTol]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let live = true; (async () => {
    try { const im = await loadImg(orig); const sc = Math.min(1, MAXSIDE / Math.max(im.naturalWidth, im.naturalHeight)); const w = Math.max(1, Math.round(im.naturalWidth * sc)), h = Math.max(1, Math.round(im.naturalHeight * sc)); const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0, w, h);
      if (!live) return; O.current = g.getImageData(0, 0, w, h); dims.current = { w, h }; A.current = new Uint8ClampedArray(w * h).fill(255); if (cv.current) { cv.current.width = w; cv.current.height = h; } hist.current = []; hi.current = -1; snap(); setReady(true); await runAuto(auto);
    } catch (e) { setErr((e as Error).message); setBusy(""); } })(); return () => { live = false; }; }, [orig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ready) return; refine(); repaint(); }, [grow, feather, bgv, bgc, red, tool, pts, round, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(); const { w, h } = dims.current; return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h]; };
  const stamp = (x: number, y: number, erase: boolean) => { const a = A.current, o = O.current; if (!a || !o) return; const { w, h } = dims.current; const r = (st.current.brush / 2) * (w / (cv.current!.getBoundingClientRect().width || w)); const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(w - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(h - 1, Math.ceil(y + r)); const r2 = r * r;
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const dx = xx - x, dy = yy - y; if (dx * dx + dy * dy <= r2) a[yy * w + xx] = erase ? 0 : 255; } };
  const stroke = (p: [number, number], erase: boolean) => { const l = last.current || p; const dd = Math.hypot(p[0] - l[0], p[1] - l[1]); const step = Math.max(1, (st.current.brush / 6) * (dims.current.w / (cv.current!.getBoundingClientRect().width || 1))); const n = Math.max(1, Math.ceil(dd / step)); for (let i = 1; i <= n; i++) stamp(l[0] + ((p[0] - l[0]) * i) / n, l[1] + ((p[1] - l[1]) * i) / n, erase); last.current = p; repaint(); };
  const down = (e: React.PointerEvent) => {
    if (!ready || busy) return; const T = st.current.tool; if (T === "move") return; e.preventDefault(); const p = at(e);
    if (T === "erase" || T === "keep") { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* fine */ } drawing.current = true; last.current = null; stroke(p, T === "erase"); }
    else if (T === "wand") { const o = O.current!, a = A.current!; const { w, h } = dims.current; const m = wandMask(o.data, w, h, Math.round(p[0]), Math.round(p[1]), tol, contig); const next = a.slice(); let n = 0; for (let i = 0; i < m.length; i++) if (m[i]) { next[i] = 0; n++; } commit(next); setNote(n ? "Removed that colour. Tap again for more, or Undo." : "Nothing matched there."); }
    else if (T === "pen") { const first = st.current.pts[0]; if (first && st.current.pts.length >= 3 && Math.hypot(p[0] - first[0], p[1] - first[1]) < (dims.current.w / 25)) { setNote("Shape closed. Choose Keep inside or Remove inside."); return; } setPts((l) => [...l, p]); }
  };
  const move = (e: React.PointerEvent) => { if (!drawing.current) return; stroke(at(e), st.current.tool === "erase"); };
  const up = () => { if (!drawing.current) return; drawing.current = false; last.current = null; commit(); };
  const closed = pts.length >= 3;
  function applyShape(keepInside: boolean) {
    const a = A.current; if (!a || pts.length < 3) return; const { w, h } = dims.current; const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.beginPath();
    for (const s of curvePath(pts, true, round)) { if (s.type === "M") g.moveTo(s.v[0], s.v[1]); else if (s.type === "L") g.lineTo(s.v[0], s.v[1]); else g.bezierCurveTo(s.v[0], s.v[1], s.v[2], s.v[3], s.v[4], s.v[5]); } g.closePath(); g.fill();
    const m = g.getImageData(0, 0, w, h).data; const next = a.slice(); for (let i = 0; i < w * h; i++) { const inside = m[i * 4 + 3] > 127; if (keepInside ? !inside : inside) next[i] = 0; else if (keepInside && inside) next[i] = O.current!.data[i * 4 + 3] ? 255 : 0; } setPts([]); commit(next); setNote(keepInside ? "Kept what is inside the outline." : "Removed what is inside the outline.");
  }
  function done() {
    const o = O.current, a = E.current || A.current; if (!o || !a) return; const { w, h } = dims.current; const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; const out = g.createImageData(w, h);
    let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x, i = p * 4; const al = Math.round((a[p] / 255) * o.data[i + 3]); out.data[i] = o.data[i]; out.data[i + 1] = o.data[i + 1]; out.data[i + 2] = o.data[i + 2]; out.data[i + 3] = al; if (al > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) { setErr("Nothing is left to keep. Use Undo or Start over."); return; } g.putImageData(out, 0, 0); const pad = 2; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const t = document.createElement("canvas"); t.width = x1 - x0 + 1; t.height = y1 - y0 + 1; t.getContext("2d")!.drawImage(c, x0, y0, t.width, t.height, 0, 0, t.width, t.height); onDone(t.toDataURL("image/png"), t.width, t.height);
  }
  const T = (id: Tool, label: string, hint: string) => <button type="button" className={tool === id ? "bt sm" : "bt ghost sm"} aria-pressed={tool === id} aria-label={label} title={hint} onClick={() => { setTool(id); setPts([]); }} style={{ margin: 0 }}>{label}</button>;
  return <div role="dialog" aria-modal="true" aria-label={title} style={{ position: "fixed", inset: 0, zIndex: 320, background: "var(--bg,#fff)", color: "var(--fg,#1b2b26)", display: "grid", gridTemplateRows: "auto minmax(120px,1fr) auto", maxWidth: 900, margin: "0 auto" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: ".4rem .6rem", gap: ".4rem", flexWrap: "wrap" }}><b>{title}</b><span style={{ display: "flex", gap: ".3rem" }}><button type="button" className="bt ghost sm" disabled={!hs.u} onClick={undo} style={{ margin: 0 }}>↶ Undo</button><button type="button" className="bt ghost sm" disabled={!hs.r} onClick={redo} style={{ margin: 0 }}>↷ Redo</button><button type="button" className="bt ghost sm" onClick={onClose} style={{ margin: 0 }}>Cancel</button><button type="button" className="bt sm" disabled={!ready || !!busy} onClick={done} style={{ margin: 0 }}>✓ Done</button></span></div>
    <div style={{ overflow: "auto", background: "#888", touchAction: tool === "move" ? "pan-x pan-y" : "none", display: "grid", placeItems: "start center" }} aria-label="The picture">
      <canvas ref={cv} aria-label="The picture to fix" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ width: `${zoom * 100}%`, maxWidth: "none", height: "auto", touchAction: tool === "move" ? "pan-x pan-y" : "none", cursor: tool === "move" ? "grab" : "crosshair", display: "block" }} />
    </div>
    <div style={{ maxHeight: "44vh", overflow: "auto", padding: ".5rem .6rem", display: "grid", gap: ".45rem", borderTop: "1px solid #d6dfdb" }}>
      {busy && <p role="status" style={{ margin: 0 }}>⏳ {busy}</p>}{err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}{!busy && note && <p role="status" className="muted" style={{ margin: 0 }}>{note}</p>}
      <div role="group" aria-label="Start with" style={{ display: "flex", gap: ".35rem", flexWrap: "wrap", alignItems: "center" }}><span>Start again with:</span>
        <button type="button" className="bt ghost sm" disabled={!ready || !!busy} onClick={() => void runAuto("solid")} style={{ margin: 0 }}>Plain background (logo, drawing)</button>
        <button type="button" className="bt ghost sm" disabled={!ready || !!busy} onClick={() => void runAuto("paper")} style={{ margin: 0 }}>White paper (signature, stamp)</button>
        <button type="button" className="bt ghost sm" disabled={!ready || !!busy} onClick={() => void runAuto("person")} style={{ margin: 0 }}>A person</button>
        <button type="button" className="bt ghost sm" disabled={!ready || !!busy} onClick={() => void runAuto("none")} style={{ margin: 0 }}>Keep everything</button></div>
      <label style={{ margin: 0 }}>How different from the background counts as background ({autoTol})<input type="range" aria-label="Background strength" min={10} max={120} value={autoTol} onChange={(e) => setAutoTol(Number(e.target.value))} onPointerUp={() => void runAuto("solid", autoTol)} onKeyUp={() => void runAuto("solid", autoTol)} /></label>
      <div role="group" aria-label="Fix it with" style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }}>{T("erase", "✂ Paint to remove", "Paint over what should go")}{T("keep", "✚ Paint to keep", "Paint over what should stay")}{T("wand", "🪄 Tap a colour to remove", "Tap a colour and it goes")}{T("pen", "✒ Outline with the pen", "Tap points round the thing to keep")}{T("move", "✋ Move the picture", "Slide the picture around")}</div>
      {(tool === "erase" || tool === "keep") && <label style={{ margin: 0 }}>Brush size {brush}<input type="range" aria-label="Brush size" min={6} max={90} value={brush} onChange={(e) => setBrush(Number(e.target.value))} /></label>}
      {tool === "wand" && <><label style={{ margin: 0 }}>How much alike ({tol})<input type="range" aria-label="How much alike" min={5} max={120} value={tol} onChange={(e) => setTol(Number(e.target.value))} /></label><label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={contig} onChange={(e) => setContig(e.target.checked)} />Only the part I tap, not the same colour elsewhere</label></>}
      {tool === "pen" && <><p className="muted" style={{ margin: 0, fontSize: ".88rem" }}>Tap round the edge of what you want, point by point. Then choose what to do with the shape.</p><label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={round} onChange={(e) => setRound(e.target.checked)} />Round the corners (smooth curves)</label>
        <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }}><button type="button" className="bt sm" disabled={!closed} onClick={() => applyShape(true)} style={{ margin: 0 }}>Keep inside, remove the rest</button><button type="button" className="bt ghost sm" disabled={!closed} onClick={() => applyShape(false)} style={{ margin: 0 }}>Remove inside</button><button type="button" className="bt ghost sm" disabled={!pts.length} onClick={() => setPts((l) => l.slice(0, -1))} style={{ margin: 0 }}>↶ Take back a point</button><button type="button" className="bt ghost sm" disabled={!pts.length} onClick={() => setPts([])} style={{ margin: 0 }}>Clear the outline</button></div></>}
      <div style={{ display: "flex", gap: ".8rem", flexWrap: "wrap" }}><label style={{ margin: 0, flex: "1 1 150px" }}>Shrink or grow the edge ({grow})<input type="range" aria-label="Shrink or grow the edge" min={-4} max={4} value={grow} onChange={(e) => setGrow(Number(e.target.value))} /></label><label style={{ margin: 0, flex: "1 1 150px" }}>Soften the edge ({feather})<input type="range" aria-label="Soften the edge" min={0} max={4} value={feather} onChange={(e) => setFeather(Number(e.target.value))} /></label><label style={{ margin: 0, flex: "1 1 150px" }}>Zoom {Math.round(zoom * 100)}%<input type="range" aria-label="Zoom" min={1} max={4} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label></div>
      <div role="group" aria-label="Look at it on" style={{ display: "flex", gap: ".35rem", flexWrap: "wrap", alignItems: "center" }}><span>Look at it on:</span>{([["check", "Squares"], ["white", "White"], ["black", "Black"], ["colour", "Colour"]] as const).map(([v, n]) => <button key={v} type="button" className={bgv === v ? "bt sm" : "bt ghost sm"} aria-pressed={bgv === v} onClick={() => setBgv(v)} style={{ margin: 0 }}>{n}</button>)}{bgv === "colour" && <input type="color" aria-label="Colour to look at it on" value={bgc} onChange={(e) => setBgc(e.target.value)} style={{ width: 40, height: 32, padding: 0 }} />}
        <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={red} onChange={(e) => setRed(e.target.checked)} />Show what I removed in red</label></div>
    </div>
  </div>;
}
