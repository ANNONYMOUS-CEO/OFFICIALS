"use client";
/** Makes the phone's own Back button (Android) and the swipe back/forward (iPhone) work inside a page:
 *  every open panel or screen-within-a-page is a "layer". Back closes the top layer instead of leaving the page,
 *  and a swipe forward opens the layer again. */
import { useEffect, useRef } from "react";
type Layer = { id: string; y: number; back: () => void; forward?: () => void; done: boolean };
const stack: Layer[] = []; const closedByBack: Record<string, Layer> = {}; let ignore = 0; let pend = 0; let tm: ReturnType<typeof setTimeout> | null = null; let reuse = ""; let keepY = -1;
const restoreY = (y: number) => { if (y < 0) return; const go = () => { try { window.scrollTo(0, y); } catch { /* fine */ } }; requestAnimationFrame(() => { go(); setTimeout(go, 60); }); }; let wired = false; let n = 0;
function wire() {
  if (wired || typeof window === "undefined") return; wired = true;
  window.addEventListener("popstate", (e) => {
    if (ignore > 0) { ignore--; keepY = -1; return; }
    const sid = (e.state && (e.state as { officialsLayer?: string }).officialsLayer) || "";
    if (sid && closedByBack[sid]) { const l = closedByBack[sid]; delete closedByBack[sid]; reuse = sid; l.forward?.(); setTimeout(() => { reuse = ""; }, 300); return; } // swiped forward: open it again
    const top = stack[stack.length - 1]; if (!top) return;
    stack.pop(); closedByBack[top.id] = top; top.back(); restoreY(top.y);
  });
}
/** While `active` is true there is one extra step in the history. Back (or a swipe back) calls `onBack`; `onForward` (optional) runs on a swipe forward. */
export function useBackLayer(active: boolean, onBack: () => void, onForward?: () => void) {
  const b = useRef(onBack); b.current = onBack; const f = useRef(onForward); f.current = onForward;
  useEffect(() => {
    if (!active) return; wire();
    const l: Layer = { id: reuse || "L" + (++n) + "-" + Date.now().toString(36), y: window.scrollY, back: () => b.current(), forward: () => f.current?.(), done: false };
    if (reuse) reuse = ""; // swiped forward: this step is already in the history
    else { try { history.pushState({ ...(history.state || {}), officialsLayer: l.id }, ""); } catch { return; } }
    stack.push(l);
    return () => {
      const i = stack.indexOf(l);
      if (i >= 0) { stack.splice(i, 1); pend++; if (!tm) tm = setTimeout(() => { const n = pend; pend = 0; tm = null; ignore++; try { history.go(-n); } catch { ignore--; } }, 0); } // closed by a button (or several at once, as when a whole flow closes): remove the extra steps in one go
      // popped by Back: keep its record so a swipe forward can open it again
    };
  }, [active]);
}
