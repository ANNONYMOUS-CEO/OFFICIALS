"use client";
import { useBackLayer } from "../lib/backlayer";
import { useCallback, useEffect, useRef, useState } from "react";
import { renderPdf } from "../lib/pdfpreview";
import { download, makeZip } from "../lib/scan";
import PenPad, { type PenResult } from "./PenPad";

export type OutItem = { key: string; label: string; off?: boolean };
export type Box = { id: string; label: string; x: number; y: number; w: number; h: number; pg: number; all?: boolean }; // a picture on the page, in mm
type Props = {
  name: string;                                   // file name without extension
  items?: OutItem[];                              // things that can be left out (letterhead, signature, stamp…)
  make: (off: Set<string>) => Promise<Blob>;      // the PDF; everything else is made from it or beside it
  word?: (off: Set<string>) => Promise<Blob>;
  excel?: () => Promise<Blob>;
  onClose: () => void;
  boxes?: () => Box[];                             // pictures that can be dragged right on the preview
  onMoveBox?: (id: string, x: number, y: number, off: Set<string>) => void;
  nudges?: { key: string; label: string }[];      // whole things moved with small arrows: the letter text, the letterhead
  onNudge?: (key: string, dx: number, dy: number) => void; onNudgeReset?: () => void;
  onCopy?: (src: string, page: number) => Promise<void>; // keeps this page as a picture in My files, to paste somewhere else
  startWithPen?: boolean;                         // opens the pen as soon as the first page is ready
  onPen?: (r: PenResult, page: number) => void;     // handwriting done on the page: placed where it was written
  onResizeBox?: (id: string, factor: number, off: Set<string>) => void;
  onTable?: () => void;                            // make a table right here and it goes into the document
  onPeople?: () => void;                           // "My people": use a saved person's letterhead, logo, signature and stamp
  onSuggest?: () => void;                          // "check the suggested output": a cleaner version of the words, to accept or leave
  onArrange?: (off: Set<string>) => void;         // closes the preview so things can be moved on the page itself, then comes back
  onTidy?: () => void;                            // sets the whole document out like a normal page (typing page only)
  onRestructure?: () => void;                     // sends the words to the helper to be set out properly (typing page only)
  defaultMode?: "scroll" | "swipe";               // swipe = one page at a time, slide sideways; scroll = rolled out like a PDF
};
const slug = (s: string) => (s || "document").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document";
const toBlob = (c: HTMLCanvasElement, type: string, q = 0.92) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not save the picture"))), type, q));

export default function OutputSheet({ name, items = [], make, word, excel, onClose, onRestructure, onTidy, onArrange, onPen, onSuggest, onPeople, onTable, startWithPen, onResizeBox, onCopy, boxes, onMoveBox, nudges = [], onNudge, onNudgeReset, defaultMode = "scroll" }: Props) {
  const [mode, setMode] = useState<"scroll" | "swipe">(defaultMode); const [idx, setIdx] = useState(0); const sw = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState<Set<string>>(() => new Set(items.filter((i) => i.off).map((i) => i.key))); const [pages, setPages] = useState<HTMLCanvasElement[]>([]); const [srcs, setSrcs] = useState<string[]>([]);
  const [busy, setBusy] = useState("Making your preview…"); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const [z, setZ] = useState(1); const box = useRef<HTMLDivElement>(null); const [fmt, setFmt] = useState<"jpg" | "png">("jpg"); const seq = useRef(0);

  const run = useCallback(async (o: Set<string>) => {
    const my = ++seq.current; setBusy("Making your preview…"); setErr("");
    try { const pdf = await make(o); const cv = await renderPdf(pdf, 1240); if (my !== seq.current) return; setPages(cv); setSrcs(cv.map((c) => c.toDataURL("image/jpeg", 0.85))); }
    catch (e) { if (my === seq.current) setErr((e as Error).message || "Could not make the preview"); }
    finally { if (my === seq.current) setBusy(""); }
  }, [make]);
  useEffect(() => { const t = setTimeout(() => run(off), 120); return () => clearTimeout(t); }, [off, run]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  // the phone's own Back button closes the preview and returns to the document, not to the list of templates
  useBackLayer(true, () => onCloseRef.current());
  const onCloseRef = useRef(onClose); onCloseRef.current = onClose;

  const [penOn, setPenOn] = useState(false); const penAuto = useRef(false);
  useEffect(() => { if (startWithPen && !penAuto.current && srcs.length > 0) { penAuto.current = true; setPenOn(true); } }, [startWithPen, srcs.length]); const [adj, setAdj] = useState(false); const [drag, setDrag] = useState<null | { id: string; dx: number; dy: number }>(null); const [rz, setRz] = useState<null | { id: string; f: number }>(null);
  const boxNow = boxes ? boxes() : [];
  const Over = (i: number) => boxNow.filter((b) => b.pg === i || b.all).map((b) => { const d = drag?.id === b.id ? drag : { dx: 0, dy: 0 }; const zf = rz?.id === b.id ? rz.f : 1;
    return <div key={b.id} role="button" aria-label={`Move the ${b.label}`} title={`Drag the ${b.label}`} data-box={b.id}
      style={{ position: "absolute", left: `${((b.x + d.dx) / 210) * 100}%`, top: `${((b.y + d.dy) / 297) * 100}%`, width: `${((b.w * zf) / 210) * 100}%`, height: `${((b.h * zf) / 297) * 100}%`, outline: "2px dashed #5ad1ae", background: "rgba(90,209,174,.12)", touchAction: "none", cursor: "grab", zIndex: 2 }}
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); const el = e.currentTarget; try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } const W = (el.parentElement as HTMLElement).getBoundingClientRect().width; const sx = e.clientX, sy = e.clientY; let cur = { dx: 0, dy: 0 };
        const mv = (m: PointerEvent) => { cur = { dx: ((m.clientX - sx) / W) * 210, dy: ((m.clientY - sy) / W) * 210 }; setDrag({ id: b.id, ...cur }); };
        const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setDrag(null); if (Math.abs(cur.dx) + Math.abs(cur.dy) > 0.5 && onMoveBox) onMoveBox(b.id, Math.max(0, Math.min(210 - b.w, b.x + cur.dx)), Math.max(0, Math.min(297 - b.h - 2, b.y + cur.dy)), off); };
        window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); }}>
      {onResizeBox && <span role="slider" aria-label={`Resize the ${b.label}`} aria-valuenow={Math.round(b.w)} title="Drag the corner to make it bigger or smaller" data-resize={b.id}
        style={{ position: "absolute", right: -16, bottom: -16, width: 22, height: 22, borderRadius: "50%", background: "#0f6b56", border: "3px solid #fff", touchAction: "none", cursor: "nwse-resize", zIndex: 3 }}
        onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); const el = e.currentTarget; try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } const W = (el.parentElement!.parentElement as HTMLElement).getBoundingClientRect().width; const sx = e.clientX; let f = 1;
          const mv = (m: PointerEvent) => { const dmm = ((m.clientX - sx) / W) * 210; f = Math.max(0.2, Math.min(5, (b.w + dmm) / b.w)); setRz({ id: b.id, f }); };
          const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setRz(null); if (Math.abs(f - 1) > 0.02) onResizeBox(b.id, f, off); };
          window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); }} />}
    </div>; });
  const goTo = (i: number) => { setIdx(i); if (mode === "swipe") { const el = sw.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" }); } else box.current?.querySelector(`[data-pg="${i}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const [topOn, setTopOn] = useState(() => { try { return localStorage.getItem("officials_pv_top") !== "0"; } catch { return true; } });
  const [botOn, setBotOn] = useState(() => { try { return localStorage.getItem("officials_pv_bot") !== "0"; } catch { return true; } });
  const flip = (which: "top" | "bot") => { if (which === "top") { const v = !topOn; setTopOn(v); try { localStorage.setItem("officials_pv_top", v ? "1" : "0"); } catch { /* fine */ } } else { const v = !botOn; setBotOn(v); try { localStorage.setItem("officials_pv_bot", v ? "1" : "0"); } catch { /* fine */ } } };
  const toggle = (k: string) => setOff((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const w = () => box.current?.clientWidth || 360; const h = () => box.current?.clientHeight || 600;
  const ratio = pages[0] ? pages[0].height / pages[0].width : 1.414;
  const fitPage = () => setZ(Math.max(0.3, Math.min(1, (h() - 24) / (ratio * (w() - 24)))));
  const actual = () => setZ(Math.min(3, 794 / (w() - 24)));
  const zoom = (f: number) => setZ((v) => Math.max(0.3, Math.min(4, +(v * f).toFixed(2))));

  async function act(what: string, fn: () => Promise<void>) { setMsg(""); setErr(""); setBusy(what); try { await fn(); } catch (e) { setErr((e as Error).message || "That did not work"); } finally { setBusy(""); } }
  const getPdf = () => make(off);
  const dlPdf = () => act("Making the PDF…", async () => { download(await getPdf(), `${slug(name)}.pdf`); setMsg("PDF saved."); });
  const dlWord = () => act("Making the Word file…", async () => { download(await word!(off), `${slug(name)}.docx`); setMsg("Word file saved. Open it in Word or WPS."); });
  const dlExcel = () => act("Making the Excel file…", async () => { download(await excel!(), `${slug(name)}.xlsx`); setMsg("Excel file saved. The totals are real formulas."); });
  const dlPic = () => act("Making the picture…", async () => {
    const mime = fmt === "png" ? "image/png" : "image/jpeg"; const ext = fmt;
    if (pages.length === 1) { download(await toBlob(pages[0], mime), `${slug(name)}.${ext}`); setMsg("Picture saved."); return; }
    const files = []; for (let i = 0; i < pages.length; i++) files.push({ name: `${slug(name)}-page-${i + 1}.${ext}`, data: new Uint8Array(await (await toBlob(pages[i], mime)).arrayBuffer()) });
    download(makeZip(files), `${slug(name)}-pictures.zip`); setMsg(`${pages.length} pictures saved in one zip.`);
  });
  const [shareOpen, setShareOpen] = useState(false);
  /** Opens the phone's own share window (WhatsApp, email, Bluetooth, Drive...) with the file attached. */
  const shareAs = (kind: "pdf" | "pic" | "word") => act("Getting it ready to share…", async () => {
    let blob: Blob, fname: string;
    if (kind === "pdf") { blob = await getPdf(); fname = `${slug(name)}.pdf`; }
    else if (kind === "word" && word) { blob = await word(off); fname = `${slug(name)}.docx`; }
    else { blob = await toBlob(pages[idx], "image/jpeg"); fname = `${slug(name)}-page-${idx + 1}.jpg`; }
    const file = new File([blob], fname, { type: blob.type || "application/octet-stream" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      try { await nav.share({ files: [file], title: name }); setMsg("Shared."); setShareOpen(false); }
      catch (e) { if ((e as Error).name !== "AbortError") throw new Error("Could not open the share window. The file is saved instead."); }
      return;
    }
    download(blob, fname); setMsg("This screen cannot open the share window, so the file was saved. Attach it in WhatsApp, email or Bluetooth from your files.");
  });
  const print = () => act("Getting it ready to print…", async () => {
    const land = ratio < 1; const imgs = srcs.map((s) => `<img src="${s}">`).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${slug(name)}</title><style>@page{size:A4 ${land ? "landscape" : "portrait"};margin:0}html,body{margin:0;background:#fff}img{display:block;width:100%;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style></head><body>${imgs}</body></html>`;
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(f);
    await new Promise<void>((res) => { f.onload = () => res(); f.srcdoc = html; });
    setTimeout(() => { try { f.contentWindow?.focus(); f.contentWindow?.print(); } catch { setErr("This browser would not open the printer. Download the PDF and print that."); } setTimeout(() => f.remove(), 60000); }, 300);
    setMsg("Choose your printer in the window that opens.");
  });

  const B = (label: string, onClick: () => void, extra?: Partial<React.ButtonHTMLAttributes<HTMLButtonElement>>) => <button type="button" className="bt sm" onClick={onClick} disabled={!!busy || !pages.length} style={{ margin: 0, minHeight: 42 }} {...extra}>{label}</button>;
  const G = (label: string, onClick: () => void, aria?: string) => <button type="button" className="bt ghost sm" aria-label={aria || label} onClick={onClick} style={{ margin: 0, minHeight: 40 }}>{label}</button>;

  return (
    <div className="osheet" role="dialog" aria-modal="true" aria-label="Preview" style={{ position: "fixed", inset: 0, zIndex: 120, background: "#1c2420", display: "flex", flexDirection: "column", color: "#e7efec", overflow: "hidden", width: "100%", maxWidth: "100vw", boxSizing: "border-box" }}>
      <style>{`.osheet .bt.ghost{color:#e7efec !important;border-color:#5b6f67 !important;background:transparent !important}.osheet .bt.ghost:disabled{opacity:.5}.osheet label{color:#e7efec !important;text-transform:none !important;letter-spacing:0 !important}.osheet select{background:#fff;color:#10231e}`}</style>
      <div style={{ display: "flex", alignItems: "center", gap: ".4rem", padding: ".5rem .6rem", borderBottom: "1px solid #33423c", flexWrap: "wrap", maxWidth: "100vw", boxSizing: "border-box" }}>
        <button type="button" className="bt sm" onClick={onClose} style={{ margin: 0, minHeight: 40, flex: "1 1 60%" }}>← Close preview, back to my document</button>
        <button type="button" className="bt ghost sm" aria-pressed={topOn} aria-label={topOn ? "Hide the options at the top" : "Show the options at the top"} onClick={() => flip("top")} style={{ margin: 0, minHeight: 40, flex: "0 0 auto" }}>{topOn ? "▲ Hide options" : "▼ Options"}</button>
        {topOn && <span style={{ display: "flex", gap: ".25rem", alignItems: "center", flexWrap: "wrap", minWidth: 0 }}>{G("−", () => zoom(1 / 1.25), "Zoom out")}<span aria-live="polite" style={{ minWidth: 44, textAlign: "center", fontSize: ".85rem" }}>{Math.round(z * 100)}%</span>{G("+", () => zoom(1.25), "Zoom in")}{G("Fit width", () => setZ(1))}{G("Whole page", fitPage)}{G("Real size", actual)}</span>}
        {topOn && <span style={{ display: "flex", gap: ".25rem", width: "100%", flexWrap: "wrap" }}>{onTable && <button type="button" className="bt ghost sm" aria-label="Insert a table" onClick={onTable} style={{ margin: 0, minHeight: 38 }}>▦ Insert a table</button>}{onPeople && <button type="button" className="bt ghost sm" aria-label="Attach to your document" onClick={onPeople} style={{ margin: 0, minHeight: 38 }}>📎 Attach</button>}{onTidy && <button type="button" className="bt ghost sm" aria-label="Arrange the document" onClick={onTidy} style={{ margin: 0, minHeight: 38 }}>📐 Arrange</button>}{onSuggest && <button type="button" className="bt ghost sm" aria-label="Check the suggested output" onClick={onSuggest} style={{ margin: 0, minHeight: 38 }}>💡 Check the suggested output</button>}{onPen && <button type="button" className="bt ghost sm" aria-label="Write with a pen" onClick={() => setPenOn(true)} style={{ margin: 0, minHeight: 38 }}>✍ Write with a pen</button>}{onArrange && <button type="button" className="bt ghost sm" onClick={() => onArrange(off)} style={{ margin: 0, minHeight: 38 }}>✥ Rearrange on the page</button>}{onRestructure && <button type="button" className="bt ghost sm" onClick={onRestructure} style={{ margin: 0, minHeight: 38 }}>Restructure</button>}<button type="button" className={mode === "swipe" ? "bt sm" : "bt ghost sm"} aria-pressed={mode === "swipe"} onClick={() => setMode("swipe")} style={{ margin: 0, minHeight: 38 }}>Swipe pages</button><button type="button" className={mode === "scroll" ? "bt sm" : "bt ghost sm"} aria-pressed={mode === "scroll"} onClick={() => setMode("scroll")} style={{ margin: 0, minHeight: 38 }}>Scroll like a PDF</button></span>}
      </div>
      {topOn && items.length > 0 && <div style={{ padding: ".4rem .6rem", borderBottom: "1px solid #33423c", display: "flex", gap: ".4rem 1rem", flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: ".85rem", opacity: .8 }}>Tick what you want on it. I place it for you:</span>
        {items.map((it) => <label key={it.key} style={{ display: "flex", gap: ".35rem", alignItems: "center", margin: 0, fontSize: ".95rem", minHeight: 36 }}><input type="checkbox" style={{ width: 20, height: 20 }} checked={!off.has(it.key)} onChange={() => toggle(it.key)} />{it.label}</label>)}
        {(nudges.length > 0 || boxNow.length > 0) && <button type="button" className="bt ghost sm" aria-expanded={adj} onClick={() => setAdj(!adj)} style={{ margin: 0, minHeight: 36 }}>{adj ? "▲ Hide" : "✥ Move things"}</button>}
      </div>}
      {topOn && adj && <div style={{ padding: ".4rem .6rem", borderBottom: "1px solid #33423c", display: "grid", gap: ".4rem" }}>
        {boxNow.length > 0 && <p style={{ margin: 0, fontSize: ".85rem", opacity: .85 }}>Drag the logo, signature or stamp on the page to move it. Use the arrows to move the whole letter or the letterhead.</p>}
        {nudges.map((n) => <div key={n.key} style={{ display: "flex", gap: ".3rem", alignItems: "center", flexWrap: "wrap" }}><span style={{ minWidth: 92, fontSize: ".9rem" }}>{n.label}</span>
          {([["▲", 0, -2], ["▼", 0, 2], ["◀", -2, 0], ["▶", 2, 0]] as [string, number, number][]).map(([g, dx, dy]) => <button key={g} type="button" className="bt ghost sm" aria-label={`Move ${n.label} ${g === "▲" ? "up" : g === "▼" ? "down" : g === "◀" ? "left" : "right"}`} onClick={() => onNudge?.(n.key, dx, dy)} style={{ margin: 0, minHeight: 36, minWidth: 40 }}>{g}</button>)}</div>)}
        {onResizeBox && boxNow.map((b, i) => <div key={b.id} style={{ display: "flex", gap: ".3rem", alignItems: "center", flexWrap: "wrap" }}><span style={{ minWidth: 92, fontSize: ".9rem" }}>{b.label.charAt(0).toUpperCase() + b.label.slice(1)} {i + 1}</span><button type="button" className="bt ghost sm" aria-label={`Make ${b.label} ${i + 1} smaller`} onClick={() => onResizeBox(b.id, 0.85, off)} style={{ margin: 0, minHeight: 34 }}>－ Smaller</button><button type="button" className="bt ghost sm" aria-label={`Make ${b.label} ${i + 1} bigger`} onClick={() => onResizeBox(b.id, 1.18, off)} style={{ margin: 0, minHeight: 34 }}>＋ Bigger</button></div>)}
        {nudges.length > 0 && <div><button type="button" className="bt ghost sm" onClick={() => onNudgeReset?.()} style={{ margin: 0, minHeight: 34 }}>Put the letter and letterhead back</button></div>}
      </div>}
      <div ref={box} aria-label="Pages" style={{ flex: 1, overflow: mode === "swipe" ? "hidden" : "auto", padding: mode === "swipe" ? 0 : 12, background: "#2a3430", WebkitOverflowScrolling: "touch", minHeight: 0 }}>
        {err && <p role="alert" style={{ color: "#ffb4a8", padding: 12 }}>{err}</p>}
        {busy && !pages.length && <p role="status" style={{ padding: 12 }}>{busy}</p>}
        {mode === "scroll" ? <div style={{ width: `${z * 100}%`, minWidth: 0, margin: "0 auto", opacity: busy && pages.length ? .55 : 1 }}>
          {srcs.map((s, i) => <div key={i} data-pg={i} style={{ marginBottom: 12 }}><div style={{ position: "relative" }}><img src={s} alt={`Page ${i + 1}`} style={{ width: "100%", display: "block", background: "#fff", boxShadow: "0 2px 12px rgba(0,0,0,.5)" }} />{Over(i)}</div><div style={{ textAlign: "center", fontSize: ".75rem", opacity: .7, marginTop: 3 }}>Page {i + 1} of {srcs.length}</div></div>)}
        </div> : <div ref={sw} data-swipe onScroll={() => { const el = sw.current; if (el && el.clientWidth) setIdx(Math.round(el.scrollLeft / el.clientWidth)); }} style={{ display: "flex", overflowX: "auto", overflowY: "hidden", scrollSnapType: "x mandatory", height: "100%", opacity: busy && pages.length ? .55 : 1 }}>
          {srcs.map((s, i) => <div key={i} data-pg={i} style={{ flex: "0 0 100%", scrollSnapAlign: "center", overflowY: "auto", padding: 12, boxSizing: "border-box" }}><div style={{ width: `${z * 100}%`, margin: "0 auto" }}><div style={{ position: "relative" }}><img src={s} alt={`Page ${i + 1}`} style={{ width: "100%", display: "block", background: "#fff", boxShadow: "0 2px 12px rgba(0,0,0,.5)" }} />{Over(i)}</div><div style={{ textAlign: "center", fontSize: ".75rem", opacity: .7, marginTop: 3 }}>Page {i + 1} of {srcs.length}</div></div></div>)}
        </div>}
      </div>
      {srcs.length > 0 && <div role="tablist" aria-label="Pages overview" style={{ display: "flex", gap: ".4rem", overflowX: "auto", padding: ".4rem .6rem", background: "#16201c", borderTop: "1px solid #33423c" }}>
        {srcs.map((s, i) => <button key={i} type="button" role="tab" aria-selected={idx === i} aria-label={`Go to page ${i + 1}`} onClick={() => goTo(i)} style={{ flex: "0 0 auto", padding: 0, border: idx === i ? "2px solid #5ad1ae" : "2px solid transparent", borderRadius: 6, background: "#fff", width: 46, height: 64, overflow: "hidden", position: "relative" }}><img src={s} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} /><span style={{ position: "absolute", bottom: 0, right: 0, background: "#16201c", color: "#fff", fontSize: ".65rem", padding: "0 4px", borderRadius: 4 }}>{i + 1}</span></button>)}
      </div>}
      <div style={{ padding: ".3rem .6rem", borderTop: "1px solid #33423c", background: "#16201c", maxHeight: "34vh", overflowY: "auto", boxSizing: "border-box" }}>
        <button type="button" className="bt ghost sm" aria-pressed={botOn} aria-label={botOn ? "Hide the buttons at the bottom" : "Show the buttons at the bottom"} onClick={() => flip("bot")} style={{ margin: "0 0 .3rem", minHeight: 34, width: "100%" }}>{botOn ? "▼ Hide download and print buttons" : "▲ Download, print and copy"}</button>
        {botOn && <>{(msg || (busy && pages.length > 0)) && <p role="status" style={{ margin: "0 0 .35rem", fontSize: ".9rem" }}>{busy && pages.length ? busy : msg}</p>}
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
          {B("Download PDF", dlPdf)}
          {word && B("Download Word", dlWord)}
          {excel && B("Download Excel", dlExcel)}
          <span style={{ display: "flex", gap: ".25rem", alignItems: "center" }}>{B("Download picture", dlPic)}<select aria-label="Picture type" value={fmt} onChange={(e) => setFmt(e.target.value as "jpg" | "png")} style={{ margin: 0, width: "auto", minHeight: 42 }}><option value="jpg">JPG</option><option value="png">PNG</option></select></span>
          {onCopy && B("📋 Copy this page as a picture", async () => { try { await onCopy(srcs[idx], idx); setMsg("Copied. Paste it from Insert, then My copied pictures, or in Studio."); } catch (e) { setErr((e as Error).message || "Could not copy"); } })}
          {B("Print", print)}
          {B("↗ Share", () => setShareOpen((v) => !v), { "aria-expanded": shareOpen, "aria-label": "Share" })}
          {shareOpen && <span role="group" aria-label="Share as" style={{ display: "flex", gap: ".3rem", flexWrap: "wrap", width: "100%", alignItems: "center" }}><span className="muted" style={{ fontSize: ".85rem" }}>Send by WhatsApp, email, Bluetooth and more as:</span>{B("PDF", () => shareAs("pdf"), { "aria-label": "Share as PDF" })}{B("Picture", () => shareAs("pic"), { "aria-label": "Share as a picture" })}{word && B("Word", () => shareAs("word"), { "aria-label": "Share as Word" })}</span>}
        </div></>}
      </div>
      {penOn && <PenPad page={srcs[idx]} onCancel={() => setPenOn(false)} onDone={(r) => { setPenOn(false); onPen?.(r, idx); }} />}
    </div>
  );
}
