"use client";
import { useBackLayer } from "../lib/backlayer";
import { useEffect, useRef, useState } from "react";

export type PenResult = { src: string; x: number; y: number; w: number }; // x, y, w in mm on an A4 sheet
type Stroke = { c: string; w: number; p: [number, number][] }; // points as fractions of the page, width as a fraction of the page width
const COLOURS: [string, string][] = [["#111111", "Black"], ["#1f3fbf", "Blue"], ["#c0281c", "Red"]];
const WIDTHS: [number, string][] = [[0.0022, "Thin"], [0.0042, "Medium"], [0.008, "Thick"]];

/** Write with a finger, a pen or the mouse right on the page. The writing becomes a see-through picture placed where it was written. */
export default function PenPad({ page, onDone, onCancel }: { page?: string; onDone: (r: PenResult) => void; onCancel: () => void }) {
  useBackLayer(true, onCancel);

  const box = useRef<HTMLDivElement>(null); const cv = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]); const cur = useRef<Stroke | null>(null); const [colour, setColour] = useState(COLOURS[0][0]); const [wid, setWid] = useState(WIDTHS[1][0]);
  const [size, setSize] = useState({ w: 300, h: 424 }); const [err, setErr] = useState("");
  useEffect(() => { // the page is shown as large as it fits
    const fit = () => { const b = box.current; if (!b) return; const aw = b.clientWidth - 16, ah = b.clientHeight - 16; const w = Math.max(120, Math.min(aw, ah / 1.4142)); setSize({ w: Math.round(w), h: Math.round(w * 1.4142) }); };
    fit(); const ro = new ResizeObserver(fit); if (box.current) ro.observe(box.current); return () => ro.disconnect();
  }, []);
  const draw = (ctx: CanvasRenderingContext2D, W: number, H: number, list: Stroke[]) => {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const st of list) {
      ctx.strokeStyle = st.c; ctx.fillStyle = st.c; ctx.lineWidth = Math.max(1, st.w * W);
      if (st.p.length === 1) { ctx.beginPath(); ctx.arc(st.p[0][0] * W, st.p[0][1] * H, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); continue; }
      ctx.beginPath(); st.p.forEach(([x, y], i) => (i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H))); ctx.stroke();
    }
  };
  useEffect(() => { const c = cv.current; if (!c) return; const r = window.devicePixelRatio || 1; c.width = size.w * r; c.height = size.h * r; const x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height); draw(x, c.width, c.height, strokes.concat(cur.current ? [cur.current] : [])); }, [size, strokes]);
  const pt = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
  const down = (e: React.PointerEvent) => { e.preventDefault(); (e.target as Element).setPointerCapture?.(e.pointerId); cur.current = { c: colour, w: wid, p: [pt(e)] }; setStrokes((s) => [...s]); };
  const move = (e: React.PointerEvent) => { if (!cur.current) return; cur.current.p.push(pt(e)); const c = cv.current!; const x = c.getContext("2d")!; const p = cur.current.p; if (p.length > 1) draw(x, c.width, c.height, [{ ...cur.current, p: p.slice(-2) }]); };
  const up = () => { if (!cur.current) return; const st = cur.current; cur.current = null; setStrokes((s) => [...s, st]); };
  async function done() {
    setErr(""); if (!strokes.length) { setErr("Write something first."); return; }
    const pts = strokes.flatMap((s) => s.p); const pad = 0.006; const pw = Math.max(...strokes.map((s) => s.w));
    const x0 = Math.max(0, Math.min(...pts.map((p) => p[0])) - pw - pad), x1 = Math.min(1, Math.max(...pts.map((p) => p[0])) + pw + pad);
    const y0 = Math.max(0, Math.min(...pts.map((p) => p[1])) - pw * 0.7 - pad), y1 = Math.min(1, Math.max(...pts.map((p) => p[1])) + pw * 0.7 + pad);
    const PWpx = 1800, PHpx = PWpx * 1.4142; const o = document.createElement("canvas"); o.width = Math.max(8, Math.round((x1 - x0) * PWpx)); o.height = Math.max(8, Math.round((y1 - y0) * PHpx));
    const ctx = o.getContext("2d")!; ctx.translate(-x0 * PWpx, -y0 * PHpx); draw(ctx, PWpx, PHpx, strokes);
    onDone({ src: o.toDataURL("image/png"), x: x0 * 210, y: y0 * 297, w: Math.max(6, (x1 - x0) * 210) });
  }
  const B = (label: string, fn: () => void, extra: React.CSSProperties = {}, aria?: string) => <button type="button" className="bt ghost sm" aria-label={aria || label} onClick={fn} style={{ margin: 0, minHeight: 40, ...extra }}>{label}</button>;
  return (
    <div role="dialog" aria-modal="true" aria-label="Write with a pen" style={{ position: "fixed", inset: 0, zIndex: 140, background: "#1c2420", color: "#e7efec", display: "flex", flexDirection: "column", maxWidth: "100vw", overflow: "hidden" }}>
      <div style={{ display: "flex", gap: ".4rem", padding: ".5rem .6rem", flexWrap: "wrap", alignItems: "center", borderBottom: "1px solid #33423c" }}>
        <span style={{ fontSize: ".9rem", flex: "1 1 100%" }}>Write with your finger, a pen or the mouse. For example your signature, “Approved” or the date.</span>
        {COLOURS.map(([c, n]) => <button key={c} type="button" aria-label={`${n} ink`} aria-pressed={colour === c} onClick={() => setColour(c)} style={{ width: 40, height: 40, borderRadius: 20, background: c, border: colour === c ? "3px solid #5ad1ae" : "3px solid #fff", margin: 0, padding: 0 }} />)}
        {WIDTHS.map(([w, n]) => <button key={n} type="button" className="bt ghost sm" aria-pressed={wid === w} aria-label={`${n} line`} onClick={() => setWid(w)} style={{ margin: 0, minHeight: 40, borderColor: wid === w ? "#5ad1ae" : undefined }}>{n}</button>)}
        {B("↶ Undo", () => setStrokes((s) => s.slice(0, -1)), {}, "Undo the last line")}{B("Clear", () => setStrokes([]), {}, "Clear all my writing")}
      </div>
      <div ref={box} style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#2a3430", overflow: "hidden" }}>
        <div style={{ position: "relative", width: size.w, height: size.h, background: "#fff", boxShadow: "0 2px 12px rgba(0,0,0,.5)" }}>
          {page && <img src={page} alt="The page you are writing on" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />}
          <canvas ref={cv} aria-label="Writing area" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none", cursor: "crosshair" }} />
        </div>
      </div>
      <div style={{ display: "flex", gap: ".4rem", padding: ".5rem .6rem", borderTop: "1px solid #33423c", background: "#16201c", flexWrap: "wrap", alignItems: "center" }}>
        {err && <p role="alert" style={{ margin: 0, color: "#ffb4a8", flex: "1 1 100%" }}>{err}</p>}
        <button type="button" className="bt" onClick={done} style={{ margin: 0, minHeight: 44, flex: "1 1 60%" }}>✓ Done, put it on the page</button>
        {B("Cancel", onCancel, { flex: "0 0 auto" })}
      </div>
    </div>
  );
}
