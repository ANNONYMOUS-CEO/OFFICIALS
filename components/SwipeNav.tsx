"use client";
import { useEffect } from "react";
/** Slide a finger right to go back and left to go forward, on every device: Android, iPhone, iPad, touch laptops. On a laptop, a two-finger swipe on the trackpad does the same.
 *  It never fires while you are using something that slides sideways (a picture strip, a slider, a drawing area, a page you are editing) or typing, so nothing is lost by accident. */
const BLOCK = 'input,textarea,select,canvas,[contenteditable="true"],[contenteditable=""],.paper,.sc-big,.sc-strip,[data-noswipe],[role="slider"],[draggable="true"],video,iframe';
function sideways(el: Element | null): boolean { for (let e = el; e && e !== document.body; e = e.parentElement) { if (e.matches?.(BLOCK)) return true; const cs = getComputedStyle(e); if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && e.scrollWidth > e.clientWidth + 4) return true; } return false; }
function flash(back: boolean) { const d = document.createElement("div"); d.setAttribute("aria-hidden", "true"); d.textContent = back ? "‹" : "›"; d.style.cssText = `position:fixed;top:50%;${back ? "left" : "right"}:10px;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;background:rgba(15,107,86,.9);color:#fff;font:700 28px/42px sans-serif;text-align:center;z-index:9999;pointer-events:none;opacity:1;transition:opacity .4s`; document.body.appendChild(d); setTimeout(() => { d.style.opacity = "0"; }, 250); setTimeout(() => d.remove(), 700); }
function go(back: boolean) { if (back && history.length <= 1) return; flash(back); if (back) history.back(); else history.forward(); }
export default function SwipeNav() {
  useEffect(() => {
    const ua = navigator.userAgent; const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const standalone = !!(navigator as Navigator & { standalone?: boolean }).standalone || window.matchMedia?.("(display-mode: standalone)").matches;
    const cap = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
    const nativeEdge = ios && !standalone && !cap; // Safari in the browser already swipes from the very edge, so I leave the edge to it
    let s: { x: number; y: number; t: number; el: Element | null } | null = null; const E = 28;
    const start = (e: TouchEvent) => { const t = e.touches[0]; if (!t || e.touches.length > 1) { s = null; return; } const w = window.innerWidth; const edge = t.clientX <= E || t.clientX >= w - E; if (nativeEdge && edge) { s = null; return; } s = { x: t.clientX, y: t.clientY, t: Date.now(), el: e.target as Element | null }; };
    const end = (e: TouchEvent) => {
      if (!s) return; const t = e.changedTouches[0]; const a = s; s = null; if (!t) return; const dx = t.clientX - a.x, dy = Math.abs(t.clientY - a.y); const fromEdge = a.x <= E || a.x >= window.innerWidth - E;
      if (Math.abs(dx) < (fromEdge ? 60 : 90) || dy > Math.abs(dx) * 0.5 || Date.now() - a.t > 800) return;
      if (!fromEdge && (sideways(a.el) || !!window.getSelection()?.toString())) return;
      go(dx > 0);
    };
    window.addEventListener("touchstart", start, { passive: true }); window.addEventListener("touchend", end, { passive: true });
    let acc = 0, last = 0, cool = 0;
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) * 2 || sideways(e.target as Element)) return; const n = Date.now(); if (n < cool) return; if (n - last > 250) acc = 0; last = n; acc += e.deltaX; if (Math.abs(acc) > 220) { const back = acc < 0; acc = 0; cool = n + 900; go(back); } };
    window.addEventListener("wheel", wheel, { passive: true });
    return () => { window.removeEventListener("touchstart", start); window.removeEventListener("touchend", end); window.removeEventListener("wheel", wheel); };
  }, []);
  return null;
}
