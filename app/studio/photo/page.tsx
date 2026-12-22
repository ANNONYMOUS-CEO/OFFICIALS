"use client";
import BackLink from "../../../components/BackLink";
import { useEffect, useRef, useState } from "react";
import { FILTERS, applyFilter, download, loadScaled, rotate, type Filter } from "../../../lib/scan";
import { floodFill, hexOf, pixelAt, rgbOf } from "../../../lib/paint";

type Tool = "draw" | "erase" | "fill" | "pick" | "clone" | "crop";
const TOOLS: [Tool, string, string][] = [["draw", "✏️ Draw", "Draw with your finger"], ["erase", "🧽 Erase", "Rub out to white"], ["fill", "🪣 Fill", "Tap an area to colour it"], ["pick", "💧 Pick colour", "Tap to copy a colour"], ["clone", "🧬 Clone", "Copy one spot onto another"], ["crop", "✂️ Crop", "Drag a box, then Apply"]];
const SWATCH = ["#000000", "#ffffff", "#d62828", "#0f6b56", "#1d3f9e", "#f2c200", "#7a3e9d", "#8b5a2b"];

export default function PhotoTools() {
  const cv = useRef<HTMLCanvasElement>(null); const wrap = useRef<HTMLDivElement>(null); const file = useRef<HTMLInputElement>(null);
  const [has, setHas] = useState(false); const [tool, setTool] = useState<Tool>("draw"); const [color, setColor] = useState("#d62828"); const [size, setSize] = useState(8);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const hist = useRef<ImageData[]>([]); const redo = useRef<ImageData[]>([]); const [, tick] = useState(0);
  const [box, setBox] = useState<null | { x: number; y: number; w: number; h: number }>(null); const [src, setSrc] = useState<null | { x: number; y: number }>(null);
  const drag = useRef<{ x: number; y: number; off?: { dx: number; dy: number }; snap?: HTMLCanvasElement } | null>(null);

  const ctx = () => cv.current!.getContext("2d", { willReadFrequently: true })!;
  const snap = () => { const c = cv.current!; hist.current.push(ctx().getImageData(0, 0, c.width, c.height)); if (hist.current.length > 15) hist.current.shift(); redo.current = []; tick((n) => n + 1); };
  function undo() { const c = cv.current!; const last = hist.current.pop(); if (!last) return; redo.current.push(ctx().getImageData(0, 0, c.width, c.height)); c.width = last.width; c.height = last.height; ctx().putImageData(last, 0, 0); tick((n) => n + 1); }
  function redoIt() { const c = cv.current!; const nx = redo.current.pop(); if (!nx) return; hist.current.push(ctx().getImageData(0, 0, c.width, c.height)); c.width = nx.width; c.height = nx.height; ctx().putImageData(nx, 0, 0); tick((n) => n + 1); }
  function put(c: HTMLCanvasElement) { const t = cv.current!; t.width = c.width; t.height = c.height; ctx().drawImage(c, 0, 0); }

  async function open(f?: File) { if (!f) return; setErr(""); try { const c = await loadScaled(f, 1600); setHas(true); hist.current = []; redo.current = []; setBox(null); setSrc(null); requestAnimationFrame(() => { put(c); tick((n) => n + 1); }); } catch (e) { setErr((e as Error).message); } if (file.current) file.current.value = ""; }
  const at = (e: React.PointerEvent) => { const c = cv.current!; const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) }; };
  const stroke = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => { g.lineCap = g.lineJoin = "round"; g.lineWidth = size; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + 0.01, y1); g.stroke(); };

  function down(e: React.PointerEvent) {
    if (!has) return; const p = at(e); const g = ctx(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    if (tool === "pick") { setColor(hexOf(pixelAt(cv.current!, p.x, p.y))); setTool("draw"); setMsg("Colour copied. Now draw or fill with it."); return; }
    if (tool === "fill") { snap(); floodFill(cv.current!, p.x, p.y, rgbOf(color)); return; }
    if (tool === "crop") { drag.current = { x: p.x, y: p.y }; setBox({ x: p.x, y: p.y, w: 0, h: 0 }); return; }
    if (tool === "clone") { if (!src) { setSrc(p); setMsg("Source set. Now rub where you want the copy to appear."); return; } snap(); const s = document.createElement("canvas"); s.width = cv.current!.width; s.height = cv.current!.height; s.getContext("2d")!.drawImage(cv.current!, 0, 0); drag.current = { x: p.x, y: p.y, off: { dx: src.x - p.x, dy: src.y - p.y }, snap: s }; dab(p.x, p.y); return; }
    snap(); g.strokeStyle = tool === "erase" ? "#ffffff" : color; drag.current = { x: p.x, y: p.y }; stroke(g, p.x, p.y, p.x, p.y);
  }
  function dab(x: number, y: number) { const d = drag.current!; const g = ctx(); g.save(); g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.clip(); g.drawImage(d.snap!, -d.off!.dx, -d.off!.dy); g.restore(); }
  function move(e: React.PointerEvent) {
    const d = drag.current; if (!d) return; const p = at(e);
    if (tool === "crop") { setBox({ x: Math.min(d.x, p.x), y: Math.min(d.y, p.y), w: Math.abs(p.x - d.x), h: Math.abs(p.y - d.y) }); return; }
    if (tool === "clone") { const steps = Math.ceil(Math.hypot(p.x - d.x, p.y - d.y) / Math.max(2, size / 3)); for (let i = 1; i <= steps; i++) dab(d.x + ((p.x - d.x) * i) / steps, d.y + ((p.y - d.y) * i) / steps); d.x = p.x; d.y = p.y; return; }
    stroke(ctx(), d.x, d.y, p.x, p.y); d.x = p.x; d.y = p.y;
  }
  const up = () => { drag.current = null; };

  function applyCrop() { if (!box || box.w < 10 || box.h < 10) { setErr("Drag a box over the part you want to keep."); return; } snap(); const c = cv.current!; const part = document.createElement("canvas"); part.width = Math.round(box.w); part.height = Math.round(box.h); part.getContext("2d")!.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, part.width, part.height); put(part); setBox(null); setErr(""); setTool("draw"); }
  function turn(q: number) { snap(); put(rotate(cv.current!, q)); }
  function clean(f: Filter) { snap(); const c = cv.current!; const copy = document.createElement("canvas"); copy.width = c.width; copy.height = c.height; copy.getContext("2d")!.drawImage(c, 0, 0); put(applyFilter(copy, f)); }
  const out = (kind: "png" | "jpg") => cv.current!.toBlob((b) => b && download(b, kind === "png" ? "picture.png" : "picture.jpg"), kind === "png" ? "image/png" : "image/jpeg", 0.92);
  function toLetter() { try { sessionStorage.setItem("officials_import_picture", cv.current!.toDataURL("image/jpeg", 0.9)); } catch { setErr("The picture is too big to send. Crop it smaller first."); return; } location.href = "/docs/write"; }
  useEffect(() => { setMsg(""); if (tool !== "crop") setBox(null); }, [tool]);
  const r = cv.current?.getBoundingClientRect(); const sx = r && cv.current ? r.width / cv.current.width : 1;

  return (
    <main className="wrap" style={{ maxWidth: 900 }}>
      <p style={{ margin: 0 }}><BackLink href="/studio">← Studio</BackLink></p>
      <h1>Photo tools</h1>
      <p className="muted">Open a photo or scan, then crop it, draw on it, colour an area, copy one spot onto another, or clean it up. Everything stays on your device.</p>
      <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
        <label className="bt" style={{ cursor: "pointer", margin: 0 }}>Open a photo<input ref={file} type="file" accept="image/*" hidden onChange={(e) => open(e.target.files?.[0])} /></label>
        {has && <><button type="button" className="bt ghost" onClick={undo} disabled={!hist.current.length}>Undo</button><button type="button" className="bt ghost" onClick={redoIt} disabled={!redo.current.length}>Redo</button></>}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {has && <>
        <div style={{ display: "flex", flexWrap: "wrap", gap: ".35rem", margin: ".6rem 0" }} role="toolbar" aria-label="Tools">
          {TOOLS.map(([t, l, h]) => <button key={t} type="button" title={h} className={tool === t ? "bt sm" : "bt ghost sm"} aria-pressed={tool === t} onClick={() => setTool(t)} style={{ margin: 0 }}>{l}</button>)}
        </div>
        <p className="muted" role="status" style={{ margin: ".2rem 0" }}>{msg || TOOLS.find((t) => t[0] === tool)?.[2]}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem", alignItems: "center", margin: ".3rem 0" }}>
          {SWATCH.map((s) => <button key={s} type="button" aria-label={`Colour ${s}`} onClick={() => setColor(s)} style={{ width: 28, height: 28, borderRadius: 14, border: color === s ? "3px solid #c99a2e" : "1px solid #888", background: s, padding: 0 }} />)}
          <input type="color" aria-label="Pick any colour" value={color} onChange={(e) => setColor(e.target.value)} style={{ width: 38, height: 30, padding: 1, margin: 0 }} />
          <label style={{ margin: 0, display: "flex", gap: ".3rem", alignItems: "center" }}>Brush<input type="range" aria-label="Brush size" min={2} max={60} value={size} onChange={(e) => setSize(Number(e.target.value))} style={{ width: 110, margin: 0 }} /></label>
        </div>
      </>}
      <div ref={wrap} style={{ position: "relative", display: has ? "block" : "none", touchAction: "none", marginTop: ".4rem", background: "#e9eeec", border: "1px solid #d6dfdb" }}>
        <canvas ref={cv} aria-label="Picture" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ width: "100%", height: "auto", display: "block", touchAction: "none", cursor: tool === "pick" ? "crosshair" : "default" }} />
        {box && cv.current && <div style={{ position: "absolute", left: box.x * sx, top: box.y * sx, width: box.w * sx, height: box.h * sx, border: "2px dashed #c99a2e", background: "rgba(201,154,46,.15)", pointerEvents: "none" }} />}
        {src && tool === "clone" && cv.current && <div style={{ position: "absolute", left: src.x * sx - 8, top: src.y * sx - 8, width: 16, height: 16, border: "2px solid #d62828", borderRadius: 8, pointerEvents: "none" }} />}
      </div>
      {has && <section className="card" style={{ marginTop: ".6rem" }}>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
          {tool === "crop" && <button type="button" className="bt" onClick={applyCrop}>Apply crop</button>}
          {tool === "clone" && src && <button type="button" className="bt ghost" onClick={() => { setSrc(null); setMsg("Tap the spot you want to copy from."); }}>Choose a new source</button>}
          <button type="button" className="bt ghost" onClick={() => turn(3)}>↺ Turn left</button><button type="button" className="bt ghost" onClick={() => turn(1)}>↻ Turn right</button>
          {FILTERS.filter((f) => f.id !== "original").map((f) => <button key={f.id} type="button" className="bt ghost" onClick={() => clean(f.id)}>{f.label}</button>)}
        </div>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", marginTop: ".6rem" }}>
          <button type="button" className="bt" onClick={() => out("png")}>Download PNG</button><button type="button" className="bt ghost" onClick={() => out("jpg")}>Download JPG</button>
          <button type="button" className="bt ghost" onClick={toLetter}>Use in a document</button>
        </div>
      </section>}
    </main>
  );
}
