"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../lib/api";
import { activeSpaceId } from "../../../lib/spaces";
import { LANGS, canDictate, startDictation, type Dictation } from "../../../lib/dictate";
import { designPicture, listDesigns, type DesignRow } from "../../../lib/designimg";
import { loadScaled, download, toJpeg } from "../../../lib/scan";
import { readText } from "../../../lib/ocr";
import { signatureFromPhoto } from "../../../lib/signature";
import { writePdf, type Header } from "../../../lib/writepdf";

type Mine = { brand: any; sig: string | null; stamp: string | null } | null;
const FONTS: [string, string][] = [["Arial", "Arial (clean)"], ["Times New Roman", "Times New Roman (formal)"], ["Courier New", "Courier (typewriter)"]];
const SIZES = [9, 10, 11, 12, 14, 16, 18, 24, 32];
const DRAFT = "officials_write_draft";
const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const L = (t: string) => `<div>${t}</div>`;
// Ready-made layouts. Words in [brackets] are for you to replace.
const STARTERS: Record<string, { label: string; html: () => string }> = {
  letter: { label: "Formal letter", html: () => `<div style="text-align:right">[Your address]</div>${L(`<div style="text-align:right">${today()}</div>`)}${L("<br>")}${L("The [Title of person]")}${L("[Name of organisation]")}${L("[Address]")}${L("<br>")}${L("Dear Sir/Madam,")}${L("<br>")}${L("<b><u>[SUBJECT OF THE LETTER]</u></b>")}${L("<br>")}${L("[Write your letter here.]")}${L("<br>")}${L("Yours faithfully,")}${L("<br><br>")}${L("[Your name]")}` },
  application: { label: "Job application", html: () => `${L(`<div style="text-align:right">${today()}</div>`)}${L("The Human Resources Manager,")}${L("[Company name]")}${L("[Address]")}${L("<br>")}${L("Dear Sir/Madam,")}${L("<br>")}${L("<b><u>APPLICATION FOR THE POST OF [JOB TITLE]</u></b>")}${L("<br>")}${L("I write to apply for the position of [job title] advertised on [where you saw it]. [Say who you are and what you have done.]")}${L("<br>")}${L("I have attached my CV and certificates. I am available for an interview at your convenience.")}${L("<br>")}${L("Yours faithfully,")}${L("<br><br>")}${L("[Your name]")}${L("[Phone number]")}` },
  report: { label: "Short report", html: () => `<h1>[Report title]</h1>${L(`Prepared by [name] · ${today()}`)}${L("<br>")}<h2>1. Introduction</h2>${L("[Why this report was written.]")}<h2>2. Findings</h2>${L("[What you found.]")}<h2>3. Recommendations</h2>${L("[What should be done.]")}` },
  minutes: { label: "Meeting minutes", html: () => `<h1>Minutes of meeting</h1>${L(`Date: ${today()}`)}${L("Place: [place]")}${L("Present: [names]")}${L("Absent: [names]")}${L("<br>")}<h2>Agenda</h2><ol><li>[Item]</li><li>[Item]</li></ol><h2>Decisions and action</h2><ul><li>[Decision] , [who] , [by when]</li></ul>${L("Meeting ended at [time].")}` },
  receipt: { label: "Receipt note", html: () => `<h1>Receipt</h1>${L(`Date: ${today()}`)}${L("Received from: [name]")}${L("Amount: [amount in figures]")}${L("Amount in words: [words]")}${L("Being payment for: [reason]")}${L("<br><br>")}${L("Received by: [name and signature]")}` },
};
const uid = () => Math.random().toString(36).slice(2, 8);
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read the picture")); r.readAsDataURL(f); });
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));

export default function Write() {
  const body = useRef<HTMLDivElement>(null); const paper = useRef<HTMLDivElement>(null); const saved = useRef<Range | null>(null);
  const [who, setWho] = useState<"ask" | "mine" | "other" | "none">("ask"); const [mine, setMine] = useState<Mine>(null); const [mineMsg, setMineMsg] = useState("");
  const [header, setHeader] = useState<(Header & { name?: string }) | null>(null); const [numbers, setNumbers] = useState(true); const [title, setTitle] = useState("Document");
  const [sheet, setSheet] = useState(false); const [menu, setMenu] = useState<null | { x: number; y: number; kind: "img" | "text" | "mv" | "mvimg"; el?: HTMLElement }>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [designs, setDesigns] = useState<DesignRow[] | null>(null);
  const [lang, setLang] = useState("en-NG"); const [talk, setTalk] = useState(false); const [live, setLive] = useState(""); const stopTalk = useRef<null | Dictation>(null); const [paused, setPaused] = useState(false); const [tools, setTools] = useState(true);
  const [other, setOther] = useState({ name: "", address: "", phone: "", email: "" }); const [pgPx, setPgPx] = useState(1123); const [bodyH, setBodyH] = useState(0); const [stats, setStats] = useState({ words: 0, saved: "" });
  const [canTalk, setCanTalk] = useState(false); useEffect(() => setCanTalk(canDictate()), []);
  const phoneFile = useRef<HTMLInputElement>(null); const [phoneKind, setPhoneKind] = useState<"logo" | "sig" | "stamp" | "pic" | "head" | "ocr">("pic");

  // ---- setup ----
  useEffect(() => {
    try { const d = localStorage.getItem(DRAFT); if (d && body.current) { body.current.innerHTML = d; setWho("none"); } } catch { /* no draft */ }
    if (body.current && !body.current.innerHTML.trim()) body.current.innerHTML = "<div><br></div>";
    try { const pic = sessionStorage.getItem("officials_import_picture"); if (pic && body.current) { sessionStorage.removeItem("officials_import_picture"); body.current.innerHTML += `<div><img src="${pic}" data-kind="pic" style="width:420px;max-width:100%" alt="pic"></div><div><br></div>`; setWho("none"); } } catch { /* nothing carried */ }
    document.execCommand("defaultParagraphSeparator", false, "div");
    const ro = new ResizeObserver(() => { if (paper.current) setPgPx(paper.current.getBoundingClientRect().width * 297 / 210); if (body.current) setBodyH(body.current.scrollHeight); }); if (paper.current) ro.observe(paper.current); if (body.current) ro.observe(body.current);
    const sel = () => { const s = window.getSelection(); if (s && s.rangeCount && body.current?.contains(s.anchorNode)) saved.current = s.getRangeAt(0).cloneRange(); };
    document.addEventListener("selectionchange", sel); return () => { ro.disconnect(); document.removeEventListener("selectionchange", sel); };
  }, []);
  const save = useCallback(() => { try { if (body.current) { localStorage.setItem(DRAFT, body.current.innerHTML); const t = (body.current.innerText || "").trim(); setStats({ words: t ? t.split(/\s+/).length : 0, saved: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) }); } } catch { setStats((x) => ({ ...x, saved: "" })); } }, []);
  useEffect(() => { const t = setInterval(save, 2500); return () => clearInterval(t); }, [save]);

  async function pickMine() {
    setWho("mine"); setMineMsg("Loading your details…");
    try {
      const space = activeSpaceId(); const brand = await api(`/brand/${encodeURIComponent(space)}`); let sig: string | null = null, stamp: string | null = null;
      try { sig = (await api("/me/signature")).signature || null; } catch { /* none */ }
      const m = /^company:(.+)$/.exec(space); if (m) { try { stamp = (await api(`/companies/${m[1]}`)).stamp || null; } catch { /* none */ } }
      setMine({ brand: brand || {}, sig, stamp }); setMineMsg("");
    } catch { setMine(null); setMineMsg("Sign in to use your saved details. You can still type new ones or add pictures from your phone."); }
  }

  // ---- editing helpers ----
  const focusBody = () => { const b = body.current; if (!b) return; b.focus(); const s = window.getSelection(); if (s && saved.current) { s.removeAllRanges(); s.addRange(saved.current); } };
  const cmd = (c: string, v?: string) => { focusBody(); document.execCommand(c, false, v); save(); };
  function setSize(pt: number) {
    focusBody(); document.execCommand("fontSize", false, "7");
    body.current?.querySelectorAll<HTMLElement>('font[size="7"]').forEach((f) => { const s = document.createElement("span"); s.style.fontSize = `${pt}pt`; s.innerHTML = f.innerHTML; f.replaceWith(s); }); save();
  }
  function blockOfCaret(): HTMLElement | null { const s = window.getSelection(); let n: Node | null = s?.anchorNode || null; while (n && n !== body.current) { if (n.nodeType === 1 && ["DIV", "P", "LI", "H1", "H2", "H3"].includes((n as HTMLElement).tagName)) return n as HTMLElement; n = n.parentNode; } return null; }
  function spacing(v: number) { focusBody(); const b = blockOfCaret(); if (b) b.style.lineHeight = String(v); save(); }
  function insertHtml(html: string) { focusBody(); document.execCommand("insertHTML", false, html); save(); }
  const imgHtml = (src: string, widthPx: number, kind: string) => `<img src="${src}" data-kind="${kind}" style="width:${widthPx}px;max-width:100%" alt="${kind}">&nbsp;`;
  const detailsHtml = (d: { name?: string; address?: string; phone?: string; email?: string; website?: string; reg_no?: string }) =>
    `<div><b>${esc(d.name || "")}</b></div>` + [d.address, d.phone && `Tel: ${d.phone}`, d.email, d.website, d.reg_no && `RC ${d.reg_no}`].filter(Boolean).map((l) => `<div>${esc(String(l))}</div>`).join("") + "<div><br></div>";

  async function fromPhone(f: File | undefined) {
    if (!f) return; setErr(""); setBusy("Preparing…");
    try {
      if (phoneKind === "sig") insertHtml(imgHtml(await signatureFromPhoto(f), 150, "signature"));
      else if (phoneKind === "head") { const c = await loadScaled(f, 1600); setHeader({ src: toJpeg(c, 1600, 0.85), w: c.width, h: c.height, every: false, top: 40, name: "Your picture" }); }
      else if (phoneKind === "ocr") { const c = await loadScaled(f); setBusy("Reading the text (first time loads the reader)…"); const r = await readText(c); insertHtml(r.text ? r.text.split(/\n/).map((l) => `<div>${esc(l) || "<br>"}</div>`).join("") : "<div>(No text found)</div>"); }
      else insertHtml(imgHtml(await fileUrl(f), phoneKind === "logo" ? 140 : phoneKind === "stamp" ? 120 : 420, phoneKind));
      setSheet(false);
    } catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); if (phoneFile.current) phoneFile.current.value = ""; }
  }
  const pick = (k: typeof phoneKind) => { setPhoneKind(k); phoneFile.current?.click(); };
  async function openDesigns() { setDesigns(null); try { setDesigns(await listDesigns(activeSpaceId())); } catch { setDesigns([]); } }
  async function useDesign(id: string) { setBusy("Bringing it in…"); try { const d = await designPicture(id); setHeader({ src: d.src, w: d.w, h: d.h, every: false, top: 40, name: d.name }); setSheet(false); } catch (e) { setErr((e as Error).message || "Could not open that design"); } finally { setBusy(""); } }

  // ---- voice ----
  function speak() {
    if (stopTalk.current) { stopTalk.current(); return; }
    let last = ""; setTalk(true); setPaused(false); setLive("Listening… it keeps going while you think. Tap Pause to rest or Stop when you finish. Say full stop, comma or new line for marks.");
    stopTalk.current = startDictation(lang, (t) => { last = t; setLive(t); }, (why) => { setTalk(false); setPaused(false); stopTalk.current = null; setLive(why || ""); if (last) { insertHtml(last.split("\n").map((l) => `<div>${esc(l) || "<br>"}</div>`).join("")); setLive(""); } });
  }

  function pauseTalk() { stopTalk.current?.pause(); setPaused(true); }
  function resumeTalk() { stopTalk.current?.resume(); setPaused(false); }

  // ---- long press / right click ----
  const pressT = useRef<ReturnType<typeof setTimeout> | null>(null);
  function openMenuAt(x: number, y: number, target: HTMLElement | null) {
    const img = target?.closest("img") as HTMLElement | null; const mv = target?.closest(".mv") as HTMLElement | null; const s = window.getSelection();
    if (mv && img) setMenu({ x, y, kind: "mvimg", el: mv }); else if (mv) setMenu({ x, y, kind: "mv", el: mv }); else if (img) setMenu({ x, y, kind: "img", el: img });
    else if (s && !s.isCollapsed && body.current?.contains(s.anchorNode)) setMenu({ x, y, kind: "text" }); else return false; return true;
  }
  const onDown = (e: React.PointerEvent) => { setMenu(null); if (e.button > 0) return; const t = e.target as HTMLElement; if (t.closest(".mvh") || (t.closest(".mv") && t.tagName === "IMG")) { startDrag(e, t.closest(".mv") as HTMLElement); return; } const x = e.clientX, y = e.clientY; pressT.current = setTimeout(() => openMenuAt(x, y, t), 550); };
  const cancelPress = () => { if (pressT.current) clearTimeout(pressT.current); pressT.current = null; };
  const onCtx = (e: React.MouseEvent) => { if (openMenuAt(e.clientX, e.clientY, e.target as HTMLElement)) e.preventDefault(); };

  function startDrag(e: React.PointerEvent, mv: HTMLElement) {
    e.preventDefault(); const pr = body.current!.getBoundingClientRect(); const sx = e.clientX, sy = e.clientY, ox = mv.offsetLeft, oy = mv.offsetTop; const el = e.target as HTMLElement; try { el.setPointerCapture?.(e.pointerId); } catch { /* fine */ }
    const move = (m: PointerEvent) => { mv.style.left = Math.max(0, Math.min(pr.width - 40, ox + m.clientX - sx)) + "px"; mv.style.top = Math.max(0, oy + m.clientY - sy) + "px"; };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); save(); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  function makeMovable(el?: HTMLElement) {
    const b = body.current!; const br = b.getBoundingClientRect(); const id = uid(); const mv = document.createElement("div"); mv.className = "mv"; mv.dataset.id = id;
    const place = (r: DOMRect) => { mv.style.left = Math.max(0, r.left - br.left) + "px"; mv.style.top = Math.max(0, r.top - br.top) + "px"; };
    const ph = document.createElement("span"); ph.className = "ph"; ph.dataset.for = id; ph.contentEditable = "false";
    if (el && el.tagName === "IMG") { const r = el.getBoundingClientRect(); place(r); mv.style.width = r.width + "px"; el.replaceWith(ph); const im = el as HTMLImageElement; im.style.width = "100%"; mv.appendChild(im); }
    else { const s = window.getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return; const rg = s.getRangeAt(0); const r = rg.getBoundingClientRect(); place(r); mv.style.width = Math.max(160, r.width + 24) + "px"; const frag = rg.extractContents(); const h = document.createElement("span"); h.className = "mvh"; h.contentEditable = "false"; h.textContent = "✥ drag"; mv.appendChild(h); const inner = document.createElement("div"); inner.appendChild(frag); mv.appendChild(inner); rg.insertNode(ph); s.removeAllRanges(); }
    b.appendChild(mv); setMenu(null); save();
  }
  function keepInText(mv: HTMLElement) {
    const ph = body.current!.querySelector(`.ph[data-for="${mv.dataset.id}"]`); const img = mv.querySelector("img"); const frag = document.createDocumentFragment();
    if (img) { (img as HTMLElement).style.width = Math.round(mv.getBoundingClientRect().width) + "px"; frag.appendChild(img); } else { mv.querySelectorAll(".mvh").forEach((x) => x.remove()); mv.firstElementChild?.childNodes.forEach((n) => frag.appendChild(n.cloneNode(true))); }
    if (ph) { ph.replaceWith(frag); } else { body.current!.appendChild(frag); } mv.remove(); setMenu(null); save();
  }
  function imgAct(el: HTMLElement, a: "bigger" | "smaller" | "left" | "center" | "right" | "remove") {
    const w = el.getBoundingClientRect().width;
    if (a === "bigger") el.style.width = Math.round(w * 1.2) + "px"; else if (a === "smaller") el.style.width = Math.max(30, Math.round(w / 1.2)) + "px";
    else if (a === "remove") { const mv = el.closest(".mv"); (mv || el).remove(); } else { let p = el.parentElement as HTMLElement; if (p === body.current) { const d = document.createElement("div"); el.replaceWith(d); d.appendChild(el); p = d; } p.style.textAlign = a; }
    setMenu(null); save();
  }

  async function download_() {
    if (!body.current) return; setErr(""); setBusy("Making your PDF…");
    try { const b = await writePdf(body.current, { header, numbers, title }); download(b, `${(title || "document").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document"}.pdf`); }
    catch (e) { setErr((e as Error).message || "Could not make the PDF"); } finally { setBusy(""); }
  }
  function fresh() { if (!confirm("Start a new document? What you typed will be cleared.")) return; if (body.current) body.current.innerHTML = "<div><br></div>"; setHeader(null); save(); }
  const tb = (label: string, onClick: () => void, extra?: string) => <button type="button" className="bt ghost sm" aria-label={extra || label} onMouseDown={(e) => e.preventDefault()} onClick={onClick} style={{ margin: 0 }}>{label}</button>;
  const mmPx = pgPx / 297;

  return (
    <main className="wrap" style={{ maxWidth: 900, paddingBottom: "6rem" }}>
      <style>{`.paper{position:relative;background-color:#fff !important;color:#1b2b26 !important;border:1px solid #d6dfdb;box-shadow:0 2px 12px rgba(0,0,0,.08);margin:.6rem auto;max-width:794px}
.paper .body{box-sizing:border-box;outline:0;color:#1b2b26 !important;min-height:var(--pg);font-family:Arial,Helvetica,sans-serif;font-size:12pt;line-height:1.4;color:#1b2b26;position:relative;word-wrap:break-word}
.paper .body img{max-width:100%;cursor:pointer}.paper .body img:active{outline:2px solid var(--seal)}
.mv{position:absolute;border:1.5px dashed var(--seal);background:rgba(255,255,255,.92);padding:.25rem;min-width:80px;resize:horizontal;overflow:auto;z-index:3}
.mv .mvh{display:block;font-size:.7rem;color:var(--seal-deep);cursor:grab;touch-action:none;user-select:none;margin-bottom:.15rem}
.mv img{touch-action:none;cursor:grab;display:block}.ph{display:inline}
.wstick{position:sticky;top:0;z-index:20;background:var(--paper,#fff);border-bottom:1px solid #d6dfdb}.wbar{display:flex;gap:.3rem;align-items:center;padding:.35rem 0}.wbar .bt{min-height:40px}.wtray{overflow-y:auto;overflow-x:hidden;transition:max-height .25s ease,opacity .2s ease}.wtool{padding:.1rem 0 .35rem;display:flex;flex-wrap:wrap;gap:.3rem;align-items:center}.wtool .bt{min-width:40px;min-height:40px;padding:.2rem .55rem}.wtool select{min-height:40px;max-width:46vw}.wsep{display:none}
.wmenu{position:fixed;z-index:90;background:#fff;border:1px solid #d6dfdb;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.2);padding:.3rem;display:grid;min-width:190px}
.wmenu button{background:none;border:0;text-align:left;padding:.55rem .7rem;border-radius:8px;font-size:.95rem}.wmenu button:hover{background:var(--seal-soft)}
.pgl{position:absolute;right:0;font-size:.65rem;color:#a07a1f;pointer-events:none;border-top:2px solid rgba(201,154,46,.8);padding:1px 4px 0 6px;background:rgba(255,255,255,.85);border-radius:0 0 0 6px}`}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: ".5rem", flexWrap: "wrap" }}>
        <h1 style={{ margin: 0 }}>Type a document</h1>
        <div style={{ display: "flex", gap: ".4rem" }}><button type="button" className="bt ghost sm" onClick={() => setWho("ask")}>Who is this for?</button><button type="button" className="bt ghost sm" onClick={fresh}>New</button></div>
      </div>
      <p className="muted" style={{ margin: ".2rem 0" }}>Type like in Word. Hold your finger (or right-click) on a picture or highlighted words to decide if they stay in the text or become a movable box.</p>

      <div className="wstick">
      <div className="wbar">
        <button type="button" className="bt ghost sm" aria-expanded={tools} onMouseDown={(e) => e.preventDefault()} onClick={() => setTools(!tools)} style={{ margin: 0 }}>{tools ? "▲ Hide tools" : "▼ Tools"}</button>
        {canTalk && (!talk ? <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={speak} style={{ margin: 0 }}>🎤 Speak</button> : <>
          {paused ? <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={resumeTalk} style={{ margin: 0 }}>▶ Continue</button> : <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={pauseTalk} style={{ margin: 0 }}>⏸ Pause</button>}
          <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={speak} style={{ margin: 0 }}>■ Stop</button></>)}
        <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { setSheet(true); openDesigns(); }} style={{ margin: "0 0 0 auto" }}>＋ Insert</button>
      </div>
      <div className="wtray" style={{ maxHeight: tools ? "40vh" : 0, opacity: tools ? 1 : 0 }}><div className="wtool" role="toolbar" aria-label="Formatting">
        {tb("↶", () => cmd("undo"), "Undo")}{tb("↷", () => cmd("redo"), "Redo")}<span className="wsep" />
        <select aria-label="Font" defaultValue="Arial" onChange={(e) => cmd("fontName", e.target.value)} style={{ margin: 0, width: "auto" }}>{FONTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select aria-label="Size" defaultValue="12" onChange={(e) => setSize(Number(e.target.value))} style={{ margin: 0, width: "auto" }}>{SIZES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        {tb("B", () => cmd("bold"), "Bold")}{tb("I", () => cmd("italic"), "Italic")}{tb("U", () => cmd("underline"), "Underline")}
        <select aria-label="Text colour" defaultValue="" onChange={(e) => { if (e.target.value) { cmd("foreColor", e.target.value); e.target.value = ""; } }} style={{ margin: 0, width: "auto" }}><option value="">Colour…</option><option value="#1b2b26">Black</option><option value="#d62828">Red</option><option value="#1d3f9e">Blue</option><option value="#0f6b56">Green</option><option value="#7a3e9d">Purple</option></select><span className="wsep" />
        {tb("⇤", () => cmd("justifyLeft"), "Align left")}{tb("↔", () => cmd("justifyCenter"), "Centre")}{tb("⇥", () => cmd("justifyRight"), "Align right")}{tb("☰", () => cmd("justifyFull"), "Justify")}<span className="wsep" />
        {tb("• List", () => cmd("insertUnorderedList"), "Bullet list")}{tb("1. List", () => cmd("insertOrderedList"), "Numbered list")}{tb("⇥ Indent", () => cmd("indent"), "Indent")}
        <select aria-label="Heading style" defaultValue="" onChange={(e) => { if (e.target.value) { cmd("formatBlock", e.target.value); e.target.value = ""; } }} style={{ margin: 0, width: "auto" }}><option value="">Style…</option><option value="div">Normal</option><option value="h1">Heading</option><option value="h2">Sub-heading</option></select>
        <select aria-label="Line spacing" defaultValue="" onChange={(e) => { if (e.target.value) { spacing(Number(e.target.value)); e.target.value = ""; } }} style={{ margin: 0, width: "auto" }}><option value="">Spacing…</option><option value="1.15">Tight</option><option value="1.4">Normal</option><option value="1.8">Wide</option><option value="2.2">Double</option></select><span className="wsep" />
      </div></div>
      </div>
      {live && <p role="status" className="muted" style={{ margin: ".3rem 0" }}>{live}</p>}
      {busy && <p role="status" className="muted">{busy}</p>}
      {err && <p className="err" role="alert">{err}</p>}

      <div className="paper" ref={paper} data-letterhead={header ? "yes" : "no"} style={{ ["--pg" as any]: pgPx + "px", ...(header ? { backgroundImage: `url(${header.src})`, backgroundSize: "100% var(--pg)", backgroundRepeat: header.every ? "repeat-y" : "no-repeat" } : {}) }}>
        {Array.from({ length: Math.max(1, Math.ceil((bodyH - 3) / pgPx)) - 0 }, (_, i) => i + 2).filter((n) => (n - 1) * pgPx < bodyH - 3).map((n) => <span key={n} className="pgl" style={{ top: pgPx * (n - 1) }}>page {n} starts</span>)}
        <div ref={body} className="body" contentEditable suppressContentEditableWarning spellCheck
          style={{ padding: `${Math.max(20, header ? header.top : 0) * mmPx}px 9.52% ${(header?.every ? 28 : 20) * mmPx}px` }}
          onInput={save} onPointerDown={onDown} onPointerUp={cancelPress} onPointerMove={() => { /* a small wobble is fine */ }} onPointerCancel={cancelPress} onContextMenu={onCtx} />
      </div>
      <p className="muted" style={{ marginTop: ".2rem" }}>{stats.words} words · about {Math.max(1, Math.ceil((bodyH - 3) / pgPx))} page{Math.ceil((bodyH - 3) / pgPx) > 1 ? "s" : ""}{stats.saved ? ` · saved on this phone at ${stats.saved}` : ""}. Gold marks at the edge show about where a page starts; long text moves to the next page by itself when you download.</p>

      <section className="card" style={{ marginTop: ".6rem" }}>
        <label>File name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} /></label>
        <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: ".2rem 0" }}><input type="checkbox" style={{ width: "auto" }} checked={numbers} onChange={(e) => setNumbers(e.target.checked)} />Number the pages</label>
        {header && <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: ".2rem 0" }}><input type="checkbox" style={{ width: "auto" }} checked={header.every} onChange={(e) => setHeader({ ...header, every: e.target.checked })} />Repeat the letterhead on every page ({header.name}) <button type="button" className="bt ghost sm" onClick={() => setHeader(null)}>Remove</button></label>}
        {header && <label>Start typing this far down the page (mm): {header.top}<input type="range" min={20} max={90} value={header.top} onChange={(e) => setHeader({ ...header, top: Number(e.target.value) })} /></label>}
        <button type="button" className="bt" onClick={download_} disabled={!!busy}>Download PDF</button>
      </section>

      <input ref={phoneFile} type="file" accept="image/*" hidden onChange={(e) => fromPhone(e.target.files?.[0])} />

      {menu && <div className="wmenu" style={{ left: Math.min(menu.x, (typeof window !== "undefined" ? window.innerWidth : 400) - 210), top: Math.min(menu.y, (typeof window !== "undefined" ? window.innerHeight : 600) - 280) }} role="menu">
        {menu.kind === "text" && <button type="button" role="menuitem" onClick={() => makeMovable()}>Make these words a movable box</button>}
        {menu.kind === "img" && menu.el && <>
          <button type="button" role="menuitem" onClick={() => makeMovable(menu.el)}>Make movable (put it anywhere)</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "bigger")}>Bigger</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "smaller")}>Smaller</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "left")}>Align left</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "center")}>Centre</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "right")}>Align right</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "remove")}>Remove</button></>}
        {(menu.kind === "mv" || menu.kind === "mvimg") && menu.el && <>
          <button type="button" role="menuitem" onClick={() => keepInText(menu.el!)}>Keep in the text</button>
          {menu.kind === "mvimg" && <><button type="button" role="menuitem" onClick={() => { const i = menu.el!.querySelector("img") as HTMLElement; menu.el!.style.width = Math.round(menu.el!.getBoundingClientRect().width * 1.2) + "px"; void i; setMenu(null); save(); }}>Bigger</button>
            <button type="button" role="menuitem" onClick={() => { menu.el!.style.width = Math.max(30, Math.round(menu.el!.getBoundingClientRect().width / 1.2)) + "px"; setMenu(null); save(); }}>Smaller</button></>}
          <button type="button" role="menuitem" onClick={() => { menu.el!.remove(); setMenu(null); save(); }}>Remove</button></>}
        <button type="button" role="menuitem" onClick={() => setMenu(null)}>Close</button>
      </div>}

      {sheet && <div className="sheet" role="dialog" aria-modal="true" aria-label="Insert" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
        <div className="sheet-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>Insert</h2><button type="button" className="bt ghost sm" onClick={() => setSheet(false)}>Close</button></div>
          <p className="muted" style={{ margin: ".3rem 0" }}>Designs come from Studio. Or use a picture from your phone. It goes where your cursor is.</p>
          <h3 style={{ marginBottom: ".2rem" }}>Start with a layout</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
            {Object.entries(STARTERS).map(([k, v]) => <button key={k} type="button" className="bt ghost" onClick={() => { insertHtml(v.html()); setSheet(false); }}>{v.label}</button>)}
            <button type="button" className="bt ghost" onClick={() => { insertHtml(`<div>${esc(today())}</div>`); setSheet(false); }}>Today&apos;s date</button>
          </div>
          <h3 style={{ margin: ".8rem 0 .2rem" }}>Letterhead</h3>
          <div style={{ display: "grid", gap: ".4rem" }}>
            {designs === null ? <p className="muted">Looking for your Studio designs…</p> : designs.length === 0 ? <p className="muted">No Studio designs found. <a href="/studio/designs">Make a letterhead in Studio</a>, or use a picture.</p> :
              designs.map((d) => <button key={d.id} type="button" className="qs-item" onClick={() => useDesign(d.id)} style={{ textAlign: "left" }}><span className="ico">{d.thumb ? <img src={d.thumb} alt="" style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 6 }} /> : null}</span><span style={{ flex: 1 }}><b>{d.name}</b><br /><span>Use from Studio as the page top</span></span></button>)}
            <button type="button" className="bt ghost" onClick={() => pick("head")}>Letterhead picture from my phone</button>
          </div>
          <h3 style={{ margin: ".8rem 0 .2rem" }}>Logo, signature and stamp</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
            {mine?.brand?.logo && <button type="button" className="bt ghost" onClick={() => { insertHtml(imgHtml(mine.brand.logo, 140, "logo")); setSheet(false); }}>My logo</button>}
            {mine?.sig && <button type="button" className="bt ghost" onClick={() => { insertHtml(imgHtml(mine.sig!, 150, "signature")); setSheet(false); }}>My signature</button>}
            {mine?.stamp && <button type="button" className="bt ghost" onClick={() => { insertHtml(imgHtml(mine.stamp!, 120, "stamp")); setSheet(false); }}>My stamp</button>}
            <button type="button" className="bt ghost" onClick={() => pick("logo")}>Logo from phone</button><button type="button" className="bt ghost" onClick={() => pick("sig")}>Signature from phone</button><button type="button" className="bt ghost" onClick={() => pick("stamp")}>Stamp from phone</button>
          </div>
          <h3 style={{ margin: ".8rem 0 .2rem" }}>Details</h3>
          {mine?.brand?.name && <button type="button" className="bt ghost" onClick={() => { insertHtml(detailsHtml(mine.brand)); setSheet(false); }}>My details ({mine.brand.name})</button>}
          <div style={{ display: "grid", gap: ".3rem", marginTop: ".4rem" }}>
            <p className="muted" style={{ margin: 0 }}>Or type the details of someone else:</p>
            {(["name", "address", "phone", "email"] as const).map((k) => <input key={k} aria-label={`Their ${k}`} placeholder={k[0].toUpperCase() + k.slice(1)} value={other[k]} onChange={(e) => setOther({ ...other, [k]: e.target.value })} maxLength={100} style={{ margin: 0 }} />)}
            <button type="button" className="bt ghost" disabled={!other.name.trim()} onClick={() => { insertHtml(detailsHtml(other)); setSheet(false); }}>Put these details in</button>
          </div>
          <h3 style={{ margin: ".8rem 0 .2rem" }}>From my phone</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
            <button type="button" className="bt ghost" onClick={() => pick("pic")}>A picture</button>
            <button type="button" className="bt ghost" onClick={() => pick("ocr")}>Type from a photo of a page</button>
          </div>
          {canTalk && <label style={{ marginTop: ".6rem" }}>Voice language<select value={lang} onChange={(e) => setLang(e.target.value)}>{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
        </div>
      </div>}

      {who === "ask" && <div className="sheet" role="dialog" aria-modal="true" aria-label="Who is this for">
        <div className="sheet-in">
          <h2 style={{ margin: 0 }}>Who is this document for?</h2>
          <p className="muted" style={{ margin: ".3rem 0 .6rem" }}>Choose whose details you can bring in. Nothing is put on the page until you add it.</p>
          <div style={{ display: "grid", gap: ".5rem" }}>
            <button type="button" className="qs-item" onClick={pickMine} style={{ textAlign: "left" }}><span className="ico">👤</span><span style={{ flex: 1 }}><b>Me, with my saved details</b><br /><span>Bring in my logo, signature, stamp and address when I want</span></span></button>
            <button type="button" className="qs-item" onClick={() => setWho("other")} style={{ textAlign: "left" }}><span className="ico">👥</span><span style={{ flex: 1 }}><b>Someone else</b><br /><span>I will type their details or use their pictures</span></span></button>
            <button type="button" className="qs-item" onClick={() => setWho("none")} style={{ textAlign: "left" }}><span className="ico">📝</span><span style={{ flex: 1 }}><b>Just start typing</b><br /><span>No details for now</span></span></button>
          </div>
        </div>
      </div>}
      {mineMsg && who !== "ask" && <p className="muted" role="status">{mineMsg}</p>}
    </main>
  );
}
