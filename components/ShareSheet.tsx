"use client";
import { useRef, useState } from "react";
import { download } from "../lib/scan";
import { useBackLayer } from "../lib/backlayer";

export type ShareOption = { id: string; label: string; hint?: string; make: () => Promise<{ blob: Blob; name: string }> };
/** "Share as…": pick the kind of file, watch it being made, then the device's own share list opens (WhatsApp, email, Bluetooth, Drive…). On a computer or TV with no share list, the file is downloaded instead. */
export default function ShareSheet({ title = "Share", options, onClose }: { title?: string; options: ShareOption[]; onClose: () => void }) {
  useBackLayer(true, onClose);
  const [busy, setBusy] = useState<string>(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [ready, setReady] = useState<null | { file: File; label: string }>(null); const dead = useRef(false);
  const nav = (typeof navigator !== "undefined" ? navigator : undefined) as (Navigator & { canShare?: (d: ShareData) => boolean }) | undefined;
  const size = (b: Blob) => (b.size > 1e6 ? `${(b.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b.size / 1e3))} KB`);
  async function open(file: File, label: string, fromReady = false) {
    if (nav?.share && nav.canShare?.({ files: [file] })) {
      setMsg(`Opening the share list for your ${label}…`);
      try { await nav.share({ files: [file], title: file.name }); setReady(null); setMsg(`✓ Shared your ${label}.`); setTimeout(() => { if (!dead.current) onClose(); }, 1200); }
      catch (e) { const n = (e as Error).name; if (n === "AbortError") { setReady(null); setMsg("Cancelled. Nothing was sent."); } else if (n === "NotAllowedError" && !fromReady) { setReady({ file, label }); setMsg(`Your ${label} is ready (${size(file)}). Tap “Share now” to send it.`); } else setErr("I could not open the share list. Use Download, then send the file from your files."); }
    } else { download(file, file.name); setReady(null); setMsg(`This screen has no share list, so your ${label} was downloaded (${file.name}). Attach it in WhatsApp, email or anywhere you like.`); }
  }
  async function pick(o: ShareOption) {
    if (busy) return; setErr(""); setMsg(""); setReady(null); setBusy(o.id);
    try { const r = await o.make(); const file = new File([r.blob], r.name, { type: r.blob.type || "application/octet-stream" }); setBusy(""); await open(file, o.label); }
    catch (e) { setBusy(""); setErr((e as Error).message || "Could not get it ready"); }
  }
  return <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
    <div className="sheet-in">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>{title} as…</h2><button type="button" className="bt ghost sm" disabled={!!busy} onClick={onClose}>Close</button></div>
      <p className="muted" style={{ margin: ".3rem 0" }}>Choose the kind of file to send. I will make it, then open your share list.</p>
      <div style={{ display: "grid", gap: ".4rem" }}>{options.map((o) => <button key={o.id} type="button" className="bt ghost" disabled={!!busy} aria-label={`Share as ${o.label}`} onClick={() => void pick(o)} style={{ margin: 0, textAlign: "left", display: "flex", justifyContent: "space-between", gap: ".5rem", alignItems: "center" }}><span><b>{o.label}</b>{o.hint && <span className="muted" style={{ display: "block", fontSize: ".82rem" }}>{o.hint}</span>}</span>{busy === o.id && <span aria-hidden="true">⏳</span>}</button>)}</div>
      {busy && <p role="status" aria-live="polite" style={{ margin: ".5rem 0 0" }}><span aria-hidden="true">⏳ </span>Getting your {options.find((o) => o.id === busy)?.label} ready… please wait, this can take a few seconds.</p>}
      {!busy && msg && <p role="status" aria-live="polite" style={{ margin: ".5rem 0 0" }}>{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {ready && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", marginTop: ".4rem" }}><button type="button" className="bt" onClick={() => void open(ready.file, ready.label, true)}>↗ Share now</button><button type="button" className="bt ghost" onClick={() => download(ready.file, ready.file.name)}>⬇ Download instead</button></div>}
    </div>
  </div>;
}
