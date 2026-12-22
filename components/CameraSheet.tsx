"use client";
import { useEffect, useRef, useState } from "react";
import { useBackLayer } from "../lib/backlayer";
import { steadyWatcher, frameDiff } from "../lib/steady";
/** The phone's camera inside the page. One page: it closes after one picture. Many pages: keep snapping, then tap Done. */
export default function CameraSheet({ batch, onDone, onClose, facing: facing0 = "environment", guide = false }: { batch: boolean; onDone: (files: File[]) => void; onClose: () => void; facing?: "user" | "environment"; guide?: boolean }) {
  const [facing, setFacing] = useState<"user" | "environment">(facing0);
  useBackLayer(true, onClose);
  const vid = useRef<HTMLVideoElement>(null); const stream = useRef<MediaStream | null>(null);
  const [shots, setShots] = useState<{ file: File; url: string }[]>([]); const [err, setErr] = useState(""); const [ready, setReady] = useState(false); const [flash, setFlash] = useState(false); const [auto, setAuto] = useState(false); const [hint, setHint] = useState("");
  const snapRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
        if (!live) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s; if (vid.current) { vid.current.srcObject = s; await vid.current.play().catch(() => undefined); } setReady(true);
      } catch { setErr("I could not open the camera. Allow the camera for this page, or use “Pick pictures or a PDF” and choose photos from your gallery."); }
    })();
    return () => { live = false; stream.current?.getTracks().forEach((t) => t.stop()); setReady(false); };
  }, [facing]);
  function snap() {
    const v = vid.current; if (!v || !v.videoWidth) return; const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (!b) return; const f = new File([b], `snap-${Date.now()}.jpg`, { type: "image/jpeg" }); setFlash(true); setTimeout(() => setFlash(false), 120);
      if (!batch) { onDone([f]); return; } setShots((l) => [...l, { file: f, url: URL.createObjectURL(b) }]); }, "image/jpeg", 0.92);
  }
  snapRef.current = snap;
  // Auto-snap: look at a tiny copy of the picture a few times a second. When it stops moving for a moment, snap.
  useEffect(() => {
    if (!auto || !ready) { setHint(""); return; }
    const w = steadyWatcher(); const c = document.createElement("canvas"); c.width = 48; c.height = 36; const g = c.getContext("2d", { willReadFrequently: true })!; let prev: Uint8ClampedArray | null = null;
    const t = setInterval(() => { const v = vid.current; if (!v || !v.videoWidth) return; g.drawImage(v, 0, 0, 48, 36); const cur = g.getImageData(0, 0, 48, 36).data; const d = prev ? frameDiff(prev, cur) : 1; prev = cur;
      if (w.feed(d, Date.now())) { snapRef.current(); setHint("Snapped. Move to the next page."); } else setHint((h) => (h.startsWith("Snapped") && d < 0.06 ? h : d > 0.02 ? "Hold it still…" : "Hold still, snapping…")); }, 200);
    return () => clearInterval(t);
  }, [auto, ready]);
  return <div role="dialog" aria-modal="true" aria-label={batch ? "Camera: many pages" : "Camera: one page"} style={{ position: "fixed", inset: 0, background: "#000", zIndex: 300, display: "grid", gridTemplateRows: "auto 1fr auto", color: "#fff" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: ".5rem .7rem" }}><b>{batch ? `Many pages · ${shots.length} snapped` : "One page"}</b><button type="button" className="bt ghost sm" aria-label="Close the camera" onClick={onClose} style={{ margin: 0, color: "#fff", borderColor: "#fff" }}>✕ Close</button></div>
    <div style={{ position: "relative", minHeight: 0 }}>
      <video ref={vid} playsInline muted style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000", transform: facing === "user" ? "scaleX(-1)" : undefined }} />
      {guide && <svg viewBox="0 0 70 90" preserveAspectRatio="xMidYMid meet" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}><ellipse cx="35" cy="38" rx="17" ry="23" fill="none" stroke="#fff" strokeWidth=".6" strokeDasharray="2 1.5" /><path d="M8 90 Q10 66 35 62 Q60 66 62 90" fill="none" stroke="#fff" strokeWidth=".6" strokeDasharray="2 1.5" /></svg>}
      {flash && <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: .7 }} />}
      {err && <p role="alert" style={{ position: "absolute", inset: "auto 1rem 1rem", background: "#7a1a1a", padding: ".6rem", borderRadius: 8, margin: 0 }}>{err}</p>}
    </div>
    <div style={{ padding: ".5rem .7rem", display: "grid", gap: ".5rem" }}>
      {batch && shots.length > 0 && <div style={{ display: "flex", gap: ".35rem", overflowX: "auto" }}>{shots.map((s, i) => <span key={s.url} style={{ position: "relative", flex: "0 0 auto" }}><img src={s.url} alt={`Snapped page ${i + 1}`} style={{ height: 56, borderRadius: 4, border: "2px solid #fff" }} /><button type="button" aria-label={`Throw away snapped page ${i + 1}`} onClick={() => setShots((l) => l.filter((_, k) => k !== i))} style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: "50%", border: 0, background: "#c0392b", color: "#fff", padding: 0 }}>✕</button></span>)}</div>}
      <label style={{ display: "flex", gap: ".5rem", alignItems: "center", justifyContent: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={auto} onChange={(e) => setAuto(e.target.checked)} />Snap by itself when the page is steady</label>
      {auto && hint && <p role="status" style={{ margin: 0, textAlign: "center" }}>{hint}</p>}
      <div style={{ display: "flex", gap: ".6rem", justifyContent: "center", alignItems: "center" }}>
        <button type="button" className="bt ghost sm" aria-label="Switch between the front and back camera" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} style={{ margin: 0 }}>🔄 {facing === "user" ? "Use the back camera" : "Use the front camera"}</button>
        <button type="button" aria-label="Snap this page" disabled={!ready} onClick={snap} style={{ width: 68, height: 68, borderRadius: "50%", border: "5px solid #fff", background: "#0f6b56", margin: 0, padding: 0 }} />
        {batch && <button type="button" className="bt" disabled={!shots.length} onClick={() => onDone(shots.map((s) => s.file))} style={{ margin: 0 }}>✓ Done ({shots.length})</button>}
      </div>
      <p style={{ margin: 0, textAlign: "center", fontSize: ".85rem", opacity: .85 }}>{guide ? "Put your face inside the oval, shoulders in the curve. Forehead, both ears and chin must show. Face the light, then tap the round button." : batch ? "Snap each page one after the other. Tap Done when you have them all." : "Hold the camera above the paper and tap the round button."}</p>
    </div>
  </div>;
}
