"use client";
import { useEffect } from "react";
/** The iPhone way: slide in from the left edge to go back, from the right edge to go forward.
 *  Safari in the browser already does this by itself, and Android uses its own Back gesture,
 *  so this runs only in the installed iPhone app (the shell or the home-screen app), which has no browser swipe. */
export default function SwipeNav() {
  useEffect(() => {
    const ua = navigator.userAgent; const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const standalone = !!(navigator as Navigator & { standalone?: boolean }).standalone || window.matchMedia?.("(display-mode: standalone)").matches;
    const cap = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
    if (!ios || !(standalone || cap)) return;
    let s: { x: number; y: number; side: "l" | "r" } | null = null; const E = 24;
    const start = (e: TouchEvent) => { const t = e.touches[0]; if (!t || e.touches.length > 1) { s = null; return; } const w = window.innerWidth; s = t.clientX <= E ? { x: t.clientX, y: t.clientY, side: "l" } : t.clientX >= w - E ? { x: t.clientX, y: t.clientY, side: "r" } : null; };
    const end = (e: TouchEvent) => { if (!s) return; const t = e.changedTouches[0]; const dx = t.clientX - s.x, dy = Math.abs(t.clientY - s.y); const side = s.side; s = null; if (dy > 70 || Math.abs(dx) < 70) return; if (side === "l" && dx > 0) history.back(); else if (side === "r" && dx < 0) history.forward(); };
    window.addEventListener("touchstart", start, { passive: true }); window.addEventListener("touchend", end, { passive: true });
    return () => { window.removeEventListener("touchstart", start); window.removeEventListener("touchend", end); };
  }, []);
  return null;
}
