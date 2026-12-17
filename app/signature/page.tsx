"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { signatureFromPhoto, trimToPng } from "../../lib/signature";

export default function Signature() {
  const [current, setCurrent] = useState<string | null | undefined>(undefined);
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  const pad = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  useEffect(() => { api("/me/signature").then((d) => setCurrent(d.signature)).catch(() => (location.href = "/")); }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) * (e.currentTarget.width / r.width), (e.clientY - r.top) * (e.currentTarget.height / r.height)];
  };
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.lineWidth = 5; ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = "#141e46";
    const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.1, y); ctx.stroke();
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke();
  }
  function useDrawing() {
    try { setPreview(trimToPng(pad.current!)); setNote(""); } catch (e) { setNote((e as Error).message); }
  }
  function clear() { const c = pad.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setPreview(""); }
  async function fromPhoto(file?: File) {
    if (!file) return;
    try { setPreview(await signatureFromPhoto(file)); setNote(""); } catch (e) { setNote((e as Error).message); }
  }
  async function save() {
    try { await api("/me/signature", "PUT", { data: preview }); setCurrent(preview); setPreview(""); setNote("Signature saved"); }
    catch (e) { setNote((e as Error).message); }
  }
  async function remove() { await api("/me/signature", "DELETE"); setCurrent(null); setNote("Signature removed"); }

  return (
    <>
      <h1>Your signature</h1>
      <nav><a href="/profile">Profile</a><a href="/company">Company</a></nav>
      {current === undefined ? <p>Loading</p> : current
        ? <div className="row"><p>Your saved signature</p><img src={current} alt="Your signature" style={{ maxWidth: "100%", maxHeight: 120, background: "#fff" }} /><br /><button className="link" onClick={remove}>Remove it</button></div>
        : <p>You have not added a signature yet.</p>}
      <h2>Sign with your finger or mouse</h2>
      <canvas ref={pad} className="pad" width={900} height={320} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drawing.current = false)} onPointerLeave={() => (drawing.current = false)} />
      <button type="button" onClick={useDrawing}>Use this drawing</button> <button type="button" className="link" onClick={clear}>Clear</button>
      <h2>Or take a photo of your signature</h2>
      <p className="muted">Sign with a dark pen on plain white paper and take the photo in good light. The paper is removed for you.</p>
      <label>Take or choose a photo<input type="file" accept="image/*" capture="environment" onChange={(e) => fromPhoto(e.target.files?.[0])} /></label>
      {preview && (
        <div className="row">
          <p>Preview</p><img src={preview} alt="Signature preview" style={{ maxWidth: "100%", maxHeight: 120, background: "#fff" }} /><br />
          <button type="button" onClick={save}>Save as my signature</button>
        </div>
      )}
      <p role="status">{note}</p>
      <p className="muted">Your signature is added to a letter only when you approve it. It does not replace the rules your organisation or the law may set for signed documents.</p>
    </>
  );
}
