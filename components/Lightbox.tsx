"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export type Slide = { src: string; label?: string };
const full = (s: string) => (s.startsWith("http") || s.startsWith("data:") ? s : (process.env.NEXT_PUBLIC_API_URL || "") + s);
const MAX = 5;

/** Full-screen viewer: swipe or arrows between slides, pinch / wheel / buttons to zoom, drag to move when zoomed, double tap to toggle. */
export default function Lightbox({ slides, start = 0, onClose }: { slides: Slide[]; start?: number; onClose: () => void }) {
  const [i, setI] = useState(Math.min(start, Math.max(0, slides.length - 1)));
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const ptr = useRef(new Map<number, { x: number; y: number }>());
  const gest = useRef<{ d: number; s: number } | null>(null);
  const drag = useRef({ x: 0, y: 0, moved: false });
  const last = useRef(0);

  const clamp = useCallback((s: number, x: number, y: number) => {
    const r = stage.current?.getBoundingClientRect(); const w = r?.width || 300, h = r?.height || 500;
    const mx = ((s - 1) * w) / 2, my = ((s - 1) * h) / 2;
    return { s, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  }, []);
  const zoomTo = useCallback((s: number) => setZ((o) => { const n = Math.max(1, Math.min(MAX, s)); return n === 1 ? { s: 1, x: 0, y: 0 } : clamp(n, o.x, o.y); }), [clamp]);
  const go = useCallback((d: number) => { setZ({ s: 1, x: 0, y: 0 }); setI((n) => Math.max(0, Math.min(slides.length - 1, n + d))); }, [slides.length]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "+" || e.key === "=") setZ((o) => clamp(Math.min(MAX, o.s * 1.4), o.x, o.y));
      else if (e.key === "-") zoomTo(z.s / 1.4);
    };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [go, onClose, clamp, zoomTo, z.s]);
  useEffect(() => { setI((n) => Math.min(n, Math.max(0, slides.length - 1))); }, [slides.length]);

  function down(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    if (ptr.current.size === 2) { const [a, b] = [...ptr.current.values()]; gest.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: z.s }; }
  }
  function move(e: React.PointerEvent) {
    const p = ptr.current.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptr.current.size === 2 && gest.current) {
      const [a, b] = [...ptr.current.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      const s = Math.max(1, Math.min(MAX, (gest.current.s * d) / gest.current.d));
      setZ((o) => (s === 1 ? { s: 1, x: 0, y: 0 } : clamp(s, o.x, o.y))); drag.current.moved = true; return;
    }
    if (Math.abs(e.clientX - drag.current.x) + Math.abs(e.clientY - drag.current.y) > 6) drag.current.moved = true;
    if (z.s > 1) setZ((o) => clamp(o.s, o.x + dx, o.y + dy));
  }
  function up(e: React.PointerEvent) {
    const wasPinch = ptr.current.size >= 2;
    ptr.current.delete(e.pointerId); if (ptr.current.size < 2) gest.current = null;
    if (wasPinch) return;
    const dx = e.clientX - drag.current.x;
    if (z.s === 1 && Math.abs(dx) > 60 && Math.abs(e.clientY - drag.current.y) < 80) { go(dx < 0 ? 1 : -1); return; }
    if (!drag.current.moved) { // a tap: a quick second tap toggles zoom
      const t = Date.now(); if (t - last.current < 320) zoomTo(z.s > 1 ? 1 : 2.5); last.current = t;
    }
  }
  function wheel(e: React.WheelEvent) { setZ((o) => { const s = Math.max(1, Math.min(MAX, o.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); return s === 1 ? { s: 1, x: 0, y: 0 } : clamp(s, o.x, o.y); }); }

  const cur = slides[i]; if (!cur) return null;
  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label="Picture viewer">
      <div className="lb-top">
        <span className="lb-cap">{cur.label || ""}{slides.length > 1 ? ` · ${i + 1} of ${slides.length}` : ""}</span>
        <span className="lb-tools">
          <button type="button" onClick={() => zoomTo(z.s / 1.4)} aria-label="Zoom out" disabled={z.s <= 1}>−</button>
          <button type="button" onClick={() => setZ((o) => clamp(Math.min(MAX, o.s * 1.4), o.x, o.y))} aria-label="Zoom in" disabled={z.s >= MAX}>+</button>
          <button type="button" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </span>
      </div>
      <div className="lb-stage" ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}
        onClick={(e) => {
          // a tap on the dark area (outside the picture) closes; taps on the picture are for zooming
          const r = stage.current?.querySelector("img")?.getBoundingClientRect();
          const inside = r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          if (!inside && z.s === 1 && !drag.current.moved) onClose();
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={i} src={full(cur.src)} alt={cur.label || "Document"} draggable={false}
          style={{ transform: `translate(${z.x}px, ${z.y}px) scale(${z.s})`, cursor: z.s > 1 ? "grab" : "zoom-in" }} />
      </div>
      {slides.length > 1 && <>
        <button type="button" className="lb-nav l" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous">‹</button>
        <button type="button" className="lb-nav r" onClick={() => go(1)} disabled={i === slides.length - 1} aria-label="Next">›</button>
        <div className="lb-dots">{slides.map((s, n) => <button key={n} type="button" className={n === i ? "on" : ""} aria-label={`Go to ${s.label || "picture"} ${n + 1}`} onClick={() => { setZ({ s: 1, x: 0, y: 0 }); setI(n); }} />)}</div>
      </>}
    </div>
  );
}
