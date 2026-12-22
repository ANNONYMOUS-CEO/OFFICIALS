"use client";
import { autoOn, pushDoc, signedIn } from "../../../lib/cloud";
import { addClip, deleteClip, getDocFile, listClips, newId, saveDocFile, type Clip } from "../../../lib/myfiles";
import TableBuilder from "../../../components/TableBuilder";
import { tablePicture } from "../../../lib/tablepic";
import { detectArea } from "../../../lib/letterhead";
import { readKeepers, keep, unkeep, allKinds, layerKindOf, KEEP_NAME, type KeepKind, type Keeper } from "../../../lib/keepers";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../lib/api";
import { activeSpaceId } from "../../../lib/spaces";
import { LANGS, canDictate, startDictation, type Dictation } from "../../../lib/dictate";
import { designPicture, listMyDesigns, type DesignRow } from "../../../lib/designimg";
import { loadScaled, download, toJpeg } from "../../../lib/scan";
import { readText } from "../../../lib/ocr";
import { signatureFromPhoto } from "../../../lib/signature";
import { KIND_NAME, SPOTS, autoFit, hOf, loadImg, makeLayer, removePaper, shapeImage, spotXY, topReserve, type Layer, type LayerKind, type LogoSpot, type Shape } from "../../../lib/layers";
import { writePdf, type Header } from "../../../lib/writepdf";
import { deleteTable, listTables, saveTable, type SavedTable } from "../../../lib/mytables";
import { answersText, esc, today, type Tpl } from "../../../lib/doctemplates";
import { KINDS, markToHtml, restructure } from "../../../lib/restructure";
import { tidyPage, bestSize } from "../../../lib/tidy";
import DocLibrary from "../../../components/DocLibrary";
import { addShelf, deleteShelf, listShelf } from "../../../lib/shelf";
import { useBackLayer } from "../../../lib/backlayer";
import VoiceBar from "../../../components/VoiceBar";
import { COLOURS, recolor } from "../../../lib/recolor";
import AttachPanel from "../../../components/AttachPanel";
import PeopleSheet from "../../../components/PeopleSheet";
import ShelfSheet from "../../../components/ShelfSheet";
import TemplateFlow from "../../../components/TemplateFlow";
import OutputSheet, { type OutItem } from "../../../components/OutputSheet";

type Mine = { brand: any; sig: string | null; stamp: string | null } | null;
const FONTS: [string, string][] = [["Arial", "Arial (clean)"], ["Times New Roman", "Times New Roman (formal)"], ["Courier New", "Courier (typewriter)"]];
const SIZES = [9, 10, 11, 12, 14, 16, 18, 24, 32];
const DRAFT = "officials_write_draft";
const uid = () => Math.random().toString(36).slice(2, 8);
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read the picture")); r.readAsDataURL(f); });

export default function Write() {
  const body = useRef<HTMLDivElement>(null); const paper = useRef<HTMLDivElement>(null); const saved = useRef<Range | null>(null);
  const [who, setWho] = useState<"ask" | "mine" | "other" | "none">("ask"); const [mine, setMine] = useState<Mine>(null); const [mineMsg, setMineMsg] = useState("");
  const [header, setHeader] = useState<(Header & { name?: string }) | null>(null); const [hdrOn, setHdrOn] = useState(false);
  const [layers, setLayers] = useState<Layer[]>([]); const [selLay, setSelLay] = useState<string | null>(null); const [layMenu, setLayMenu] = useState<null | { x: number; y: number; id: string; t: number }>(null);
  const hdr = header && hdrOn ? header : null;
  // ---- pages: the document is a list of pages; the editor shows one at a time ----
  const BLANK = "<div><br></div>"; const pagesRef = useRef<string[]>([BLANK]); const curRef = useRef(0); const [cur, setCur] = useState(0); const [pages, setPages] = useState<string[]>([BLANK]);
  const [dragI, setDragI] = useState<number | null>(null); const [overI, setOverI] = useState<number | null>(null); const stripRef = useRef<HTMLDivElement>(null);
  const tiny = (h: string) => h.replace(/class="mv"/g, 'class="tmv"').replace(/class="mvh[^"]*"/g, 'class="tmvh"').replace(/class="ph"/g, 'class="tph"').replace(/data-kind="/g, 'data-tk="');
  const docPages = () => { if (body.current) pagesRef.current[curRef.current] = body.current.innerHTML; return pagesRef.current; }; const [title, setTitle] = useState("Document");
  const [sheet, setSheet] = useState(false); const [menu, setMenu] = useState<null | { x: number; y: number; kind: "img" | "text" | "mv" | "mvimg"; el?: HTMLElement }>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [designs, setDesigns] = useState<DesignRow[] | null>(null);
  const [lang, setLang] = useState("en-NG"); const [talk, setTalk] = useState(false); const [live, setLive] = useState(""); const stopTalk = useRef<null | Dictation>(null); const [paused, setPaused] = useState(false); const [tools, setTools] = useState(true); const [focusOn, setFocusOn] = useState(false); const [pagesOpen, setPagesOpen] = useState(true);
  useEffect(() => { try { if (localStorage.getItem("officials_pages_open") === "0") setPagesOpen(false); } catch { /* fine */ } }, []);
  useEffect(() => { document.body.classList.toggle("wfocus", focusOn); return () => document.body.classList.remove("wfocus"); }, [focusOn]);
  useEffect(() => { if (!focusOn) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") closeFocus(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [focusOn]);
  const [other, setOther] = useState({ name: "", address: "", phone: "", email: "" }); const pgPx = 1123; const PW = 794; const [sc, setSc] = useState(1); const scRef = useRef(1); const [zm, setZm] = useState(1); const zmRef = useRef(1); const wrapRef = useRef<HTMLDivElement>(null); const [paperH, setPaperH] = useState(1123); const [shift, setShift] = useState({ x: 0, y: 0 }); const shiftRef = useRef(shift); shiftRef.current = shift; const [bodyH, setBodyH] = useState(0); const [stats, setStats] = useState({ words: 0, saved: "" });
  const [canTalk, setCanTalk] = useState(false); useEffect(() => setCanTalk(canDictate()), []);
  const phoneFile = useRef<HTMLInputElement>(null); type Kind = "logo" | "signature" | "stamp" | "pic" | "head" | "ocr";
  const [ins, setIns] = useState<"home" | "studio" | "phone" | "details" | "tables" | "clips">("home"); const [myTables, setMyTables] = useState<SavedTable[]>([]); const [phoneObj, setPhoneObj] = useState<File | null>(null); const [phoneThumb, setPhoneThumb] = useState(""); const [designPick, setDesignPick] = useState<DesignRow | null>(null);
  const [prev, setPrev] = useState(false); const [rs, setRs] = useState<null | { kind: string; hint: string; busy: boolean; err: string; scope: "all" | "sel"; text: string; out?: { html: string; left: number }; ask?: boolean; fb?: string; tries?: number }>(null); const rsFromPrev = useRef(false); const [tdy, setTdy] = useState<null | { size: string; centre: boolean }>(null); const [bubble, setBubble] = useState<null | { x: number; y: number; inMv: boolean }>(null); const [tplSheet, setTplSheet] = useState<null | { id: string; step: "pick" | "how" | "ask" }>(null);
  const [view, setView] = useState<"choose" | "edit">("choose"); const [flow, setFlow] = useState<null | { tpl: Tpl; ai: boolean }>(null); const [hasDraft, setHasDraft] = useState(false);
  // the phone's Back button and the swipe back/forward step through the screens inside this page
  useBackLayer(view === "edit", () => { save(); setView("choose"); }, () => setView("edit"));

  // ---- setup ----
  useEffect(() => {
    try {
      const d = localStorage.getItem(DRAFT);
      if (d && body.current) {
        let pg: string[] = []; let c = 0; if (d.startsWith('{"pages"')) { const j = JSON.parse(d); pg = Array.isArray(j.pages) ? j.pages.map(String) : []; c = Number(j.cur) || 0; } else pg = [d];
        if (pg.length && pg.some((h) => h.replace(/<[^>]*>/g, "").trim())) { c = Math.min(Math.max(0, c), pg.length - 1); pagesRef.current = pg; curRef.current = c; setPages([...pg]); setCur(c); body.current.innerHTML = pg[c]; setWho("none"); setHasDraft(true); }
      }
    } catch { /* no draft */ }
    if (body.current && !body.current.innerHTML.trim()) body.current.innerHTML = "<div><br></div>";
    try { const pic = sessionStorage.getItem("officials_import_picture"); if (pic && body.current) { sessionStorage.removeItem("officials_import_picture"); body.current.innerHTML += `<div><img src="${pic}" data-kind="pic" style="width:420px;max-width:100%" alt="pic"></div><div><br></div>`; setWho("none"); setView("edit"); } } catch { /* nothing carried */ }
    try { const ip = sessionStorage.getItem("officials_import_pages"); const ih = ip ? (JSON.parse(ip) as string[]) : []; if (ih.length && body.current) { sessionStorage.removeItem("officials_import_pages"); body.current.innerHTML = ih[0]; pagesRef.current = [...ih]; curRef.current = 0; setPages([...ih]); setCur(0); docId.current = null; try { localStorage.removeItem("officials_write_docid"); } catch { /* fine */ } setWho("none" as never); setView("edit"); setKeptMsg("Your scan is here as typed text. Check it and change anything you like."); } } catch { /* nothing to bring */ }
    document.execCommand("defaultParagraphSeparator", false, "div");
    const ro = new ResizeObserver(() => { const w = wrapRef.current?.clientWidth || PW; const k = Math.min(1, w / PW) * zmRef.current; scRef.current = k; setSc(k); if (paper.current) setPaperH(paper.current.offsetHeight); if (body.current) setBodyH(body.current.scrollHeight); }); if (wrapRef.current) ro.observe(wrapRef.current); if (paper.current) ro.observe(paper.current); if (body.current) ro.observe(body.current);
    const sel = () => { const s = window.getSelection(); if (s && s.rangeCount && body.current?.contains(s.anchorNode)) { saved.current = s.getRangeAt(0).cloneRange(); if (!s.isCollapsed) { const r = s.getRangeAt(0).getBoundingClientRect(); const el = (s.anchorNode?.nodeType === 1 ? s.anchorNode : s.anchorNode?.parentElement) as HTMLElement | null; setBubble({ x: r.left + r.width / 2, y: r.bottom, inMv: !!el?.closest(".mv") }); } else setBubble(null); } else setBubble(null); };
    snap();
    document.addEventListener("selectionchange", sel); return () => { ro.disconnect(); document.removeEventListener("selectionchange", sel); };
  }, []);
  // ---- undo / redo: our own history, so moving, deleting and clearing can be undone too ----
  const pagT = useRef<ReturnType<typeof setTimeout> | null>(null); const paginateRef = useRef<() => void>(() => {});
  const hist = useRef<{ html: string; head: any }[]>([]); const hi = useRef(-1); const headerRef = useRef<any>(null); const snapT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hs, setHs] = useState({ u: false, r: false }); const imgIds = useRef(new Map<string, string>()); const imgSrc = useRef(new Map<string, string>());
  headerRef.current = header;
  const pack = (html: string) => html.replace(/src="(data:[^"]+)"/g, (_m, u: string) => { let k = imgIds.current.get(u); if (!k) { k = "@img" + imgIds.current.size; imgIds.current.set(u, k); imgSrc.current.set(k, u); } return `src="${k}"`; });
  const unpack = (html: string) => html.replace(/src="(@img\d+)"/g, (_m, k: string) => `src="${imgSrc.current.get(k) || ""}"`);
  const snap = useCallback(() => {
    const b = body.current; if (!b) return; const html = JSON.stringify({ p: docPages().map(pack), c: curRef.current }); const cur = hist.current[hi.current]; if (cur && cur.html === html && cur.head === headerRef.current) return;
    hist.current = hist.current.slice(0, hi.current + 1); hist.current.push({ html, head: headerRef.current }); if (hist.current.length > 60) hist.current.shift(); hi.current = hist.current.length - 1; setHs({ u: hi.current > 0, r: false });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const snapSoon = () => { if (snapT.current) clearTimeout(snapT.current); snapT.current = setTimeout(snap, 500); };
  function goHist(d: number) {
    if (snapT.current) clearTimeout(snapT.current); snap(); const n = hi.current + d; if (n < 0 || n >= hist.current.length || !body.current) return;
    hi.current = n; const h = hist.current[n]; const o = JSON.parse(h.html); pagesRef.current = (o.p as string[]).map(unpack); curRef.current = Math.min(o.c, pagesRef.current.length - 1); setCur(curRef.current); setPages([...pagesRef.current]); body.current.innerHTML = pagesRef.current[curRef.current]; headerRef.current = h.head; setHeader(h.head); setHs({ u: n > 0, r: n < hist.current.length - 1 }); setMenu(null); setBubble(null);
    try { localStorage.setItem(DRAFT, JSON.stringify({ pages: pagesRef.current, cur: curRef.current })); } catch { /* too big */ }
  }
  useEffect(() => { try { const j = localStorage.getItem("officials_write_layers"); if (j) { const a = JSON.parse(j); if (Array.isArray(a)) setLayers(a.map((x: Layer) => ({ ...x, pg: x.pg ?? 0, all: !!x.all, y: Math.max(0, Math.min(x.y, 297 - hOf(x) - 4)) }))); } } catch { /* none */ } }, []);
  useEffect(() => { try { localStorage.setItem("officials_write_layers", JSON.stringify(layers)); } catch { /* too big */ } }, [layers]);
  useEffect(() => { const off = (e: PointerEvent) => { if (!(e.target as HTMLElement)?.closest?.("[data-layer],.lay-menu,.lay-panel")) setSelLay(null); }; document.addEventListener("pointerdown", off); return () => document.removeEventListener("pointerdown", off); }, []);
  useEffect(() => { snapSoon(); }, [header]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback(() => { if (snapT.current) clearTimeout(snapT.current); snapT.current = setTimeout(snap, 500); if (pagT.current) clearTimeout(pagT.current); pagT.current = setTimeout(() => paginateRef.current(), 450); try { if (body.current) { localStorage.setItem(DRAFT, JSON.stringify({ pages: docPages(), cur: curRef.current })); setPages((o) => (o.length === pagesRef.current.length && o.every((h, i) => h === pagesRef.current[i]) ? o : [...pagesRef.current])); const t = (body.current.innerText || "").trim(); setStats({ words: t ? t.split(/\s+/).length : 0, saved: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) }); } } catch { setStats((x) => ({ ...x, saved: "" })); } }, [snap]);
  const saveNow = () => { snap(); save(); };
  useEffect(() => { const t = setInterval(save, 2500); return () => clearInterval(t); }, [save]);

  async function pickMine() {
    setWho("mine"); setMineMsg("Loading your details…");
    try {
      const space = activeSpaceId(); const brand = await api(`/brand/${encodeURIComponent(space)}`); let sig: string | null = null, stamp: string | null = null;
      try { sig = (await api("/me/signature")).signature || null; } catch { /* none */ }
      const m = /^company:(.+)$/.exec(space); if (m) { try { stamp = (await api(`/companies/${m[1]}`)).stamp || null; } catch { /* none */ } }
      setMine({ brand: brand || {}, sig, stamp }); setMineMsg("");
    } catch { setMine(null); setMineMsg("Sign in to use your saved details. You can still type new ones or add pictures from your device."); }
  }

  // ---- editing helpers ----
  const focusBody = () => { const b = body.current; if (!b) return; b.focus(); const s = window.getSelection(); if (s && saved.current) { s.removeAllRanges(); s.addRange(saved.current); } };
  const cmd = (c: string, v?: string) => { focusBody(); document.execCommand(c, false, v); saveNow(); };
  function setSize(pt: number) {
    focusBody(); document.execCommand("fontSize", false, "7");
    body.current?.querySelectorAll<HTMLElement>('font[size="7"]').forEach((f) => { const s = document.createElement("span"); s.style.fontSize = `${pt}pt`; s.innerHTML = f.innerHTML; f.replaceWith(s); }); saveNow();
  }
  function blockOfCaret(): HTMLElement | null { const s = window.getSelection(); let n: Node | null = s?.anchorNode || null; while (n && n !== body.current) { if (n.nodeType === 1 && ["DIV", "P", "LI", "H1", "H2", "H3"].includes((n as HTMLElement).tagName)) return n as HTMLElement; n = n.parentNode; } return null; }
  function spacing(v: number) { focusBody(); const b = blockOfCaret(); if (b) b.style.lineHeight = String(v); saveNow(); }
  function insertHtml(html: string) { focusBody(); document.execCommand("insertHTML", false, html); saveNow(); }
  const imgHtml = (src: string, widthPx: number, kind: string) => `<img src="${src}" data-kind="${kind}" style="width:${widthPx}px;max-width:100%" alt="${kind}">&nbsp;`;
  const detailsHtml = (d: { name?: string; address?: string; phone?: string; email?: string; website?: string; reg_no?: string }) =>
    `<div><b>${esc(d.name || "")}</b></div>` + [d.address, d.phone && `Tel: ${d.phone}`, d.email, d.website, d.reg_no && `RC ${d.reg_no}`].filter(Boolean).map((l) => `<div>${esc(String(l))}</div>`).join("") + "<div><br></div>";

  async function makeHeader(src: string, w: number, h: number, name: string) { const a = await detectArea(src); return { src, w, h, every: false, top: Math.max(20, a.top), bottom: a.bottom, left: a.left, right: a.right, name } as Header & { name?: string }; }
  const SIZE: Record<string, number> = { logo: 140, signature: 150, stamp: 120, pic: 420 };
  async function fromPhone(f: File | null, kind: Kind) {
    if (!f) return; setErr(""); setBusy("Preparing…");
    try {
      if (kind === "signature") { await addLayer("signature", await signatureFromPhoto(f), "From my device"); }
      else if (kind === "stamp") { await addLayer("stamp", await removePaper(f), "From my device"); }
      else if (kind === "logo") { await addLayer("logo", await fileUrl(f), "From my device"); }
      else if (kind === "head") { const c = await loadScaled(f, 1600); setHeader(await makeHeader(toJpeg(c, 1600, 0.85), c.width, c.height, "Your picture")); setHdrOn(false); setLive("Letterhead attached and kept aside. Tick “Use the letterhead” under Attached to this document when you want it behind your text."); }
      else if (kind === "ocr") { const c = await loadScaled(f); setBusy("Reading the text (first time loads the reader)…"); const r = await readText(c); insertHtml(r.text ? r.text.split(/\n/).map((l) => `<div>${esc(l) || "<br>"}</div>`).join("") : "<div>(No text found)</div>"); }
      else insertHtml(imgHtml(await fileUrl(f), SIZE[kind], kind));
      closeInsert();
    } catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); }
  }
  function closeInsert() { setSheet(false); setIns("home"); setPhoneObj(null); setPhoneThumb(""); setDesignPick(null); if (phoneFile.current) phoneFile.current.value = ""; }
  function phoneChosen(f: File | undefined) { if (!f) return; setPhoneObj(f); setPhoneThumb(URL.createObjectURL(f)); setIns("phone"); }
  async function openDesigns() { setDesigns(null); try { setDesigns(await listMyDesigns()); } catch { setDesigns([]); } }
  async function useDesign(d: DesignRow, kind: Kind) {
    setBusy("Bringing it in…");
    try { const r = await designPicture(d.id); if (kind === "head") { setHeader(await makeHeader(r.src, r.w, r.h, r.name)); setHdrOn(false); setLive("Letterhead attached and kept aside. Tick “Use the letterhead” under Attached to this document when you want it behind your text."); } else if (kind === "logo" || kind === "signature" || kind === "stamp") await addLayer(kind, r.src, r.name); else insertHtml(imgHtml(r.src, SIZE[kind] || 420, kind)); closeInsert(); }
    catch (e) { setErr((e as Error).message || "Could not open that design"); } finally { setBusy(""); }
  }

  // ---- pages: add, go to, delete, drag to reorder, swipe ----
  function remapLayers(f: (pg: number) => number | null) { setLayers((s) => s.flatMap((l) => { if (l.all) return [l]; const n = f(l.pg ?? 0); return n === null ? [] : [{ ...l, pg: n }]; })); }
  function gotoPage(i: number) {
    docPages(); if (i === curRef.current || i < 0 || i >= pagesRef.current.length || !body.current) return; snap();
    curRef.current = i; setCur(i); body.current.innerHTML = pagesRef.current[i] || BLANK; setBubble(null); setMenu(null); setSelLay(null); setPages([...pagesRef.current]); snap(); save();
    try { stripRef.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch { /* fine */ }
    window.scrollTo?.({ top: 0 }); setLive(`Page ${i + 1} of ${pagesRef.current.length}`);
  }
  function addPage() {
    docPages(); snap(); const at = curRef.current + 1; pagesRef.current.splice(at, 0, BLANK); remapLayers((p) => (p >= at ? p + 1 : p));
    curRef.current = at; setCur(at); setPages([...pagesRef.current]); if (body.current) body.current.innerHTML = BLANK; setBubble(null); setMenu(null); snap(); save(); setLive(`Page ${at + 1} added.`);
  }
  function deletePage() {
    if (pagesRef.current.length < 2) return; if (!confirm(`Delete page ${curRef.current + 1}? You can press Undo to bring it back.`)) return;
    docPages(); snap(); const at = curRef.current; pagesRef.current.splice(at, 1); remapLayers((p) => (p === at ? null : p > at ? p - 1 : p));
    curRef.current = Math.min(at, pagesRef.current.length - 1); setCur(curRef.current); setPages([...pagesRef.current]); if (body.current) body.current.innerHTML = pagesRef.current[curRef.current] || BLANK; snap(); save();
  }
  function movePage(from: number, to: number) {
    if (from === to) return; docPages(); snap(); const arr = pagesRef.current; const [h] = arr.splice(from, 1); arr.splice(to, 0, h);
    const f = (p: number) => (p === from ? to : from < to ? (p > from && p <= to ? p - 1 : p) : (p >= to && p < from ? p + 1 : p)); remapLayers(f);
    const c = f(curRef.current); curRef.current = c; setCur(c); setPages([...arr]); snap(); save(); setLive(`Page moved to place ${to + 1}.`);
  }
  const tDrag = useRef<null | { i: number; x: number; sl: number; on: boolean; moved: boolean; t: ReturnType<typeof setTimeout> | null }>(null);
  function overIndex(x: number): number { const kids = Array.from(stripRef.current?.querySelectorAll<HTMLElement>("[data-i]") || []); for (let k = 0; k < kids.length; k++) { const r = kids[k].getBoundingClientRect(); if (x < r.left + r.width / 2) return k; } return Math.max(0, kids.length - 1); }
  function thumbDown(e: React.PointerEvent, i: number) {
    if (e.button > 0) return; try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* fine */ }
    const d = { i, x: e.clientX, sl: stripRef.current?.scrollLeft || 0, on: false, moved: false, t: null as ReturnType<typeof setTimeout> | null }; tDrag.current = d;
    d.t = setTimeout(() => { if (tDrag.current === d && !d.moved) { d.on = true; setDragI(i); setOverI(i); } }, 320);
  }
  function thumbMove(e: React.PointerEvent) {
    const d = tDrag.current; if (!d) return; const dx = e.clientX - d.x;
    if (d.on) { setOverI(overIndex(e.clientX)); return; }
    if (Math.abs(dx) > 8) { d.moved = true; if (d.t) clearTimeout(d.t); if (stripRef.current) stripRef.current.scrollLeft = d.sl - dx; }
  }
  function thumbUp(e: React.PointerEvent) {
    const d = tDrag.current; tDrag.current = null; if (!d) return; if (d.t) clearTimeout(d.t);
    if (d.on) { const to = overIndex(e.clientX); setDragI(null); setOverI(null); movePage(d.i, to); } else if (!d.moved) gotoPage(d.i);
  }
  const swipe = useRef<null | { x: number; y: number }>(null);
  function swDown(e: React.PointerEvent) { if (e.pointerType !== "touch") return; const t = e.target as HTMLElement; if (t.closest(".lay,.mv,.pgstrip")) { swipe.current = null; return; } swipe.current = { x: e.clientX, y: e.clientY }; }
  function swUp(e: React.PointerEvent) {
    const s0 = swipe.current; swipe.current = null; if (!s0 || e.pointerType !== "touch") return; const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
    const sel = window.getSelection(); if (sel && !sel.isCollapsed) return; if (Math.abs(dx) > 90 && Math.abs(dy) < 45) gotoPage(curRef.current + (dx < 0 ? 1 : -1));
  }


  // ---- my saved items: kept for good, one tick to use anywhere ----
  const [kept, setKept] = useState<Record<string, Keeper>>({}); const [keptMsg, setKeptMsg] = useState("");
  useEffect(() => {
    let live = true; const local = readKeepers(); setKept(local);
    (async () => {
      const got: Record<string, Keeper> = {};
      try { const sp = activeSpaceId(); const b = await api(`/brand/${encodeURIComponent(sp)}`); if (b?.logo && !local.logo) got.logo = { src: b.logo, name: "From my brand kit" };
        try { const sg = (await api("/me/signature")).signature; if (sg && !local.signature) got.signature = { src: sg, name: "My saved signature" }; } catch { /* none */ }
        const m = /^company:(.+)$/.exec(sp); if (m && !local.stamp) { try { const st = (await api(`/companies/${m[1]}`)).stamp; if (st) got.stamp = { src: st, name: "My company stamp" }; } catch { /* none */ } }
      } catch { /* not signed in */ }
      if (live && Object.keys(got).length) setKept((k) => ({ ...got, ...k }));
    })();
    return () => { live = false; };
  }, []);
  const [kinds, setKinds] = useState<string[]>(() => ["letterhead", "logo", "signature", "stamp", "passport"]); useEffect(() => { setKinds(allKinds()); }, [kept]);
  const SAVED = "My saved";
  const layerOf = (k: KeepKind) => layers.find((l) => l.name.startsWith(SAVED) && l.kind === layerKindOf(k) && (layerKindOf(k) !== "item" || l.name === `${SAVED} ${KEEP_NAME[k]}`));
  const isUsed = (k: KeepKind) => (k === "letterhead" ? !!(header && header.name?.startsWith(SAVED) && hdrOn) : !!layerOf(k)?.on);
  async function useKept(k: KeepKind, on: boolean) {
    setErr(""); const it = kept[k]; if (!it) return;
    try {
      if (k === "letterhead") {
        if (on) { if (!header || !header.name?.startsWith(SAVED)) { const img = await loadImg(it.src); setHeader(await makeHeader(it.src, it.w || img.naturalWidth, it.h || img.naturalHeight, `${SAVED} letterhead`)); } setHdrOn(true); } else setHdrOn(false);
        return;
      }
      const ex = layerOf(k); if (ex) { tick(ex.id, on); return; } if (!on) return;
      const l = await addLayer(layerKindOf(k), it.src, `${SAVED} ${KEEP_NAME[k]}`); tick(l.id, true);
    } catch (e) { setErr((e as Error).message || "Could not use that"); }
  }
  function keepForGood(k: KeepKind, src: string, w?: number, h?: number) {
    try { keep(k, { src, w, h, name: "Saved by me" }); setKept(readKeepers()); setKeptMsg(`Saved for good. You will find “Use my ${KEEP_NAME[k]}” in every document from now on.`); } catch (e) { setErr((e as Error).message); }
  }
  const [thingsOpen, setThingsOpen] = useState(false); useEffect(() => { try { if (localStorage.getItem("officials_attach_open") === "1") setThingsOpen(true); } catch { /* fine */ } }, []);
  const tempFile = useRef<HTMLInputElement>(null); const tempKind = useRef<KeepKind>("signature");
  const [shelfFor, setShelfFor] = useState<KeepKind | null>(null);
  async function useShelf(k: KeepKind, p: { src: string; w?: number; h?: number }, once: boolean) {
    setErr(""); try {
      if (!once) { const old = kept[k]; if (old && old.src !== p.src) { try { await addShelf(k, "Earlier main one", old.src, old.w, old.h); } catch { /* the swap still works */ } }
        keep(k, { src: p.src, w: p.w, h: p.h, name: "Saved by me" }); setKept(readKeepers()); setKeptMsg(`That ${KEEP_NAME[k]} is now my main one.`); }
      if (k === "letterhead") { const img = await loadImg(p.src); setHeader(await makeHeader(p.src, p.w || img.naturalWidth, p.h || img.naturalHeight, once ? "Temporary letterhead" : `${SAVED} letterhead`)); setHdrOn(true); if (once) setKeptMsg("Using this letterhead for this document only. It is not saved as my main one."); return; }
      const ex = layerOf(k); if (ex) setLayers((a) => a.filter((l) => l.id !== ex.id));
      const l = await addLayer(layerKindOf(k), p.src, `${once ? "Temporary" : SAVED} ${KEEP_NAME[k]}`); tick(l.id, true); if (once) setKeptMsg(`Using this ${KEEP_NAME[k]} for this document only. It is not saved as my main one.`);
    } catch (e) { setErr((e as Error).message || "Could not use that one"); }
  }
  const [actsOpen, setActsOpen] = useState(true); useEffect(() => { try { if (localStorage.getItem("officials_acts_open") === "0") setActsOpen(false); } catch { /* fine */ } }, []);
  const [delOpen, setDelOpen] = useState(false); useBackLayer(delOpen, () => setDelOpen(false));
  const delLayer = (id: string) => { snap(); setLayers((a) => a.filter((l) => l.id !== id)); if (selLay === id) setSelLay(null); setLive("Deleted."); };
  async function deleteSomething() {
    const sl = window.getSelection();
    if (sl && !sl.isCollapsed && body.current?.contains(sl.anchorNode)) { snap(); document.execCommand("delete"); save(); return; }
    if (selLay && layers.some((l) => l.id === selLay)) { delLayer(selLay); return; }
    if (layers.length || (hdrOn && header)) { setDelOpen(true); return; }
    setLive("Nothing to delete. Highlight some text first, or tap Select all.");
  }
  // colour: paint a picture one colour, go back to its own colours, or make a table plain
  const [colOpen, setColOpen] = useState<Record<string, boolean>>({});
  async function paint(l: Layer, hex: string | null) { try { const src = hex ? await recolor(l.orig, hex) : l.orig; patch(l.id, { src }); } catch (e) { setErr((e as Error).message); } }
  async function plainTable(l: Layer) { if (!l.tdoc) return; try { const d = { ...(l.tdoc as import("../../../lib/tablepdf").TableDoc), style: "plain" as const }; const png = tablePicture(d); patch(l.id, { orig: png, src: png, tdoc: d }); } catch (e) { setErr((e as Error).message); } }
  async function saveHand(l: Layer) { try { const nm = (prompt("Name this handwriting (for example: Ada's signature)", "My handwriting") || "").trim(); if (!nm) return; await addShelf("pen", nm, l.orig, l.nw, l.nh); setKeptMsg(`Saved “${nm}”. Find it in Attach, then Saved from my documents.`); await loadSaved(); } catch (e) { setErr((e as Error).message); } }
  const [savedTbl, setSavedTbl] = useState<SavedTable[]>([]); const [savedPens, setSavedPens] = useState<{ id: string; label: string; src: string; w?: number; h?: number }[]>([]);
  async function loadSaved() { try { setSavedTbl(listTables()); setSavedPens((await listShelf("pen")).map((x) => ({ id: x.id, label: x.label, src: x.src, w: x.w, h: x.h }))); } catch { /* fine */ } }
  async function useSavedTable(t: SavedTable) { try { const png = tablePicture(t.doc); const l = await addLayer("table", png, t.name || "Table"); patch(l.id, { tdoc: t.doc }); tick(l.id, true); refreshPrev(); } catch (e) { setErr((e as Error).message); } }
  async function useSavedPen(x: { src: string; label: string }) { try { const l = await addLayer("pen", x.src, x.label); tick(l.id, true); refreshPrev(); } catch (e) { setErr((e as Error).message); } }
  const ColourBar = ({ l }: { l: Layer }) => <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap", alignItems: "center", width: "100%" }}>
    <button type="button" className="bt ghost sm" aria-expanded={!!colOpen[l.id]} aria-label={`${colOpen[l.id] ? "Hide" : "Show"} the colours for ${l.name}`} onClick={() => setColOpen((c) => ({ ...c, [l.id]: !c[l.id] }))} style={{ margin: 0 }}>{colOpen[l.id] ? "▲ Hide colours" : "🎨 Colours"}</button>
    {colOpen[l.id] && (l.kind === "table" ? <button type="button" className="bt ghost sm" onClick={() => void plainTable(l)} style={{ margin: 0 }}>Make it a plain table (no colour)</button> : <>
      {COLOURS.map(([h, n]) => <button key={h} type="button" aria-label={`Colour it ${n}`} title={n} onClick={() => void paint(l, h)} style={{ width: 30, height: 30, borderRadius: "50%", border: "2px solid #fff", outline: "1px solid #7a8a84", background: h, margin: 0 }} />)}
      <button type="button" className="bt ghost sm" onClick={() => void paint(l, null)} style={{ margin: 0 }}>Its own colours</button></>)}
    {l.kind === "pen" && <button type="button" className="bt ghost sm" onClick={() => void saveHand(l)} style={{ margin: 0 }}>💾 Save this handwriting</button>}
  </div>;
  const [ppl, setPpl] = useState(false); const [rowShut, setRowShut] = useState<Record<string, boolean>>({});
  useEffect(() => { if (thingsOpen || ppl) void loadSaved(); }, [thingsOpen, ppl]); // eslint-disable-line react-hooks/exhaustive-deps
  function peopleNow(): { kind: string; src: string; w?: number; h?: number }[] {
    const out: { kind: string; src: string; w?: number; h?: number }[] = [];
    if (hdrOn && header) out.push({ kind: "letterhead", src: header.src, w: header.w, h: header.h });
    for (const l of layers) if (l.on && (l.kind === "logo" || l.kind === "signature" || l.kind === "stamp") && !out.some((o) => o.kind === l.kind)) out.push({ kind: l.kind, src: l.orig || l.src, w: l.nw, h: l.nh });
    if (!out.length) for (const k of Object.keys(kept)) out.push({ kind: k, src: kept[k].src, w: kept[k].w, h: kept[k].h });
    return out;
  }
  async function applyPeople(items: { kind: string; src: string; w?: number; h?: number }[]) {
    for (const it of items) await useShelf(it.kind, it, true);
    if (prev) { setPrev(false); setTimeout(() => void openPreview(), 60); }
  }
  function askTemp(k: KeepKind) { tempKind.current = k; tempFile.current?.click(); }
  async function useTemp(f: File | undefined) {
    if (!f) return; const k = tempKind.current; setErr(""); setBusy("Cleaning the picture…");
    try {
      if (k === "letterhead") { const c = await loadScaled(f, 1600); setHeader(await makeHeader(toJpeg(c, 1600, 0.85), c.width, c.height, "Temporary letterhead")); setHdrOn(true); }
      else { const src = k === "signature" ? await signatureFromPhoto(f) : k === "stamp" ? await removePaper(f) : await removePaper(f); const l = await addLayer(layerKindOf(k), src, `Temporary ${KEEP_NAME[k]}`); tick(l.id, true); }
      setKeptMsg(`Using this ${KEEP_NAME[k]} for this document only. It is not saved.`);
    } catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); if (tempFile.current) tempFile.current.value = ""; }
  }
  function forget(k: KeepKind) { unkeep(k); setKept(readKeepers()); setKeptMsg(`Removed from My saved items.`); }
  // ---- attachments kept aside as layers: they appear on the paper only when ticked ----
  async function addLayer(kind: LayerKind, orig: string, name: string) {
    const l = await makeLayer(kind, orig, name); setLayers((s) => [...s, l]);
    setLive(`${KIND_NAME[kind]} attached and kept aside. Tick “Use it” under Attached to this document when you want it on the page.`); return l;
  }
  const patch = (id: string, p: Partial<Layer>) => setLayers((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)));
  function tick(id: string, on: boolean) {
    setLayers((prev) => {
      let next = prev.map((x) => (x.id === id ? { ...x, on, ...(on && !x.all ? { pg: curRef.current } : {}) } : x)); const l = next.find((x) => x.id === id)!;
      if (on && !l.placed) {
        if (l.kind === "logo") { const q = spotXY(l, "top-left"); next = next.map((x) => (x.id === id ? { ...x, ...q, placed: true } : x)); }
        else if (body.current) { const fit = autoFit(next, body.current, mmPx * scRef.current, curRef.current); next = next.map((x) => (fit[x.id] && (x.id === id || !x.placed) ? { ...x, ...fit[x.id], placed: true } : x)); }
      }
      return next;
    });
  }
  function fitAuto() { if (!body.current) return; setLayers((prev) => { const fit = autoFit(prev, body.current!, mmPx * scRef.current, curRef.current); return prev.map((x) => (fit[x.id] ? { ...x, ...fit[x.id], placed: true } : x)); }); }
  function setSpot(id: string, v: string) { if (v === "free") return; setLayers((prev) => prev.map((x) => (x.id === id ? { ...x, ...spotXY(x, v as LogoSpot), placed: true } : x))); }
  async function setShape(id: string, shape: Shape) { const l = layers.find((x) => x.id === id); if (!l) return; try { const r = await shapeImage(l.orig, shape); patch(id, { shape, src: r.src, nw: r.nw, nh: r.nh }); } catch (e) { setErr((e as Error).message); } }
  const drag = useRef<null | { id: string; mode: "move" | "size"; sx: number; sy: number; ox: number; oy: number; ow: number; moved: boolean }>(null); const layPress = useRef<ReturnType<typeof setTimeout> | null>(null);
  function layDown(e: React.PointerEvent, l: Layer, mode: "move" | "size") {
    if (e.button === 2) return; e.stopPropagation(); setSelLay(l.id); try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* fine */ }
    drag.current = { id: l.id, mode, sx: e.clientX, sy: e.clientY, ox: l.x, oy: l.y, ow: l.w, moved: false }; const cx = e.clientX, cy = e.clientY;
    if (layPress.current) clearTimeout(layPress.current); if (mode === "move") layPress.current = setTimeout(() => { if (drag.current && !drag.current.moved) { drag.current = null; setLayMenu({ x: cx, y: cy, id: l.id, t: Date.now() }); } }, 600);
  }
  function layMove(e: React.PointerEvent) {
    const d = drag.current; if (!d) return; const dx = e.clientX - d.sx, dy = e.clientY - d.sy; if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return; d.moved = true; if (layPress.current) clearTimeout(layPress.current);
    if (d.mode === "move") patch(d.id, { x: Math.min(205, Math.max(-5, d.ox + dx / (mmPx * scRef.current))), y: Math.max(0, Math.min(297 - 8, d.oy + dy / (mmPx * scRef.current))), placed: true });
    else patch(d.id, { w: Math.min(190, Math.max(8, d.ow + dx / (mmPx * scRef.current))), placed: true });
  }
  function layUp() { drag.current = null; if (layPress.current) clearTimeout(layPress.current); }
  const reserve = topReserve(layers, cur);

  // ---- preview and downloads: what you see is exactly what is downloaded ----
  function outItems(): OutItem[] {
    const kinds = new Set<string>(); docPages().forEach((h) => { for (const m of h.matchAll(/data-kind="(\w+)"/g)) kinds.add(m[1]); }); layers.forEach((l) => kinds.add(l.kind));
    const L2: [string, string][] = [["logo", "Logo"], ["signature", "Signature"], ["stamp", "Stamp"], ["table", "Table"], ["item", "My pictures"], ["pic", "Pictures"]];
    const offK = (k: string) => !layers.some((l) => l.kind === k && l.on) && layers.some((l) => l.kind === k);
    return [...(header ? [{ key: "letterhead", label: "Letterhead", off: !hdrOn }] : []), ...L2.filter(([k]) => kinds.has(k)).map(([k, l]) => ({ key: k, label: l, off: offK(k) })), { key: "numbers", label: "Page numbers" }];
  }
  // every page is laid out in a hidden copy so the PDF and Word file are made from all the pages, in order
  async function withOff<T>(off: Set<string>, fn: (h: Header, numbers: boolean, roots: HTMLElement[], tops: number[], lay: Layer[]) => Promise<T>): Promise<T> {
    const list = docPages(); const wrap = document.createElement("div"); wrap.className = "paper"; const w = PW;
    wrap.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;padding:0;box-shadow:none;background:#fff;visibility:hidden;pointer-events:none;--pg:${pgPx}px`;
    const H = !off.has("letterhead") && header ? header : null; let lay2: Layer[] = layers.filter((l) => !off.has(l.kind)).map((l) => { const e = { ...l, on: true, x: Math.max(0, Math.min(l.x, 210 - Math.min(l.w, 210))), y: Math.max(0, Math.min(l.y, 297 - hOf(l) - 4)) }; if (!e.placed) { e.pg = e.kind === "logo" ? 0 : Math.max(0, list.length - 1); if (e.kind === "logo") Object.assign(e, spotXY(e, "top-left")); } return e; }); const tops = list.map((_, i) => topReserve(lay2, i));
    const roots = list.map((h, i) => { const d = document.createElement("div"); d.className = "body"; d.style.cssText = `position:relative;padding:${(Math.max(20, H ? H.top : 0, tops[i]) + shiftRef.current.y) * mmPx}px ${(H?.right ?? 20) * mmPx}px ${(H ? (H.bottom ?? (H.every ? 28 : 20)) : 20) * mmPx}px ${(shiftRef.current.x + (H?.left ?? 20)) * mmPx}px`; d.innerHTML = h; d.querySelectorAll<HTMLElement>("[data-kind]").forEach((el) => { if (off.has(el.dataset.kind || "pic")) { const t = (el.closest(".mv") as HTMLElement) || el; t.dataset.off = "1"; t.style.display = "none"; } }); wrap.appendChild(d); return d; });
    document.body.appendChild(wrap);
    try {
      const todo = lay2.filter((l) => !l.placed); if (todo.length) { const fits: Record<string, { x: number; y: number }> = {}; for (const pg of new Set(todo.map((l) => l.pg))) { const r = roots[Math.min(pg, roots.length - 1)]; if (r) Object.assign(fits, autoFit(lay2, r, mmPx, pg)); } lay2 = lay2.map((l) => (fits[l.id] && !l.placed ? { ...l, ...fits[l.id], placed: true } : l)); }
      return await fn(H, !off.has("numbers"), roots, tops, lay2);
    } finally { wrap.remove(); }
  }
  const makePdf = useCallback((off: Set<string>) => withOff(off, (h, n, roots, tops, lay) => { effRef.current = lay; return writePdf(roots, { header: h, numbers: n, title, layers: lay, tops, shift: shiftRef.current }); }), [header, title, layers, pgPx, shift]); // eslint-disable-line react-hooks/exhaustive-deps
  const makeWord = useCallback((off: Set<string>) => withOff(off, async (h, n, roots, tops, lay) => (await import("../../../lib/writedocx")).writeDocx(roots, { header: h, numbers: n, title, layers: lay, tops, shift: shiftRef.current })), [header, title, layers, pgPx, shift]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Restructure: the person's rough words, set out properly by the helper (never adds facts) ----
  function textOfPage(el?: HTMLElement | null): string {
    const b = el || body.current; if (!b) return ""; const out: string[] = [];
    b.childNodes.forEach((n) => { if (n.nodeType === 3) { const t = (n.textContent || "").trim(); if (t) out.push(t); return; } const e = n as HTMLElement; if (e.nodeType !== 1 || e.classList.contains("mv") || e.classList.contains("ph") || e.dataset.off) return; out.push(e.innerText.replace(/\u00a0/g, " ").replace(/\n$/, "")); });
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  // ---- "check the suggested output": a cleaner version of the whole document, to accept or leave ----
  const [sg, setSg] = useState<null | { busy: boolean; err: string; mine: string; html: string; view: "suggested" | "mine"; pages: number }>(null);
  // (the Insert sheet is not a back layer: closing it by Back scrolled the page away from the picture just added)
  useBackLayer(!!sg, () => setSg(null));
  useBackLayer(ppl, () => setPpl(false));
  useBackLayer(!!rs, () => setRs(null));
  async function checkSuggested() {
    setPrev(false); docPages(); const list = pagesRef.current; const parts: string[] = [];
    for (const h of list) { const d = document.createElement("div"); d.className = "body"; d.style.cssText = `position:fixed;left:-10000px;top:0;width:${PW}px;opacity:0;pointer-events:none`; d.innerHTML = h; document.body.appendChild(d); parts.push(textOfPage(d)); d.remove(); }
    const mine = parts.filter(Boolean).join("\n\n"); setSg({ busy: true, err: "", mine, html: "", view: "suggested", pages: list.length });
    if (mine.replace(/\s/g, "").length < 20) { setSg({ busy: false, err: "Write a little more first, then I can suggest how it should read.", mine, html: "", view: "mine", pages: list.length }); return; }
    try { const res = await restructure(mine, "auto", ""); setSg({ busy: false, err: "", mine, html: markToHtml(res.text), view: "suggested", pages: list.length }); }
    catch (e) { setSg({ busy: false, err: (e as Error).message || "Could not make a suggestion just now. Your own words are unchanged.", mine, html: "", view: "mine", pages: list.length }); }
  }
  function closeSuggested(accept: boolean) {
    const cur = sg; setSg(null);
    if (accept && cur?.html && body.current) {
      docPages(); const first = document.createElement("div"); first.innerHTML = pagesRef.current[0] || ""; const pics = Array.from(first.querySelectorAll<HTMLImageElement>("img")).filter((i) => !i.closest(".mv")); const logos = pics.filter((i) => i.dataset.kind === "logo"); const rest = pics.filter((i) => i.dataset.kind !== "logo");
      const nh = (logos.length ? `<div>${logos.map((i) => i.outerHTML).join(" ")}</div>` : "") + cur.html + (rest.length ? `<div>${rest.map((i) => i.outerHTML).join(" ")}</div>` : "");
      snap(); pagesRef.current = [nh]; curRef.current = 0; setCur(0); setPages([nh]); body.current.innerHTML = nh; saveNow(); setLive("Suggested output is in. Undo (↶) brings back your own words.");
    }
    void openPreview();
  }
  function openRestructure() {
    save(); const r = saved.current; const sel = r && !r.collapsed && body.current?.contains(r.commonAncestorContainer) ? r.toString().trim() : "";
    setRs({ kind: "auto", hint: "", busy: false, err: "", scope: sel.length >= 3 ? "sel" : "all", text: sel.length >= 3 ? sel : textOfPage() });
  }
  async function runRestructure() {
    if (!rs || !body.current) return; const again = !!rs.out; setRs({ ...rs, busy: true, err: "", ask: false });
    const hint = rs.hint + (again ? ` The first attempt did not suit me.${rs.fb ? ` I want it like this: ${rs.fb}.` : ""} Please set it out in a clearly different way.` : "");
    try { const res = await restructure(rs.text, rs.kind, hint); setRs((x) => (x ? { ...x, busy: false, out: { html: markToHtml(res.text), left: res.left_today }, ask: false, fb: "", tries: (x.tries || 0) + (again ? 1 : 0) } : x)); }
    catch (e) { setRs((x) => (x ? { ...x, busy: false, err: (e as Error).message || "Could not restructure just now" } : x)); }
  }
  function leaveRestructure() { setRs(null); if (rsFromPrev.current) { rsFromPrev.current = false; void openPreview(); } }
  function acceptRestructure() {
    if (!rs?.out || !body.current) return; const html = rs.out.html; const left = rs.out.left; snap();
    if (rs.scope === "sel" && saved.current) { focusBody(); const sl = window.getSelection(); if (sl?.rangeCount) sl.getRangeAt(0).deleteContents(); document.execCommand("insertHTML", false, html); }
    else {
      const b = body.current; const pics = Array.from(b.querySelectorAll<HTMLImageElement>("img")).filter((i) => !i.closest(".mv")); const logos = pics.filter((i) => i.dataset.kind === "logo"); const rest = pics.filter((i) => i.dataset.kind !== "logo");
      const movers = Array.from(b.querySelectorAll(".mv"));
      b.innerHTML = (logos.length ? `<div>${logos.map((i) => i.outerHTML).join(" ")}</div>` : "") + html + (rest.length ? `<div>${rest.map((i) => i.outerHTML).join(" ")}</div>` : ""); movers.forEach((m) => b.appendChild(m));
    }
    saveNow(); setLive(`Restructured version accepted. ${left} restructure${left === 1 ? "" : "s"} left today. Undo (↶) brings back your own words.`); leaveRestructure();
  }
  // ---- Arrange: set the whole document out like a normal Word page (layout only, words untouched) ----
  function openTidy(fromPrev = false) { saveNow(); rsFromPrev.current = fromPrev; setTdy({ size: "fit", centre: true }); }
  function leaveTidy() { setTdy(null); if (rsFromPrev.current) { rsFromPrev.current = false; void openPreview(); } }
  function applyTidy() {
    if (!tdy || !body.current) return; const list: string[] = []; docPages().forEach((h, i) => { const t = document.createElement("div"); t.innerHTML = h; const f = t.firstChild as HTMLElement | null; if (i > 0 && f && f.nodeType === 1 && f.hasAttribute("data-cont")) list[list.length - 1] += h.replace(/ data-cont="1"/, ""); else list.push(h); });
    const size = tdy.size === "fit" ? bestSize(list, 640, 920, tdy.centre) : Number(tdy.size); snap();
    const nl = list.map((h) => tidyPage(h, size, tdy.centre)); pagesRef.current = nl; curRef.current = 0; setCur(0); setPages(nl); body.current.innerHTML = nl[0] || ""; saveNow();
    const flow = (i: number) => { if (i > 40 || i >= pagesRef.current.length) return; gotoPage(i); setTimeout(() => { paginateRef.current(); setTimeout(() => flow(i + 1), 150); }, 250); }; setTimeout(() => flow(0), 150);
    setLive(`Arranged: text size ${size}, lines justified, spacing tidied. Undo (↶) brings back how it was.`); leaveTidy();
  }

  // ---- templates ----
  const fill = (t: Tpl, v: Record<string, string>) => t.build({ ...Object.fromEntries(t.fields.map((f) => [f.k, ""])), ...v });
  function flowLayout() { if (!flow) return; insertHtml(fill(flow.tpl, {})); setFlow(null); }
  async function flowWrite(part: string, rough: string, doc: string): Promise<string> {
    const r = await restructure(rough, "other", `This is one part, "${part}", of a ${doc}. Write only this part, in clear, polite words, in the first person where it fits. Use only the facts given. Do not add dates, names or facts that are not given. Do not add a greeting or a sign-off.`);
    return r.text.trim();
  }
  async function flowFinish(v: Record<string, string>, how: "build" | "ai") {
    if (!flow) return; const t = flow.tpl;
    if (how === "build") { insertHtml(fill(t, v)); setFlow(null); void openPreview(); return; }
    setBusy("Writing your document… this can take a few seconds"); setErr("");
    try { const res = await restructure(answersText(t, v), "other", `Document: ${t.label}. Use only these details, in this order. Where a detail says (not given), leave a [bracket] placeholder.`); insertHtml(markToHtml(res.text)); setFlow(null); void openPreview(); }
    catch (e) { setErr((e as Error).message || "The helper could not write it just now"); insertHtml(fill(t, v)); setFlow(null); setLive("The helper was not available, so I put your details in under their headings instead. You can edit them, or try Restructure later."); }
    finally { setBusy(""); }
  }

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
  const onDown = (e: React.PointerEvent) => { setMenu(null); if (e.button > 0) return; const t = e.target as HTMLElement; if (t.closest("[data-act]")) return; if (t.closest(".mvg")) { startResize(e, t.closest(".mv") as HTMLElement); return; } if (t.closest(".mvd") || (t.closest(".mv") && t.tagName === "IMG") || t.classList.contains("mv")) { startDrag(e, t.closest(".mv") as HTMLElement); return; } const x = e.clientX, y = e.clientY; pressT.current = setTimeout(() => openMenuAt(x, y, t), 550); };
  const cancelPress = () => { if (pressT.current) clearTimeout(pressT.current); pressT.current = null; };
  const onCtx = (e: React.MouseEvent) => { if (openMenuAt(e.clientX, e.clientY, e.target as HTMLElement)) e.preventDefault(); };

  function startDrag(e: React.PointerEvent, mv: HTMLElement) {
    e.preventDefault(); const S = scRef.current; const pr = body.current!.getBoundingClientRect(); const sx = e.clientX, sy = e.clientY, ox = mv.offsetLeft, oy = mv.offsetTop; const el = e.target as HTMLElement; try { el.setPointerCapture?.(e.pointerId); } catch { /* fine */ }
    const move = (m: PointerEvent) => { mv.style.left = Math.max(0, Math.min(pr.width / S - 40, ox + (m.clientX - sx) / S)) + "px"; mv.style.top = Math.max(0, oy + (m.clientY - sy) / S) + "px"; };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); saveNow(); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  function startResize(e: React.PointerEvent, mv: HTMLElement) {
    e.preventDefault(); e.stopPropagation(); const S = scRef.current; const sx = e.clientX, ow = mv.getBoundingClientRect().width / S; const el = e.target as HTMLElement; try { el.setPointerCapture?.(e.pointerId); } catch { /* fine */ }
    const maxW = body.current!.getBoundingClientRect().width / S - mv.offsetLeft;
    const move = (m: PointerEvent) => { mv.style.width = Math.max(60, Math.min(maxW, ow + (m.clientX - sx) / S)) + "px"; };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); saveNow(); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  function mvStrip(isImg: boolean) { // just a small handle to move it by; the edge of the box also moves it, the corner dot makes it bigger or smaller
    void isImg; const h = document.createElement("div"); h.className = "mvh"; h.contentEditable = "false";
    h.innerHTML = `<span class="mvd" title="Hold and drag to move">✥</span>`; return h;
  }
  function mvGrip() { const g = document.createElement("span"); g.className = "mvh mvg"; g.contentEditable = "false"; g.title = "Drag to make bigger or smaller"; return g; }
  function scaleMv(mv: HTMLElement, f: number) {
    const w = mv.getBoundingClientRect().width / scRef.current; mv.style.width = Math.max(70, Math.round(w * f)) + "px";
    if (!mv.querySelector("img")) { const inner = mv.querySelector(":scope > div:not(.mvh)") as HTMLElement | null; if (inner) [inner, ...Array.from(inner.querySelectorAll<HTMLElement>("*"))].forEach((e) => { const px = parseFloat(getComputedStyle(e).fontSize) || 16; e.style.fontSize = Math.max(6, Math.round(px * f * 10) / 10) + "px"; }); }
    saveNow();
  }
  function deleteMv(mv: HTMLElement) { body.current?.querySelector(`.ph[data-for="${mv.dataset.id}"]`)?.remove(); mv.remove(); setMenu(null); saveNow(); }
  const onBodyClick = (e: React.MouseEvent) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); const mv = btn?.closest<HTMLElement>(".mv"); if (!btn || !mv) return; e.preventDefault();
    const a = btn.dataset.act; if (a === "del") deleteMv(mv); else if (a === "normal") keepInText(mv); else scaleMv(mv, a === "bigger" ? 1.2 : 1 / 1.2);
  };
  function makeMovable(el?: HTMLElement) {
    const b = body.current!; const br = b.getBoundingClientRect(); const id = uid(); const mv = document.createElement("div"); mv.className = "mv"; mv.dataset.id = id;
    const S = scRef.current; const place = (r: DOMRect) => { mv.style.left = Math.max(0, (r.left - br.left) / S) + "px"; mv.style.top = Math.max(0, (r.top - br.top) / S) + "px"; };
    const ph = document.createElement("span"); ph.className = "ph"; ph.dataset.for = id; ph.contentEditable = "false";
    if (el && el.tagName === "IMG") { const r = el.getBoundingClientRect(); place(r); mv.style.width = r.width / S + "px"; el.replaceWith(ph); const im = el as HTMLImageElement; im.style.width = "100%"; mv.appendChild(mvStrip(true)); mv.appendChild(im); mv.appendChild(mvGrip()); }
    else { const s = window.getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return; const rg = s.getRangeAt(0); const r = rg.getBoundingClientRect(); place(r); mv.style.width = Math.max(160, r.width / S + 24) + "px"; const frag = rg.extractContents(); mv.appendChild(mvStrip(false)); const inner = document.createElement("div"); inner.appendChild(frag); mv.appendChild(inner); mv.appendChild(mvGrip()); rg.insertNode(ph); s.removeAllRanges(); }
    b.appendChild(mv); setMenu(null); saveNow();
  }
  function keepInText(mv: HTMLElement) {
    const ph = body.current!.querySelector(`.ph[data-for="${mv.dataset.id}"]`); const img = mv.querySelector("img"); const frag = document.createDocumentFragment();
    if (img) { (img as HTMLElement).style.width = Math.round(mv.getBoundingClientRect().width / scRef.current) + "px"; frag.appendChild(img); } else { mv.querySelectorAll(".mvh").forEach((x) => x.remove()); mv.firstElementChild?.childNodes.forEach((n) => frag.appendChild(n.cloneNode(true))); }
    if (ph) { ph.replaceWith(frag); } else { body.current!.appendChild(frag); } mv.remove(); setMenu(null); saveNow();
  }
  function imgAct(el: HTMLElement, a: "bigger" | "smaller" | "left" | "center" | "right" | "remove") {
    const w = el.getBoundingClientRect().width / scRef.current;
    if (a === "bigger") el.style.width = Math.round(w * 1.2) + "px"; else if (a === "smaller") el.style.width = Math.max(30, Math.round(w / 1.2)) + "px";
    else if (a === "remove") { const mv = el.closest(".mv"); (mv || el).remove(); } else { let p = el.parentElement as HTMLElement; if (p === body.current) { const d = document.createElement("div"); el.replaceWith(d); d.appendChild(el); p = d; } p.style.textAlign = a; }
    setMenu(null); saveNow();
  }


  // ---- preview: my saved things are offered there, placed for me; and I can rearrange on the page and come back ----
  const returnPrev = useRef(false); const effRef = useRef<Layer[]>([]);
  const previewBoxes = () => effRef.current.filter((l) => l.on).map((l) => ({ id: l.id, label: KIND_NAME[l.kind].toLowerCase(), x: l.x, y: l.y, w: l.w, h: hOf(l), pg: l.pg ?? 0, all: l.all }));
  function moveFromPreview(id: string, x: number, y: number, off: Set<string>) {
    const lay = effRef.current;
    setLayers((prev) => prev.map((l) => { const e = lay.find((z) => z.id === l.id); if (!e) return { ...l, on: false }; return { ...l, ...e, ...(l.id === id ? { x, y, placed: true } : {}) }; })); setHdrOn(!off.has("letterhead") && !!header);
  }
  async function penDone(r: { src: string; x: number; y: number; w: number }, pg: number) {
    const l = await makeLayer("pen", r.src, "My handwriting"); const lay = effRef.current;
    const mine: Layer = { ...l, on: true, placed: true, x: r.x, y: Math.min(r.y, 297 - r.w * (l.nh / l.nw) - 4), w: r.w, pg: Math.min(pg, pagesRef.current.length - 1), z: "front" };
    setLayers((prev) => [...prev.map((x) => { const e = lay.find((z) => z.id === x.id); return e ? { ...x, ...e } : x; }), mine]);
  }
  function resizeFromPreview(id: string, f: number, off: Set<string>) {
    const lay = effRef.current;
    setLayers((prev) => prev.map((l) => { const e = lay.find((z) => z.id === l.id); if (!e) return l; const w = l.id === id ? Math.max(8, Math.min(190, e.w * f)) : e.w; return { ...l, ...e, w, ...(l.id === id ? { placed: true } : {}) }; })); setHdrOn(!off.has("letterhead") && !!header);
  }
  function nudge(key: string, dx: number, dy: number) { if (key === "text") setShift((s0) => ({ x: Math.max(-15, Math.min(60, s0.x + dx)), y: Math.max(-15, Math.min(120, s0.y + dy)) })); else setHeader((h0) => (h0 ? { ...h0, dx: (h0.dx || 0) + dx, dy: (h0.dy || 0) + dy } : h0)); }
  function nudgeReset() { setShift({ x: 0, y: 0 }); setHeader((h0) => (h0 ? { ...h0, dx: 0, dy: 0 } : h0)); }
  const [tblOpen, setTblOpen] = useState(false); const [tblEdit, setTblEdit] = useState<string | null>(null);
  useBackLayer(tblOpen, () => { setTblOpen(false); setTblEdit(null); });
  function refreshPrev() { if (prev) { setPrev(false); setTimeout(() => void openPreview(), 80); } }
  async function putTable(d: import("../../../lib/tablepdf").TableDoc) {
    try { try { saveTable(d); } catch { /* the picture still goes in */ } const png = tablePicture(d); if (tblEdit) { const im = await loadImg(png); patch(tblEdit, { orig: png, src: png, nw: im.naturalWidth, nh: im.naturalHeight, name: d.title || "Table", tdoc: d }); setTblEdit(null); setTblOpen(false); setLive("Table updated."); refreshPrev(); return; } const l = await addLayer("table", png, d.title || "Table"); patch(l.id, { tdoc: d }); tick(l.id, true); setTblOpen(false); setLive("Table added under your text. Tap it any time to change it, or drag it in Preview to move it."); refreshPrev(); } catch (e) { setErr((e as Error).message || "Could not add the table"); }
  }
  const penFirst = useRef(false);
  async function openPreview(withPen = false) {
    penFirst.current = withPen;
    saveNow(); const k = readKeepers();
    try {
      if (k.letterhead && !header) { const img = await loadImg(k.letterhead.src); setHeader(await makeHeader(k.letterhead.src, k.letterhead.w || img.naturalWidth, k.letterhead.h || img.naturalHeight, `${SAVED} letterhead`)); setHdrOn(false); }
      for (const kind of ["logo", "signature", "stamp"] as const) { const it = kept[kind] || k[kind]; if (it && !layers.some((l) => l.kind === kind)) { const l = await makeLayer(kind, it.src, `${SAVED} ${KEEP_NAME[kind]}`); setLayers((s) => (s.some((x) => x.kind === kind) ? s : [...s, l])); } }
    } catch { /* the preview still opens */ }
    setPrev(true);
  }
  async function arrange(off: Set<string>) {
    try {
      const lay = await withOff(off, async (_h, _n, _r, _t, l) => l);
      setLayers((prev) => prev.map((x) => { const e = lay.find((y) => y.id === x.id); return e ? { ...x, ...e } : { ...x, on: false }; }));
      setHdrOn(!off.has("letterhead") && !!header); const first = lay.find((l) => l.kind === "signature") || lay[0]; if (first && first.pg !== curRef.current) gotoPage(Math.min(first.pg, pagesRef.current.length - 1));
    } catch { /* still open the page */ }
    returnPrev.current = true; setPrev(false); setFocusOn(true);
  }
  function closeFocus() { setFocusOn(false); if (returnPrev.current) { returnPrev.current = false; void openPreview(); } }

  // ---- every document is kept in My files as I work ----
  const cloudT = useRef(0); const cloudHash = useRef(""); const lastCloud = useRef(0);
  const DOCID = "officials_write_docid"; const docId = useRef<string | null>(null); const fileErr = useRef(false);
  async function saveFile() {
    const b = body.current; if (!b || fileErr.current) return; const pg = docPages(); const text = pg.map((h) => h.replace(/<br\s*\/?>/g, " ").replace(/<[^>]*>/g, " ")).join(" ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); const hasImg = pg.some((h) => /<img/.test(h));
    if (!text && !hasImg) return; const L = latest.current; if (!docId.current) { docId.current = newId(); try { localStorage.setItem(DOCID, docId.current); } catch { /* fine */ } }
    const first = (pg[0] || "").replace(/<\/(div|p|h\d|li)>/g, "\n").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").split("\n").map((x) => x.trim()).find(Boolean) || "";
    try { const rec = { id: docId.current, name: (L.title && L.title !== "Document" ? L.title : first.slice(0, 40)) || "Untitled", updated: Date.now(), words: text ? text.split(" ").length : 0, snippet: text.slice(0, 140), pages: pg, header: L.header, hdrOn: L.hdrOn, layers: L.layers, title: L.title }; await saveDocFile(rec); if (autoOn() && signedIn() && Date.now() - cloudT.current > 20000 && rec.updated - lastCloud.current > 0 && JSON.stringify(rec.pages) !== cloudHash.current) { cloudT.current = Date.now(); cloudHash.current = JSON.stringify(rec.pages); lastCloud.current = rec.updated; void pushDoc(rec).catch(() => { cloudHash.current = ""; }); } }
    catch { fileErr.current = true; setErr("This device is full, so I could not keep this in My files. Delete some old files in My files."); }
  }
  useEffect(() => { const t = setInterval(() => void saveFile(), 4000); const v = () => { if (document.visibilityState === "hidden") void saveFile(); }; document.addEventListener("visibilitychange", v); return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const open = new URLSearchParams(location.search).get("open");
    if (!open) { try { docId.current = localStorage.getItem(DOCID); } catch { /* none */ } return; }
    (async () => {
      const f = await getDocFile(open); if (!f || !body.current) { setErr("I could not find that file. It may have been deleted."); return; }
      docId.current = f.id; try { localStorage.setItem(DOCID, f.id); } catch { /* fine */ }
      pagesRef.current = f.pages.length ? [...f.pages] : [BLANK]; curRef.current = 0; setCur(0); setPages([...pagesRef.current]); body.current.innerHTML = pagesRef.current[0]; setHeader(f.header as any); setHdrOn(f.hdrOn); setLayers((f.layers as Layer[]) || []); setTitle(f.title || "Document"); setWho("none"); setView("edit"); setLive(`Opened “${f.name}”.`);
      try { localStorage.setItem(DRAFT, JSON.stringify({ pages: pagesRef.current, cur: 0 })); } catch { /* too big */ }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // ---- copied pictures: a whole page taken as a picture, to use in another document or design ----
  const [clips, setClips] = useState<Clip[]>([]);
  async function copyPage(src: string, pg: number) { const im = await loadImg(src); await addClip(`${title || "Document"} page ${pg + 1}`, src, im.naturalWidth, im.naturalHeight, "document"); }
  async function download_() {
    if (!body.current) return; setErr(""); setBusy("Making your PDF…");
    try { const b = await makePdf(new Set()); download(b, `${(title || "document").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document"}.pdf`); }
    catch (e) { setErr((e as Error).message || "Could not make the PDF"); } finally { setBusy(""); }
  }
  function fresh() {
    if (!confirm("Clear everything and start again? You can press Undo to bring it back.")) return;
    snap(); pagesRef.current = [BLANK]; curRef.current = 0; setCur(0); setPages([BLANK]); if (body.current) body.current.innerHTML = BLANK; headerRef.current = null; setHeader(null); setHdrOn(false); setLayers((l) => l.map((x) => ({ ...x, on: false }))); setBubble(null); setMenu(null); snap(); saveNow();
  }
  const tb = (label: string, onClick: () => void, extra?: string) => <button type="button" className="bt ghost sm" aria-label={extra || label} onMouseDown={(e) => e.preventDefault()} onClick={onClick} style={{ margin: 0 }}>{label}</button>;
  const mmPx = pgPx / 297;

  function recalc() { const w = wrapRef.current?.clientWidth || PW; const k = Math.min(1, w / PW) * zmRef.current; scRef.current = k; setSc(k); }
  // ---- a full page continues on the next one by itself ----
  const latest = useRef({ hdr: null as null | Header, reserve: 0, header: null as any, hdrOn: false, layers: [] as Layer[], title: "Document" }); latest.current = { hdr, reserve, header, hdrOn, layers, title };
  function splitTail(el: HTMLElement, capY: number): HTMLElement | null {
    const tn: Text[] = []; const wk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n: Node | null; while ((n = wk.nextNode())) { if ((n as Text).length) tn.push(n as Text); }
    if (!tn.length) return null; const r = document.createRange();
    const fits = (t: Text, o: number) => { r.setStart(t, o - 1); r.setEnd(t, o); const rc = r.getBoundingClientRect(); return rc.height === 0 || rc.bottom <= capY + 0.5; };
    let ti = -1; for (let i = 0; i < tn.length; i++) { if (fits(tn[i], 1)) ti = i; else break; } if (ti < 0) return null;
    const t = tn[ti]; let lo = 1, hi = t.length; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (fits(t, mid)) lo = mid; else hi = mid - 1; }
    let off = lo; if (off < t.length) { let w = off; while (w > 0 && !/\s/.test(t.data[w - 1])) w--; if (w > 0) off = w; }
    if (off >= t.length && ti === tn.length - 1) return null;
    const rg = document.createRange(); rg.setStart(t, off); rg.setEnd(el, el.childNodes.length); const frag = rg.extractContents(); const tail = el.cloneNode(false) as HTMLElement; tail.appendChild(frag);
    return (tail.textContent || "").trim() || tail.querySelector("img") ? tail : null;
  }
  // When there is room again (text made smaller, lines deleted), the next page's first blocks come back up, like in Word. Only pages the app made by overflow are pulled back: a page you added yourself stays yours.
  function pullBack(b: HTMLElement, cap: number) {
    docPages(); const arr = pagesRef.current; const at = curRef.current + 1; let changed = false; const tmp = document.createElement("div");
    while (arr[at] !== undefined) {
      tmp.innerHTML = arr[at]; const f = tmp.firstChild as HTMLElement | null; if (!f || f.nodeType !== 1 || !f.hasAttribute("data-cont")) break;
      const el = f.cloneNode(true) as HTMLElement; el.removeAttribute("data-cont"); const mv = b.querySelector(":scope > .mv"); if (mv) b.insertBefore(el, mv); else b.appendChild(el);
      if (el.offsetTop + el.offsetHeight > cap) { el.remove(); break; }
      changed = true; tmp.removeChild(f); const rest = tmp.innerHTML;
      if (!rest.replace(/<[^>]*>|&nbsp;|\s/g, "") && !/<img/.test(rest)) arr.splice(at, 1); else { const nf = tmp.firstChild as HTMLElement; if (nf.nodeType === 1) nf.setAttribute("data-cont", "1"); arr[at] = tmp.innerHTML; }
    }
    if (changed) { setPages([...arr]); setLive("There was room again, so the writing from the next page came back up."); save(); }
  }
  function paginate() {
    const b = body.current; if (!b || stopTalk.current || b.offsetParent === null) return; const { hdr: h, reserve: rv } = latest.current; const S = scRef.current || 1;
    const padB = (h ? (h.bottom ?? (h.every ? 28 : 20)) : 20) * mmPx, padT = (Math.max(20, h ? h.top : 0, rv) + shiftRef.current.y) * mmPx; const cap = pgPx - padB - (pgPx - padT - padB) * 0.04; const bTop = b.getBoundingClientRect().top;
    const kids = Array.from(b.childNodes).filter((x) => !(x.nodeType === 1 && (x as HTMLElement).classList.contains("mv"))) as ChildNode[];
    const bottom = (x: ChildNode) => { if (x.nodeType === 1) { const e = x as HTMLElement; return e.offsetTop + e.offsetHeight; } const r = document.createRange(); r.selectNode(x); return (r.getBoundingClientRect().bottom - bTop) / S; };
    const k = kids.findIndex((x) => bottom(x) > cap); if (k < 0) { pullBack(b, cap); return; }
    const moved: ChildNode[] = []; const first = kids[k];
    if (first.nodeType === 1 && (first as HTMLElement).offsetTop < cap - 12) { const tail = splitTail(first as HTMLElement, bTop + cap * S); if (tail) moved.push(tail); else if (k > 0) moved.push(first); } else if (k > 0) moved.push(first);
    else return;
    if (!moved.length && k === 0) return; moved.push(...kids.slice(k + 1));
    const sel = window.getSelection(); const caretIn = !!(sel && sel.anchorNode && b.contains(sel.anchorNode) && (moved.some((m) => m.contains(sel.anchorNode)) || (sel.anchorNode === b && true)));
    if (moved[0].nodeType === 1) (moved[0] as HTMLElement).setAttribute("data-cont", "1");
    const html = moved.map((m, mi) => (m.nodeType === 1 ? (m as HTMLElement).outerHTML : (mi === 0 ? `<div data-cont="1">${esc(m.textContent || "")}</div>` : `<div>${esc(m.textContent || "")}</div>`))).join("");
    moved.forEach((m) => { if (m.parentNode === b) m.remove(); }); if (!b.firstChild) b.innerHTML = BLANK;
    if (!html.replace(/<[^>]*>|&nbsp;|\s/g, "") && !/<img/.test(html)) { save(); return; } // only empty lines ran over: no new page for them
    docPages(); const at = curRef.current + 1; const arr = pagesRef.current; const nx = arr[at];
    if (nx === undefined) arr.push(html); else if (!nx.replace(/<[^>]*>|&nbsp;|\s/g, "")) arr[at] = html; else arr[at] = html + nx;
    setPages([...arr]); setLive(`Page ${at} was full, so the rest went on to page ${at + 1}.`);
    if (caretIn) { gotoPage(at); setTimeout(() => { const bb = body.current; if (!bb) return; bb.focus(); const r2 = document.createRange(); r2.selectNodeContents(bb); r2.collapse(false); const s2 = window.getSelection(); s2?.removeAllRanges(); s2?.addRange(r2); }, 40); } else { snap(); save(); }
  }
  paginateRef.current = paginate; useEffect(() => { if (pagT.current) clearTimeout(pagT.current); pagT.current = setTimeout(() => paginateRef.current(), 500); }, [bodyH]);
  function startFresh() {
    void saveFile(); docId.current = null; try { localStorage.removeItem(DOCID); } catch { /* fine */ } setTitle("Document");
    docPages(); if (pagesRef.current.some((h) => h.replace(/<[^>]*>|&nbsp;|\s/g, ""))) { try { localStorage.setItem("officials_write_prev", JSON.stringify({ pages: pagesRef.current, t: Date.now() })); } catch { /* too big */ } }
    snap(); pagesRef.current = [BLANK]; curRef.current = 0; setCur(0); setPages([BLANK]); if (body.current) body.current.innerHTML = BLANK; setBubble(null); setMenu(null); setLayers((l) => l.filter((x) => !x.name.startsWith("Temporary")).map((x) => ({ ...x, on: false }))); setHeader((h0) => (h0 && h0.name?.startsWith("Temporary") ? null : h0)); setHdrOn(false); snap(); saveNow();
  }

  return (
    <main className="wrap" style={{ maxWidth: 900, paddingBottom: "6rem" }}>
      {view === "choose" && <DocLibrary hasDraft={hasDraft} onBack={stats.words > 0 ? () => setView("edit") : undefined} onBlank={() => { startFresh(); setView("edit"); }} onContinue={() => setView("edit")} onPick={(tpl, ai) => { startFresh(); setWho("none"); setView("edit"); setFlow({ tpl, ai }); }} />}
      <div style={{ display: view === "edit" ? undefined : "none" }}>
      {focusOn && <div className="wfx" role="toolbar" aria-label="Focus controls">
        {canTalk && <button type="button" className={talk ? "bt sm" : "bt ghost sm"} onMouseDown={(e) => e.preventDefault()} onClick={speak} style={{ margin: 0 }}>{talk ? "■ Stop" : "🎤"}</button>}
        <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={closeFocus} style={{ margin: 0 }}>{returnPrev.current ? "✓ Done, back to preview" : "✕ Show everything"}</button></div>}
      <style>{`.wfx{position:fixed;right:.6rem;bottom:.8rem;z-index:60;display:flex;gap:.4rem;background:rgba(255,255,255,.95);padding:.35rem;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.25)}
body.wfocus .hdr,body.wfocus .bnav{display:none !important}
body.wfocus main.wrap{padding-top:.3rem !important;max-width:none !important}
body.wfocus main.wrap>div>*:not(.pwrap):not(style):not(.wfx){display:none !important}
body.wfocus .pwrap{margin:0}
`}</style>
      <style>{`.paper{position:relative;background-color:#fff !important;color:#1b2b26 !important;border:1px solid #d6dfdb;box-shadow:0 2px 12px rgba(0,0,0,.08);margin:0;box-sizing:border-box}.lay-panel,.lay-panel *{min-width:0;max-width:100%}.lay-panel input[type=checkbox]{min-width:20px;width:20px !important;height:20px;flex:none}.lay-panel label{text-transform:none !important;letter-spacing:0 !important;font-size:.95rem}.lay-panel div[style*="display: flex"]{flex-wrap:wrap}.lay-panel .bt{white-space:normal}.pgcollapsed{display:none !important}.zrow{display:flex;gap:.35rem;align-items:center;flex-wrap:wrap;margin:.4rem 0}.pwrap{margin:.2rem 0}
.paper .body{text-align:justify;box-sizing:border-box;width:100%;outline:0;color:#1b2b26 !important;min-height:var(--pg);font-family:Arial,Helvetica,sans-serif;font-size:12pt;line-height:1.4;color:#1b2b26;position:relative;word-wrap:break-word}
.paper .body img{max-width:100%;cursor:pointer}.paper .body img:active{outline:2px solid var(--seal)}
.mv{position:absolute;border:1.5px dashed var(--seal);background:rgba(255,255,255,.92);padding:.55rem;min-width:60px;overflow:visible;z-index:3;cursor:move}.mv>div:not(.mvh){cursor:text}
.mv .mvh{display:flex;flex-wrap:wrap;gap:.25rem;align-items:center;font-size:.8rem;color:#0b4a3a;user-select:none;margin-bottom:.25rem;font-family:Arial,sans-serif;line-height:1}.mvh .mvd{cursor:grab;touch-action:none;padding:.5rem .55rem;border:1px dashed #0f6b56;border-radius:8px;background:#e6f3ee}.mvh.mvg{position:absolute;right:-10px;bottom:-10px;width:22px;height:22px;margin:0;padding:0;border-radius:50%;background:var(--seal,#0f6b56);border:2px solid #fff;touch-action:none;cursor:nwse-resize;display:block}.mvh button{min-width:36px;min-height:36px;border:1px solid #0f6b56;background:#fff;color:#0b4a3a;border-radius:8px;font-size:.85rem;padding:0 .45rem}.mvh button[data-act=del]{border-color:#b3261e;color:#b3261e}.wbubble{position:fixed;z-index:95;display:flex;gap:.3rem;background:#fff;border:1px solid #d6dfdb;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.25);padding:.3rem}.wbubble button{min-height:40px;padding:0 .7rem;border:1px solid #0f6b56;background:#fff;color:#0b4a3a;border-radius:8px;font-size:.9rem}.wbubble button.del{border-color:#b3261e;color:#b3261e}
.mv img{touch-action:none;cursor:grab;display:block}.ph{display:inline}
[data-shut="1"] .ctl,[data-shut="1"] .trow ~ .trow{display:none}.wstick{position:sticky;top:0;z-index:20;background:var(--paper,#fff);border-bottom:1px solid #d6dfdb}.pgfold{display:flex;gap:.4rem;align-items:center;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid rgba(128,150,140,.3);padding:.25rem .2rem;font-weight:700;font-size:.95rem;color:inherit;min-height:36px}.things .foldhead{display:flex;gap:.4rem;align-items:center;width:100%;text-align:left;background:none;border:0;padding:.3rem 0;font-weight:700;font-size:1rem;color:inherit;min-height:40px}.trow{display:grid;grid-template-columns:48px minmax(0,1fr);gap:.3rem .6rem;align-items:center;padding:.5rem 0;border-top:1px solid rgba(128,150,140,.3)}.trow .th{width:48px;object-fit:contain;background:#f3f6f4;border-radius:6px}.trow .th.none{display:flex;align-items:center;justify-content:center;height:44px;color:#6d7f77}.trow .tick{display:flex;gap:.5rem;align-items:center;margin:0;min-width:0;line-height:1.25;overflow-wrap:anywhere}.trow .tick input{width:22px;height:22px;flex:0 0 22px}.trow .acts{grid-column:1/-1;display:flex;gap:.35rem;flex-wrap:wrap}.trow .acts .bt{margin:0;min-height:36px;padding:.25rem .7rem}.trow .ctl{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;padding:.4rem;border-radius:8px;background:rgba(128,150,140,.12)}.trow .ctl label{display:flex;gap:.3rem;align-items:center;margin:0}.trow .ctl input[type=range]{width:100%}.trow .ctl p{margin:0;width:100%}.wbar{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center;padding:.35rem 0}.wbar .bt{min-height:40px}.wtray{overflow-y:auto;overflow-x:hidden;transition:max-height .25s ease,opacity .2s ease}.wtool{padding:.1rem 0 .35rem;display:flex;flex-wrap:wrap;gap:.3rem;align-items:center}.wtool .bt{min-width:40px;min-height:40px;padding:.2rem .55rem}.wtool select{min-height:40px;max-width:46vw}.wsep{display:none}
.wmenu{position:fixed;z-index:90;background:#fff;border:1px solid #d6dfdb;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.2);padding:.3rem;display:grid;min-width:190px}
.wmenu button{background:none;border:0;text-align:left;padding:.55rem .7rem;border-radius:8px;font-size:.95rem}.wmenu button:hover{background:var(--seal-soft)}
.pgl{position:absolute;right:0;font-size:.65rem;color:#a07a1f;pointer-events:none;border-top:2px solid rgba(201,154,46,.8);padding:1px 4px 0 6px;background:rgba(255,255,255,.85);border-radius:0 0 0 6px}`}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: ".5rem", flexWrap: "wrap" }}>
        <h1 style={{ margin: 0 }}>Type a document</h1>
        <div style={{ display: "flex", gap: ".4rem" }}><button type="button" className="bt ghost sm" onClick={() => setWho("ask")}>Who is this for?</button><button type="button" className="bt ghost sm" onClick={fresh}>🗑 Clear all</button></div>
      </div>
      <p className="muted" style={{ margin: ".2rem 0" }}>Type like in Word. Hold your finger (or right-click) on a picture or highlighted words to decide if they stay in the text or become a movable box.</p>

      <div className="wstick">
      <div className="wbar">
        <button type="button" className="bt ghost sm" aria-label="Undo" disabled={!hs.u} onMouseDown={(e) => e.preventDefault()} onClick={() => goHist(-1)} style={{ margin: 0 }}>↶ Undo</button>
        <button type="button" className="bt ghost sm" aria-label="Redo" disabled={!hs.r} onMouseDown={(e) => e.preventDefault()} onClick={() => goHist(1)} style={{ margin: 0 }}>↷ Redo</button>
        <button type="button" className="bt ghost sm" aria-expanded={tools} onMouseDown={(e) => e.preventDefault()} onClick={() => setTools(!tools)} style={{ margin: 0 }}>{tools ? "▲ Hide tools" : "▼ Tools"}</button>
        <button type="button" className="bt ghost sm" aria-expanded={actsOpen} onMouseDown={(e) => e.preventDefault()} onClick={() => { const v = !actsOpen; setActsOpen(v); try { localStorage.setItem("officials_acts_open", v ? "1" : "0"); } catch { /* fine */ } }} style={{ margin: 0 }}>{actsOpen ? "▲ Hide buttons" : "▼ Buttons"}</button>
        {actsOpen && <>
        {canTalk && (!talk ? <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={speak} style={{ margin: 0 }}>🎤 Speak</button> : <>
          {paused ? <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={resumeTalk} style={{ margin: 0 }}>▶ Continue</button> : <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={pauseTalk} style={{ margin: 0 }}>⏸ Pause</button>}
          <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={speak} style={{ margin: 0 }}>■ Stop</button></>)}
        <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { setIns("home"); setSheet(true); }} style={{ margin: 0 }}>＋ Insert</button>
        <button type="button" className="bt ghost sm" aria-label="Select all the text" onMouseDown={(e) => e.preventDefault()} onClick={() => { body.current?.focus(); document.execCommand("selectAll"); setLive("Everything is selected. Now change the font, size or colour, or press Delete."); }} style={{ margin: 0 }}>▣ Select all</button>
        <button type="button" className="bt ghost sm" aria-label="Delete" onMouseDown={(e) => e.preventDefault()} onClick={() => void deleteSomething()} style={{ margin: 0 }}>🗑 Delete</button>
        <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { save(); setView("choose"); }} style={{ margin: 0 }}>▤ Templates</button>
        <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { rsFromPrev.current = false; openRestructure(); }} style={{ margin: 0 }}>Restructure</button>
        <button type="button" className="bt ghost sm" aria-label="Arrange the whole document" onMouseDown={(e) => e.preventDefault()} onClick={() => openTidy(false)} style={{ margin: 0 }}>📐 Arrange</button>
        <button type="button" className="bt ghost sm" aria-label="Insert table" onMouseDown={(e) => e.preventDefault()} onClick={() => { save(); setTblEdit(null); setTblOpen(true); }} style={{ margin: 0 }}>▦ Insert table</button>
        <button type="button" className="bt ghost sm" aria-label="Write with a pen on the page" onMouseDown={(e) => e.preventDefault()} onClick={() => { saveNow(); void openPreview(true); }} style={{ margin: 0 }}>✍ Write with a pen</button>
        <button type="button" className="bt ghost sm" aria-label="Focus on the page" onMouseDown={(e) => e.preventDefault()} onClick={() => setFocusOn(true)} style={{ margin: "0 0 0 auto" }}>⛶ Focus</button>
        </>}
        <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { saveNow(); void openPreview(); }} style={{ margin: 0 }}>👁 Preview</button>
      </div>
      <div className="wtray" style={{ maxHeight: tools ? "32vh" : 0, opacity: tools ? 1 : 0 }}><div className="wtool" role="toolbar" aria-label="Formatting">
        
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
      <button type="button" className="pgfold" aria-expanded={pagesOpen} aria-label={pagesOpen ? "Fold away the pages bar" : "Open the pages bar"} onMouseDown={(e) => e.preventDefault()} onClick={() => { const v = !pagesOpen; setPagesOpen(v); try { localStorage.setItem("officials_pages_open", v ? "1" : "0"); } catch { /* fine */ } }}><span aria-hidden="true">{pagesOpen ? "▾" : "▸"}</span> Pages <span className="muted">({pages.length})</span></button>
      <div className={"pgbar" + (pagesOpen ? "" : " pgcollapsed")} aria-label="Pages of this document">
        <div className="pgstrip" ref={stripRef} role="tablist" aria-label="Pages">
          {pages.map((h, i) => <div key={i} role="tab" aria-selected={i === cur} aria-label={`Page ${i + 1}`} data-i={i} className={"pgthumb" + (i === cur ? " cur" : "") + (dragI === i ? " drag" : "") + (overI === i && dragI !== null && dragI !== i ? " over" : "")}
            onPointerDown={(e) => thumbDown(e, i)} onPointerMove={thumbMove} onPointerUp={thumbUp} onPointerCancel={() => { const d = tDrag.current; if (d?.t) clearTimeout(d.t); tDrag.current = null; setDragI(null); setOverI(null); }}>
            <div className="pgmini" aria-hidden="true"><div className="pgtiny" dangerouslySetInnerHTML={{ __html: tiny(h) }} /></div>
            <span className="pgn">{i + 1}</span></div>)}
          <button type="button" className="pgadd" aria-label="Add page" onClick={addPage}><span>＋</span><small>Add page</small></button>
        </div>
        <div className="pgrow"><button type="button" className="bt ghost sm" aria-label="Previous page" disabled={cur === 0} onClick={() => gotoPage(cur - 1)}>‹</button><span aria-live="polite">Page {cur + 1} of {pages.length}</span><button type="button" className="bt ghost sm" aria-label="Next page" disabled={cur >= pages.length - 1} onClick={() => gotoPage(cur + 1)}>›</button>{pages.length > 1 && <button type="button" className="bt ghost sm" onClick={deletePage}>Delete this page</button>}</div>
      </div>
      {live && pagesOpen && <p role="status" className="muted" style={{ margin: ".3rem 0" }}>{live}</p>}
      {busy && <p role="status" className="muted">{busy}</p>}
      {err && <p className="err" role="alert">{err}</p>}

      {pagesOpen && <div className="zrow" aria-label="Zoom the page"><button type="button" className="bt ghost sm" aria-label="Zoom out" onClick={() => { zmRef.current = Math.max(1, zmRef.current / 1.25); setZm(zmRef.current); recalc(); }}>−</button><span aria-live="polite" style={{ minWidth: 48, textAlign: "center" }}>{Math.round(sc * 100)}%</span><button type="button" className="bt ghost sm" aria-label="Zoom in" onClick={() => { zmRef.current = Math.min(3, zmRef.current * 1.25); setZm(zmRef.current); recalc(); }}>＋</button><button type="button" className="bt ghost sm" onClick={() => { zmRef.current = 1; setZm(1); recalc(); }}>Fit the page</button><span className="muted" style={{ fontSize: ".8rem" }}>The page is shown as it prints. Zoom in to type comfortably.</span></div>}
      <div ref={wrapRef} className="pwrap" style={{ width: "100%", overflowX: zm > 1 ? "auto" : "hidden" }}><div style={{ width: PW * sc, height: paperH * sc }}>
      <div className="paper" ref={paper} onPointerDown={swDown} onPointerUp={swUp} data-letterhead={hdr ? "yes" : "no"} style={{ position: "relative", width: PW, transform: `scale(${sc})`, transformOrigin: "0 0", ["--pg" as any]: pgPx + "px", ...(hdr && (hdr.every || cur === 0) ? { backgroundImage: `url(${hdr.src})`, backgroundSize: "100% var(--pg)", backgroundPosition: `${(hdr.dx || 0) * mmPx}px ${(hdr.dy || 0) * mmPx}px`, backgroundRepeat: hdr.every ? "repeat-y" : "no-repeat" } : {}) }}>
        {layers.filter((l) => l.on && (l.all || l.pg === cur)).map((l) => <div key={l.id} className={"lay" + (selLay === l.id ? " sel" : "")} data-layer={l.id} data-kind={l.kind} data-z={l.z} style={{ left: l.x * mmPx, top: l.y * mmPx, width: l.w * mmPx, zIndex: l.z === "back" ? 0 : 3, pointerEvents: l.z === "front" || selLay === l.id ? "auto" : "none" }}
          onDoubleClick={() => { if (l.kind === "table" && l.tdoc) { setTblEdit(l.id); setTblOpen(true); } }} onPointerDown={(e) => layDown(e, l, "move")} onPointerMove={layMove} onPointerUp={layUp} onPointerCancel={layUp} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setLayMenu({ x: e.clientX, y: e.clientY, id: l.id, t: Date.now() }); }}>
          <img src={l.src} alt={KIND_NAME[l.kind]} draggable={false} style={{ width: "100%", display: "block", pointerEvents: "none" }} />
          {selLay === l.id && <span className="lay-grip" role="button" aria-label="Drag to make bigger or smaller" onPointerDown={(e) => layDown(e, l, "size")} />}
        </div>)}
        <div ref={body} className="body" contentEditable suppressContentEditableWarning spellCheck
          style={{ position: "relative", zIndex: 1, padding: `${(Math.max(20, hdr ? hdr.top : 0, reserve) + shift.y) * mmPx}px ${(hdr?.right ?? 20) * mmPx}px ${(hdr ? (hdr.bottom ?? (hdr.every ? 28 : 20)) : 20) * mmPx}px ${(shift.x + (hdr?.left ?? 20)) * mmPx}px` }}
          onInput={save} onClick={onBodyClick} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); goHist(e.key.toLowerCase() === "y" || e.shiftKey ? 1 : -1); } }} onPointerDown={onDown} onPointerUp={cancelPress} onPointerMove={() => { /* a small wobble is fine */ }} onPointerCancel={cancelPress} onContextMenu={onCtx} />
      </div></div></div>
      <p className="muted" style={{ marginTop: ".2rem" }}>{stats.words} words on this page · page {cur + 1} of {pages.length}{stats.saved ? ` · ✓ saved by itself at ${stats.saved}, nothing to press. Find it again in My files` : ""}. When a page is full, the rest goes onto the next page by itself.</p>

      <section className="card" style={{ marginTop: ".6rem" }}>
        <label>File name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} /></label>
        <div className="lay-panel card things" style={{ padding: ".5rem .6rem", margin: ".4rem 0" }} aria-label="My saved items">
          <button type="button" className="foldhead" aria-expanded={thingsOpen} aria-label={thingsOpen ? "Close attach to your document" : "Open attach to your document"} onClick={() => { const v = !thingsOpen; setThingsOpen(v); try { localStorage.setItem("officials_attach_open", v ? "1" : "0"); } catch { /* fine */ } }}><span aria-hidden="true">{thingsOpen ? "▾" : "▸"}</span> <b>📎 Attach to your document</b></button>
          {!thingsOpen && <p className="muted" style={{ margin: ".1rem 0 0", fontSize: ".9rem" }}>Add your letterhead, logo, signature, stamp or any file you use. Tap to open.</p>}
          {thingsOpen && <>
          <AttachPanel kinds={kinds} kept={kept} isUsed={isUsed} onUseKept={(k, on) => void useKept(k, on)} onTemp={(k, pic) => useShelf(k, pic, true)} onMain={(k, pic) => useShelf(k, pic, false)} onForget={forget} onSet={(a) => void applyPeople(a)} current={peopleNow()} onKindsChanged={() => setKinds(allKinds())} saved={<div style={{ display: "grid", gap: ".4rem" }}>
            <b>Tables</b>{savedTbl.length === 0 && <p className="muted" style={{ margin: 0 }}>No tables saved yet. A table you insert is saved here automatically.</p>}
            {savedTbl.map((t) => <div key={t.id} className="qs-item" style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><img src={t.png} alt="" style={{ height: 38, maxWidth: 90, objectFit: "contain", background: "#fff" }} /><b style={{ flex: 1, overflowWrap: "anywhere" }}>{t.name}</b><button type="button" className="bt sm" aria-label={`Insert the saved table ${t.name}`} onClick={() => void useSavedTable(t)} style={{ margin: 0 }}>Insert</button><button type="button" className="bt ghost sm" aria-label={`Delete the saved table ${t.name}`} onClick={() => { deleteTable(t.id); void loadSaved(); }} style={{ margin: 0 }}>🗑</button></div>)}
            <b>Handwriting</b>{savedPens.length === 0 && <p className="muted" style={{ margin: 0 }}>No handwriting saved yet. After you write with the pen, tap “Save this handwriting”.</p>}
            {savedPens.map((x) => <div key={x.id} className="qs-item" style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><img src={x.src} alt="" style={{ height: 38, maxWidth: 90, objectFit: "contain", background: "#fff" }} /><b style={{ flex: 1, overflowWrap: "anywhere" }}>{x.label}</b><button type="button" className="bt sm" aria-label={`Use the saved handwriting ${x.label}`} onClick={() => void useSavedPen(x)} style={{ margin: 0 }}>Use</button><button type="button" className="bt ghost sm" aria-label={`Delete the saved handwriting ${x.label}`} onClick={async () => { await deleteShelf(x.id); await loadSaved(); }} style={{ margin: 0 }}>🗑</button></div>)}
          </div>} />
          {(layers.length > 0 || (hdrOn && header)) && <b style={{ marginTop: ".3rem" }}>On this page now</b>}
{kinds.map((k) => { const it = kept[k]; const lay = k === "letterhead" ? null : layerOf(k);
            const others = k === "letterhead" || layerKindOf(k) === "item" ? [] : layers.filter((l) => l.kind === k && !l.name.startsWith(SAVED));
            return <div key={k} style={{ display: "contents" }} data-shut={rowShut[k] ? "1" : "0"}>
              {it && isUsed(k) ? <div className="trow">
                <img className="th" src={it.src} alt="" style={{ height: k === "letterhead" ? 56 : 44, objectFit: k === "letterhead" ? "cover" : "contain" }} />
                <span className="tick"><b>{KEEP_NAME[k]}</b> <span className="muted">is on this page</span></span>
                <div className="acts"><button type="button" className="bt ghost sm" aria-label={`Take the ${KEEP_NAME[k]} off this page`} onClick={() => void useKept(k, false)}>Take it off</button><button type="button" className="bt ghost sm" aria-expanded={!rowShut[k]} aria-label={rowShut[k] ? `Open the ${KEEP_NAME[k]} settings` : `Fold away the ${KEEP_NAME[k]} settings`} onClick={() => setRowShut((r) => ({ ...r, [k]: !r[k] }))}>{rowShut[k] ? "▸" : "▾"}</button></div>
                {k === "letterhead" && header && header.name?.startsWith(SAVED) && <div className="ctl">{hdrOn && header && <><label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={header.every} onChange={(e) => setHeader({ ...header, every: e.target.checked })} />Repeat it on every page</label>
              <p className="muted" style={{ margin: 0 }}>Your text is kept inside the empty part of the letterhead. I found it for you. Change it if it is not right.</p>
              {([["top", "From the top", 20, 120], ["bottom", "From the bottom", 10, 90], ["left", "From the left", 10, 60], ["right", "From the right", 10, 60]] as [keyof NonNullable<Header>, string, number, number][]).map(([k, lab, lo, hi]) => <label key={k} style={{ margin: 0 }}>{lab} (mm): {Number(header[k] ?? 20)}<input type="range" aria-label={`Text ${lab.toLowerCase()}`} min={lo} max={hi} value={Number(header[k] ?? 20)} onChange={(e) => setHeader({ ...header, [k]: Number(e.target.value) })} /></label>)}
              <button type="button" className="bt ghost sm" onClick={async () => { const a = await detectArea(header.src); setHeader({ ...header, top: Math.max(20, a.top), bottom: a.bottom, left: a.left, right: a.right }); }}>Fit my text to this letterhead again</button></>}</div>}
                {lay && (() => { const l = lay; return (l.on && <div className="ctl">
                {l.kind === "logo" && <select aria-label={`Where the ${l.name} logo goes`} defaultValue="" onChange={(e) => { setSpot(l.id, e.target.value); e.target.value = ""; }} style={{ margin: 0, width: "auto" }}><option value="">Where it goes…</option>{SPOTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}
                {l.kind === "logo" && <select aria-label="Shape of the logo" value={l.shape} onChange={(e) => setShape(l.id, e.target.value as Shape)} style={{ margin: 0, width: "auto" }}><option value="none">As it is</option><option value="round">Round</option><option value="box">Box</option></select>}
                <select aria-label={`Front or back of ${KIND_NAME[l.kind]}`} value={l.z} onChange={(e) => patch(l.id, { z: e.target.value as "back" | "front" })} style={{ margin: 0, width: "auto" }}><option value="front">In front of the text</option><option value="back">Behind the text</option></select>
                {l.kind !== "logo" && <button type="button" className="bt ghost sm" onClick={fitAuto}>Fit automatically</button>}
                <button type="button" className={selLay === l.id ? "bt sm" : "bt ghost sm"} onClick={() => setSelLay(selLay === l.id ? null : l.id)}>{selLay === l.id ? "Done moving" : "Move or resize"}</button>
                <label style={{ display: "flex", gap: ".3rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={l.all} onChange={(e) => patch(l.id, { all: e.target.checked, ...(e.target.checked ? {} : { pg: curRef.current }) })} />On every page</label>
                {!l.all && l.pg !== cur && <button type="button" className="bt ghost sm" onClick={() => patch(l.id, { pg: curRef.current })}>It is on page {l.pg + 1}. Bring it here</button>}
                <label style={{ margin: 0 }}>Size {Math.round(l.w)} mm<input type="range" aria-label={`Size of the ${KIND_NAME[l.kind]}`} min={8} max={190} value={l.w} onChange={(e) => patch(l.id, { w: Number(e.target.value), placed: true })} /></label>
<ColourBar l={l} />
              </div>); })()}
              </div> : null}
              {others.map((l) => <div key={l.id} className="trow">
                <img className="th" src={l.src} alt="" style={{ height: 44, objectFit: "contain" }} />
                <label className="tick"><input type="checkbox" checked={l.on} onChange={(e) => tick(l.id, e.target.checked)} />Use the {KIND_NAME[l.kind].toLowerCase()} <span className="muted">({l.name})</span></label>
                <div className="acts">{l.kind !== "table" && l.kind !== "pen" && l.kind !== "item" && !l.name.startsWith("Temporary") && <button type="button" className="bt ghost sm" aria-label={`Save ${KIND_NAME[l.kind]} ${l.name} for good`} onClick={() => keepForGood(l.kind as KeepKind, l.orig)}>Save for good</button>}{l.kind === "table" && !!l.tdoc && <button type="button" className="bt sm" aria-label={`Change table ${l.name}`} onClick={() => { setTblEdit(l.id); setTblOpen(true); }}>✎ Change the table</button>}<button type="button" className="bt ghost sm" aria-label={`Remove ${KIND_NAME[l.kind]} ${l.name}`} onClick={() => setLayers((s) => s.filter((x) => x.id !== l.id))}>Remove</button></div>
                {l.on && <div className="ctl">
                              {l.kind === "logo" && <select aria-label={`Where the ${l.name} logo goes`} defaultValue="" onChange={(e) => { setSpot(l.id, e.target.value); e.target.value = ""; }} style={{ margin: 0, width: "auto" }}><option value="">Where it goes…</option>{SPOTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}
                              {l.kind === "logo" && <select aria-label="Shape of the logo" value={l.shape} onChange={(e) => setShape(l.id, e.target.value as Shape)} style={{ margin: 0, width: "auto" }}><option value="none">As it is</option><option value="round">Round</option><option value="box">Box</option></select>}
                              <select aria-label={`Front or back of ${KIND_NAME[l.kind]}`} value={l.z} onChange={(e) => patch(l.id, { z: e.target.value as "back" | "front" })} style={{ margin: 0, width: "auto" }}><option value="front">In front of the text</option><option value="back">Behind the text</option></select>
                              {l.kind !== "logo" && <button type="button" className="bt ghost sm" onClick={fitAuto}>Fit automatically</button>}
                              <button type="button" className={selLay === l.id ? "bt sm" : "bt ghost sm"} onClick={() => setSelLay(selLay === l.id ? null : l.id)}>{selLay === l.id ? "Done moving" : "Move or resize"}</button>
                              <label style={{ display: "flex", gap: ".3rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={l.all} onChange={(e) => patch(l.id, { all: e.target.checked, ...(e.target.checked ? {} : { pg: curRef.current }) })} />On every page</label>
                              {!l.all && l.pg !== cur && <button type="button" className="bt ghost sm" onClick={() => patch(l.id, { pg: curRef.current })}>It is on page {l.pg + 1}. Bring it here</button>}
                              <label style={{ margin: 0 }}>Size {Math.round(l.w)} mm<input type="range" aria-label={`Size of the ${KIND_NAME[l.kind]}`} min={8} max={190} value={l.w} onChange={(e) => patch(l.id, { w: Number(e.target.value), placed: true })} /></label>
<ColourBar l={l} />
                            </div>}
              </div>)}
              {k === "letterhead" && header && !header.name?.startsWith(SAVED) && <div className="trow">
                <img className="th" src={header.src} alt="" style={{ height: 56, objectFit: "cover" }} />
                <label className="tick"><input type="checkbox" checked={hdrOn} onChange={(e) => setHdrOn(e.target.checked)} />Use the letterhead <span className="muted">({header.name || "picture"})</span></label>
                <div className="acts"><button type="button" className="bt ghost sm" onClick={() => keepForGood("letterhead", header.src, header.w, header.h)}>Save for good</button><button type="button" className="bt ghost sm" onClick={() => { setHeader(null); setHdrOn(false); }}>Remove</button></div>
                <div className="ctl">{hdrOn && header && <><label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={header.every} onChange={(e) => setHeader({ ...header, every: e.target.checked })} />Repeat it on every page</label>
              <p className="muted" style={{ margin: 0 }}>Your text is kept inside the empty part of the letterhead. I found it for you. Change it if it is not right.</p>
              {([["top", "From the top", 20, 120], ["bottom", "From the bottom", 10, 90], ["left", "From the left", 10, 60], ["right", "From the right", 10, 60]] as [keyof NonNullable<Header>, string, number, number][]).map(([k, lab, lo, hi]) => <label key={k} style={{ margin: 0 }}>{lab} (mm): {Number(header[k] ?? 20)}<input type="range" aria-label={`Text ${lab.toLowerCase()}`} min={lo} max={hi} value={Number(header[k] ?? 20)} onChange={(e) => setHeader({ ...header, [k]: Number(e.target.value) })} /></label>)}
              <button type="button" className="bt ghost sm" onClick={async () => { const a = await detectArea(header.src); setHeader({ ...header, top: Math.max(20, a.top), bottom: a.bottom, left: a.left, right: a.right }); }}>Fit my text to this letterhead again</button></>}</div>
              </div>}
            </div>; })}
          {layers.filter((l) => l.kind === "table" || l.kind === "pen" || (l.kind === "item" && l.name.startsWith("Temporary"))).map((l) => <div key={l.id} className="trow">
                <img className="th" src={l.src} alt="" style={{ height: 44, objectFit: "contain" }} />
                <label className="tick"><input type="checkbox" checked={l.on} onChange={(e) => tick(l.id, e.target.checked)} />Use the {KIND_NAME[l.kind].toLowerCase()} <span className="muted">({l.name})</span></label>
                <div className="acts">{l.kind !== "table" && l.kind !== "pen" && l.kind !== "item" && !l.name.startsWith("Temporary") && <button type="button" className="bt ghost sm" aria-label={`Save ${KIND_NAME[l.kind]} ${l.name} for good`} onClick={() => keepForGood(l.kind as KeepKind, l.orig)}>Save for good</button>}{l.kind === "table" && !!l.tdoc && <button type="button" className="bt sm" aria-label={`Change table ${l.name}`} onClick={() => { setTblEdit(l.id); setTblOpen(true); }}>✎ Change the table</button>}<button type="button" className="bt ghost sm" aria-label={`Remove ${KIND_NAME[l.kind]} ${l.name}`} onClick={() => setLayers((s) => s.filter((x) => x.id !== l.id))}>Remove</button></div>
                {l.on && <div className="ctl">
                              {l.kind === "logo" && <select aria-label={`Where the ${l.name} logo goes`} defaultValue="" onChange={(e) => { setSpot(l.id, e.target.value); e.target.value = ""; }} style={{ margin: 0, width: "auto" }}><option value="">Where it goes…</option>{SPOTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}
                              {l.kind === "logo" && <select aria-label="Shape of the logo" value={l.shape} onChange={(e) => setShape(l.id, e.target.value as Shape)} style={{ margin: 0, width: "auto" }}><option value="none">As it is</option><option value="round">Round</option><option value="box">Box</option></select>}
                              <select aria-label={`Front or back of ${KIND_NAME[l.kind]}`} value={l.z} onChange={(e) => patch(l.id, { z: e.target.value as "back" | "front" })} style={{ margin: 0, width: "auto" }}><option value="front">In front of the text</option><option value="back">Behind the text</option></select>
                              {l.kind !== "logo" && <button type="button" className="bt ghost sm" onClick={fitAuto}>Fit automatically</button>}
                              <button type="button" className={selLay === l.id ? "bt sm" : "bt ghost sm"} onClick={() => setSelLay(selLay === l.id ? null : l.id)}>{selLay === l.id ? "Done moving" : "Move or resize"}</button>
                              <label style={{ display: "flex", gap: ".3rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={l.all} onChange={(e) => patch(l.id, { all: e.target.checked, ...(e.target.checked ? {} : { pg: curRef.current }) })} />On every page</label>
                              {!l.all && l.pg !== cur && <button type="button" className="bt ghost sm" onClick={() => patch(l.id, { pg: curRef.current })}>It is on page {l.pg + 1}. Bring it here</button>}
                              <label style={{ margin: 0 }}>Size {Math.round(l.w)} mm<input type="range" aria-label={`Size of the ${KIND_NAME[l.kind]}`} min={8} max={190} value={l.w} onChange={(e) => patch(l.id, { w: Number(e.target.value), placed: true })} /></label>
<ColourBar l={l} />
                            </div>}
              </div>)}
          <input ref={tempFile} type="file" accept="image/*" hidden aria-label="Choose a picture to use just now" onChange={(e) => void useTemp(e.target.files?.[0])} />
          {keptMsg && <p role="status" className="muted" style={{ margin: 0 }}>{keptMsg}</p>}
          </>}
        </div>
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", marginTop: ".4rem" }}><button type="button" className="bt" onClick={() => { saveNow(); void openPreview(); }} disabled={!!busy}>Preview and download</button><button type="button" className="bt ghost" onClick={download_} disabled={!!busy}>Download PDF</button></div>
        <p className="muted" style={{ margin: ".4rem 0 0" }}>In the preview you can zoom, choose what goes in (letterhead, signature, stamp…) and save as PDF, Word, picture or print.</p>
      </section>

      <input ref={phoneFile} type="file" accept="image/*" hidden aria-label="Choose a picture from this device" onChange={(e) => phoneChosen(e.target.files?.[0])} />

      {bubble && !menu && typeof window !== "undefined" && <div className="wbubble" role="toolbar" aria-label="Highlighted words" style={{ left: Math.max(8, Math.min(bubble.x - 100, window.innerWidth - 230)), top: bubble.y + 54 > window.innerHeight ? Math.max(8, bubble.y - 100) : bubble.y + 12 }}>
        {!bubble.inMv && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { makeMovable(); setBubble(null); }}>⧉ Movable box</button>}
        <button type="button" className="del" onMouseDown={(e) => e.preventDefault()} onClick={() => { focusBody(); document.execCommand("delete"); setBubble(null); saveNow(); }}>🗑 Delete</button>
      </div>}

      {menu && <div className="wmenu" style={{ left: Math.min(menu.x, (typeof window !== "undefined" ? window.innerWidth : 400) - 210), top: Math.min(menu.y, (typeof window !== "undefined" ? window.innerHeight : 600) - 280) }} role="menu">
        {menu.kind === "text" && <button type="button" role="menuitem" onClick={() => makeMovable()}>Make these words a movable box</button>}
        {menu.kind === "img" && menu.el && <>
          <button type="button" role="menuitem" onClick={() => makeMovable(menu.el)}>Make movable (put it anywhere)</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "bigger")}>Bigger</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "smaller")}>Smaller</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "left")}>Align left</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "center")}>Centre</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "right")}>Align right</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "remove")}>Remove</button></>}
        {(menu.kind === "mv" || menu.kind === "mvimg") && menu.el && <>
          <button type="button" role="menuitem" onClick={() => keepInText(menu.el!)}>Keep in the text</button>
          {menu.kind === "mvimg" && <><button type="button" role="menuitem" onClick={() => { const i = menu.el!.querySelector("img") as HTMLElement; menu.el!.style.width = Math.round(menu.el!.getBoundingClientRect().width / scRef.current * 1.2) + "px"; void i; setMenu(null); saveNow(); }}>Bigger</button>
            <button type="button" role="menuitem" onClick={() => { menu.el!.style.width = Math.max(30, Math.round(menu.el!.getBoundingClientRect().width / scRef.current / 1.2)) + "px"; setMenu(null); saveNow(); }}>Smaller</button></>}
          <button type="button" role="menuitem" onClick={() => deleteMv(menu.el!)}>Delete</button></>}
        <button type="button" role="menuitem" onClick={() => setMenu(null)}>Close</button>
      </div>}

      {sheet && <div className="sheet" role="dialog" aria-modal="true" aria-label="Insert" onClick={(e) => e.target === e.currentTarget && closeInsert()}>
        <div className="sheet-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".4rem" }}>
            {ins !== "home" ? <button type="button" className="bt ghost sm" onClick={() => { setIns("home"); setDesignPick(null); }}>← Back</button> : <h2 style={{ margin: 0 }}>Insert</h2>}
            <button type="button" className="bt ghost sm" onClick={closeInsert}>Close</button>
          </div>
          {ins === "home" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            <p className="muted" style={{ margin: 0 }}>Where is it coming from? It goes where your cursor is.</p>
            <button type="button" className="qs-item" onClick={() => { setIns("studio"); openDesigns(); }} style={{ textAlign: "left" }}><span className="ico">🎨</span><span style={{ flex: 1 }}><b>From Studio</b><br /><span>Letterheads, logos, signatures and stamps you made</span></span></button>
            <button type="button" className="qs-item" onClick={() => phoneFile.current?.click()} style={{ textAlign: "left" }}><span className="ico">📱</span><span style={{ flex: 1 }}><b>From my device</b><br /><span>A photo or picture on this device</span></span></button>
            <button type="button" className="qs-item" onClick={() => { void listClips().then(setClips); setIns("clips"); }} style={{ textAlign: "left" }}><span className="ico">📋</span><span style={{ flex: 1 }}><b>My copied pictures</b><br /><span>A page or design you copied as a picture</span></span></button>
            <button type="button" className="qs-item" onClick={() => { setMyTables(listTables()); setIns("tables"); }} style={{ textAlign: "left" }}><span className="ico">▦</span><span style={{ flex: 1 }}><b>My tables</b><br /><span>Tables you made and saved in the Table section</span></span></button>
            <button type="button" className="qs-item" onClick={() => setIns("details")} style={{ textAlign: "left" }}><span className="ico">👤</span><span style={{ flex: 1 }}><b>Details</b><br /><span>My address and phone, or someone else&apos;s</span></span></button>
            <button type="button" className="qs-item" onClick={() => { insertHtml(`<div>${esc(today())}</div>`); closeInsert(); }} style={{ textAlign: "left" }}><span className="ico">📅</span><span style={{ flex: 1 }}><b>Today&apos;s date</b><br /><span>Puts today&apos;s date in</span></span></button>
            {canTalk && <label style={{ marginTop: ".4rem" }}>Voice language<select value={lang} onChange={(e) => setLang(e.target.value)}>{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
          </div>}
          {ins === "clips" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            <p className="muted" style={{ margin: 0 }}>Tap one to put it in your document as a picture.</p>
            {clips.length === 0 ? <p className="muted">Nothing copied yet. In a preview, tap “Copy this page as a picture”. In My files you can copy a design.</p> : clips.map((c) => <button key={c.id} type="button" className="qs-item" onClick={() => { insertHtml(imgHtml(c.src, 420, "pic")); closeInsert(); }} style={{ textAlign: "left" }}><span className="ico"><img src={c.src} alt="" style={{ width: 40, height: 52, objectFit: "cover", borderRadius: 4 }} /></span><span style={{ flex: 1 }}><b>{c.name}</b></span></button>)}
            <a href="/files">Open My files</a></div>}
          {ins === "studio" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            {designPick ? <>
              <p style={{ margin: 0 }}><b>{designPick.name}</b> — what is it?</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                <button type="button" className="bt" onClick={() => useDesign(designPick, "head")}>Letterhead (the page top)</button>
                <button type="button" className="bt ghost" onClick={() => useDesign(designPick, "logo")}>Logo</button><button type="button" className="bt ghost" onClick={() => useDesign(designPick, "signature")}>Signature</button>
                <button type="button" className="bt ghost" onClick={() => useDesign(designPick, "stamp")}>Stamp</button><button type="button" className="bt ghost" onClick={() => useDesign(designPick, "pic")}>Just a picture</button>
              </div></> : <>
              <p className="muted" style={{ margin: 0 }}>Pick one of your designs.</p>
              {designs === null ? <p className="muted">Looking for your Studio designs…</p> : designs.length === 0 ? <p className="muted">No Studio designs found. <a href="/studio/designs">Make one in Studio</a>.</p> :
                designs.map((d) => <button key={d.id} type="button" className="qs-item" onClick={() => setDesignPick(d)} style={{ textAlign: "left" }}><span className="ico">{d.thumb ? <img src={d.thumb} alt="" style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 6 }} /> : null}</span><span style={{ flex: 1 }}><b>{d.name}</b></span></button>)}
              <h3 style={{ margin: ".6rem 0 0" }}>My saved</h3>
              {mine ? <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                {mine.brand?.logo && <button type="button" className="bt ghost" onClick={() => { addLayer("logo", mine.brand.logo!, "My logo"); closeInsert(); }}>My logo</button>}
                {mine.sig && <button type="button" className="bt ghost" onClick={() => { addLayer("signature", mine.sig!, "My signature"); closeInsert(); }}>My signature</button>}
                {mine.stamp && <button type="button" className="bt ghost" onClick={() => { addLayer("stamp", mine.stamp!, "My stamp"); closeInsert(); }}>My stamp</button>}
                {!mine.brand?.logo && !mine.sig && !mine.stamp && <p className="muted" style={{ margin: 0 }}>You have not saved a logo, signature or stamp yet. Studio has a place for them.</p>}
              </div> : <button type="button" className="bt ghost" onClick={pickMine}>Bring in my saved logo, signature and stamp</button>}
              {mineMsg && <p className="muted" role="status" style={{ margin: 0 }}>{mineMsg}</p>}</>}
          </div>}
          {ins === "tables" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            <p className="muted" style={{ margin: 0 }}>Pick a table. It is kept aside; tick it under Attached to this document when you want it on the page.</p>
            {myTables.length === 0 ? <p className="muted">You have not saved a table yet. <a href="/docs/table">Make one in the Table section</a> and press Save.</p> :
              myTables.map((t) => <div key={t.id} style={{ display: "flex", gap: ".4rem", alignItems: "stretch" }}><button type="button" className="qs-item" style={{ textAlign: "left", flex: 1 }} onClick={async () => { const l = await addLayer("table", t.png, t.name); patch(l.id, { tdoc: t.doc }); closeInsert(); }}><span className="ico"><img src={t.png} alt="" style={{ width: 44, height: 32, objectFit: "contain", background: "#fff", border: "1px solid #d6dfdb" }} /></span><span style={{ flex: 1 }}><b>{t.name}</b><br /><span>{t.doc.rows.length} row{t.doc.rows.length === 1 ? "" : "s"}</span></span></button>
                <button type="button" className="bt ghost sm" aria-label={`Delete saved table ${t.name}`} onClick={() => { deleteTable(t.id); setMyTables(listTables()); }}>🗑</button></div>)}
          </div>}
          {ins === "phone" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            {phoneThumb && <img src={phoneThumb} alt="Your picture" style={{ maxHeight: 140, maxWidth: "100%", objectFit: "contain", borderRadius: 8, justifySelf: "start" }} />}
            <p style={{ margin: 0 }}><b>What do you want to do with it?</b></p>
            <button type="button" className="bt" onClick={() => fromPhone(phoneObj, "ocr")}>Type out the words in it (transcribe)</button>
            <button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "head")}>Use it as my letterhead (page top)</button>
            <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
              <button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "logo")}>It is a logo</button><button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "signature")}>It is a signature</button>
              <button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "stamp")}>It is a stamp</button><button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "pic")}>Just use it as a picture</button>
            </div>
          </div>}
          {ins === "details" && <div style={{ display: "grid", gap: ".4rem", marginTop: ".6rem" }}>
            {mine?.brand?.name ? <button type="button" className="bt ghost" onClick={() => { insertHtml(detailsHtml(mine.brand)); closeInsert(); }}>My details ({mine.brand.name})</button> : <button type="button" className="bt ghost" onClick={pickMine}>Bring in my saved details</button>}
            {mineMsg && <p className="muted" role="status" style={{ margin: 0 }}>{mineMsg}</p>}
            <p className="muted" style={{ margin: ".4rem 0 0" }}>Or type the details of someone else:</p>
            {(["name", "address", "phone", "email"] as const).map((k) => <input key={k} aria-label={`Their ${k}`} placeholder={k[0].toUpperCase() + k.slice(1)} value={other[k]} onChange={(e) => setOther({ ...other, [k]: e.target.value })} maxLength={100} style={{ margin: 0 }} />)}
            <button type="button" className="bt" disabled={!other.name.trim()} onClick={() => { insertHtml(detailsHtml(other)); closeInsert(); }}>Put these details in</button>
          </div>}
        </div>
      </div>}

      {delOpen && <div className="sheet" role="dialog" aria-modal="true" aria-label="What do you want to delete?" onClick={(e) => e.target === e.currentTarget && setDelOpen(false)}>
        <div className="sheet-in" style={{ maxWidth: "36rem", display: "grid", gap: ".5rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>What do you want to delete?</h2><button type="button" className="bt ghost sm" aria-label="Close" onClick={() => setDelOpen(false)}>✕</button></div>
          <p className="muted" style={{ margin: 0 }}>To delete words, highlight them first. Pick a table, picture or handwriting below to take it off the page.</p>
          {hdrOn && header && <div className="qs-item" style={{ display: "flex", gap: ".6rem", alignItems: "center" }}><img src={header.src} alt="" style={{ height: 40, maxWidth: 90, objectFit: "cover" }} /><b style={{ flex: 1 }}>Letterhead</b><button type="button" className="bt ghost sm" aria-label="Delete the letterhead" onClick={() => { snap(); setHdrOn(false); setDelOpen(false); }} style={{ margin: 0 }}>🗑 Delete</button></div>}
          {layers.map((l) => <div key={l.id} className="qs-item" style={{ display: "flex", gap: ".6rem", alignItems: "center" }}><img src={l.src} alt="" style={{ height: 40, maxWidth: 90, objectFit: "contain", background: "#fff" }} /><b style={{ flex: 1, overflowWrap: "anywhere" }}>{KIND_NAME[l.kind]}{l.name && !l.name.startsWith("Temporary") && !l.name.startsWith(SAVED) ? ` · ${l.name}` : ""}</b><button type="button" className="bt ghost sm" aria-label={`Delete the ${KIND_NAME[l.kind].toLowerCase()} ${l.name}`} onClick={() => { delLayer(l.id); if (layers.length <= 1 && !(hdrOn && header)) setDelOpen(false); }} style={{ margin: 0 }}>🗑 Delete</button></div>)}
        </div></div>}
      {ppl && <div className="sheet" role="dialog" aria-modal="true" aria-label="Attach to your document" style={{ zIndex: 200 }} onClick={(e) => e.target === e.currentTarget && setPpl(false)}>
        <div className="sheet-in" style={{ maxWidth: "42rem", display: "grid", gap: ".6rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>📎 Attach to your document</h2><button type="button" className="bt ghost sm" onClick={() => setPpl(false)} aria-label="Close">✕</button></div>
          <AttachPanel kinds={kinds} kept={kept} isUsed={isUsed} onUseKept={(k, on) => { void useKept(k, on).then(refreshPrev); }} onTemp={async (k, pic) => { await useShelf(k, pic, true); refreshPrev(); }} onMain={async (k, pic) => { await useShelf(k, pic, false); refreshPrev(); }} onForget={forget} onSet={(a) => void applyPeople(a)} current={peopleNow()} onKindsChanged={() => setKinds(allKinds())} saved={<div style={{ display: "grid", gap: ".4rem" }}>
            <b>Tables</b>{savedTbl.length === 0 && <p className="muted" style={{ margin: 0 }}>No tables saved yet. A table you insert is saved here automatically.</p>}
            {savedTbl.map((t) => <div key={t.id} className="qs-item" style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><img src={t.png} alt="" style={{ height: 38, maxWidth: 90, objectFit: "contain", background: "#fff" }} /><b style={{ flex: 1, overflowWrap: "anywhere" }}>{t.name}</b><button type="button" className="bt sm" aria-label={`Insert the saved table ${t.name}`} onClick={() => void useSavedTable(t)} style={{ margin: 0 }}>Insert</button><button type="button" className="bt ghost sm" aria-label={`Delete the saved table ${t.name}`} onClick={() => { deleteTable(t.id); void loadSaved(); }} style={{ margin: 0 }}>🗑</button></div>)}
            <b>Handwriting</b>{savedPens.length === 0 && <p className="muted" style={{ margin: 0 }}>No handwriting saved yet. After you write with the pen, tap “Save this handwriting”.</p>}
            {savedPens.map((x) => <div key={x.id} className="qs-item" style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><img src={x.src} alt="" style={{ height: 38, maxWidth: 90, objectFit: "contain", background: "#fff" }} /><b style={{ flex: 1, overflowWrap: "anywhere" }}>{x.label}</b><button type="button" className="bt sm" aria-label={`Use the saved handwriting ${x.label}`} onClick={() => void useSavedPen(x)} style={{ margin: 0 }}>Use</button><button type="button" className="bt ghost sm" aria-label={`Delete the saved handwriting ${x.label}`} onClick={async () => { await deleteShelf(x.id); await loadSaved(); }} style={{ margin: 0 }}>🗑</button></div>)}
          </div>} />
        </div></div>}
      {shelfFor && <ShelfSheet kind={shelfFor} name={KEEP_NAME[shelfFor]} main={kept[shelfFor]} onOnce={(p) => void useShelf(shelfFor, p, true)} onMain={(p) => void useShelf(shelfFor, p, false)} onClose={() => setShelfFor(null)} />}
      {tblOpen && <div className="sheet" style={{ zIndex: 200 }} role="dialog" aria-modal="true" aria-label="Make a table" onClick={(e) => e.target === e.currentTarget && (setTblOpen(false), setTblEdit(null))}>
        <div className="sheet-in" style={{ maxWidth: "42rem" }}><h2 style={{ marginTop: 0 }}>{tblEdit ? "Change the table" : "Make a table"}</h2><TableBuilder key={tblEdit || "new"} mode="doc" initial={tblEdit ? (layers.find((l) => l.id === tblEdit)?.tdoc as import("../../../lib/tablepdf").TableDoc | undefined) : undefined} onUse={(d) => void putTable(d)} onCancel={() => { setTblOpen(false); setTblEdit(null); }} /></div></div>}
      {sg && <div className="sheet" role="dialog" aria-modal="true" aria-label="Suggested output">
        <div className="sheet-in" style={{ maxWidth: "42rem", display: "grid", gap: ".6rem" }}>
          <h2 style={{ margin: 0 }}>Suggested output</h2>
          {sg.busy ? <p role="status" className="muted">Setting your words out properly… (up to 30 seconds)</p> : <>
            {sg.err && <p className="err" role="alert">{sg.err}</p>}
            {sg.html && <div style={{ display: "flex", gap: ".4rem" }} role="group" aria-label="What to look at"><button type="button" className={sg.view === "suggested" ? "bt sm" : "bt ghost sm"} aria-pressed={sg.view === "suggested"} onClick={() => setSg({ ...sg, view: "suggested" })} style={{ margin: 0 }}>Suggested</button><button type="button" className={sg.view === "mine" ? "bt sm" : "bt ghost sm"} aria-pressed={sg.view === "mine"} onClick={() => setSg({ ...sg, view: "mine" })} style={{ margin: 0 }}>Mine</button></div>}
            <div aria-label={sg.view === "suggested" ? "The suggested words" : "My own words"} style={{ maxHeight: "50vh", overflow: "auto", border: "1px solid #d6dfdb", borderRadius: 10, padding: ".6rem", background: "#fff", color: "#14201b" }}>
              {sg.view === "suggested" && sg.html ? <div dangerouslySetInnerHTML={{ __html: sg.html }} /> : <div style={{ whiteSpace: "pre-wrap" }}>{sg.mine}</div>}</div>
            {sg.html && sg.pages > 1 && <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Your {sg.pages} pages will be joined and set out again. Undo brings them back.</p>}
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>{sg.html && <button type="button" className="bt" onClick={() => closeSuggested(true)}>✓ Use the suggested</button>}<button type="button" className={sg.html ? "bt ghost" : "bt"} onClick={() => closeSuggested(false)}>{sg.html ? "No, keep mine" : "Back to my preview"}</button></div>
          </>}
        </div></div>}
      {rs && <div className="sheet" role="dialog" aria-modal="true" aria-label="Restructure" onClick={(e) => e.target === e.currentTarget && !rs.busy && !rs.out && leaveRestructure()}>
        <div className="sheet-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>{rs.out ? "Here is the restructured version" : "Restructure"}</h2><button type="button" className="bt ghost sm" disabled={rs.busy} onClick={leaveRestructure}>{rs.out ? "Decline" : "Close"}</button></div>
          {rs.out ? <>
            <p className="muted" style={{ margin: ".4rem 0" }}>Nothing has changed in your document yet. Read it, then accept it or keep your own.</p>
            <div aria-label="The restructured version" className="paper-lite" style={{ maxHeight: "46vh", overflow: "auto", border: "1px solid var(--line,#d6dfdb)", borderRadius: 8, padding: ".7rem", background: "#fff", color: "#1b2b26", textAlign: "justify", fontSize: 14, lineHeight: 1.5, opacity: rs.busy ? 0.4 : 1 }} dangerouslySetInnerHTML={{ __html: rs.out.html }} />
            {rs.err && <p className="err" role="alert">{rs.err}</p>}
            {rs.ask ? <div style={{ display: "grid", gap: ".4rem" }}>
              <label>How should I do it differently? (optional)<textarea rows={2} value={rs.fb || ""} maxLength={300} placeholder="For example: shorter, more formal, put the date on the right" onChange={(e) => setRs({ ...rs, fb: e.target.value })} /></label>
              <VoiceBar value={rs.fb || ""} onChange={(v) => setRs({ ...rs, fb: v })} label="how to do it differently" />
              <button type="button" className="bt" disabled={rs.busy} onClick={runRestructure}>{rs.busy ? "Restructuring… this can take a few seconds" : "Restructure again"}</button>
            </div> : <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
              <button type="button" className="bt" disabled={rs.busy} onClick={acceptRestructure}>✓ Accept this</button>
              <button type="button" className="bt ghost" disabled={rs.busy} onClick={() => setRs({ ...rs, ask: true })}>↻ Try a different way</button>
              <button type="button" className="bt ghost" disabled={rs.busy} onClick={leaveRestructure}>✗ Decline, keep mine</button>
            </div>}
          </> : <>
          <p className="muted" style={{ margin: ".4rem 0" }}>Type your own words however you like, even rough ones. I set them out properly, like a real letter, CV or memo. I do not add facts: anything missing shows as [brackets] for you to fill. I will show you the result first, and nothing changes until you accept it.</p>
          <p style={{ margin: ".2rem 0" }}><b>{rs.scope === "sel" ? "Using the words you highlighted" : "Using everything you typed"}</b> <span className="muted">({rs.text.split(/\s+/).filter(Boolean).length} words)</span></p>
          {rs.text.trim().length < 3 ? <p className="muted" role="status">Type a few words on the page first, for example: I want to write to my MD to go for my sister&apos;s wedding.</p> : <p className="muted" style={{ margin: 0, whiteSpace: "pre-wrap", maxHeight: 90, overflow: "auto", border: "1px solid var(--line,#d6dfdb)", borderRadius: 8, padding: ".4rem" }}>{rs.text.slice(0, 400)}{rs.text.length > 400 ? "…" : ""}</p>}
          <label>What is it?<select value={rs.kind} onChange={(e) => setRs({ ...rs, kind: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Who is it for? (optional)<input value={rs.hint} maxLength={300} placeholder="For example: my MD, the school principal, my landlord" onChange={(e) => setRs({ ...rs, hint: e.target.value })} /></label>
          {rs.err && <p className="err" role="alert">{rs.err}</p>}
          <button type="button" className="bt" disabled={rs.busy || rs.text.trim().length < 3} onClick={runRestructure}>{rs.busy ? "Restructuring… this can take a few seconds" : "Restructure"}</button></>}
        </div>
      </div>}
      {tdy && <div className="sheet" role="dialog" aria-modal="true" aria-label="Arrange the document" onClick={(e) => e.target === e.currentTarget && leaveTidy()}>
        <div className="sheet-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>Arrange</h2><button type="button" className="bt ghost sm" onClick={leaveTidy}>Close</button></div>
          <p className="muted" style={{ margin: ".4rem 0" }}>I set the whole document out like a normal Word page: one clear text size, lines justified edge to edge, even spacing, the title in the middle. I do not change your words, and Undo (↶) brings it back.</p>
          <label>Text size<select value={tdy.size} onChange={(e) => setTdy({ ...tdy, size: e.target.value })}><option value="fit">Fit the page for me (best size)</option><option value="12">12, normal</option><option value="14">14, bigger</option><option value="16">16, large</option></select></label>
          <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={tdy.centre} onChange={(e) => setTdy({ ...tdy, centre: e.target.checked })} />Put the title in the middle</label>
          <button type="button" className="bt" onClick={applyTidy}>✓ Arrange it</button>
        </div>
      </div>}

      {flow && <TemplateFlow tpl={flow.tpl} lang={lang} aiFinish={flow.ai} onLayout={flowLayout} onFinish={flowFinish} onWrite={flowWrite} onClose={() => setFlow(null)} />}

      {layMenu && (() => { const l = layers.find((x) => x.id === layMenu.id); if (!l) return null; const close = () => setLayMenu(null); const act = (fn: () => void) => () => { fn(); close(); };
        return <><div className="lay-bd" onClick={() => { if (Date.now() - layMenu.t > 450) close(); }} onContextMenu={(e) => { e.preventDefault(); close(); }} />
          <div className="lay-menu" role="menu" style={{ left: Math.min(layMenu.x, (typeof window !== "undefined" ? window.innerWidth : 400) - 200), top: Math.min(layMenu.y, (typeof window !== "undefined" ? window.innerHeight : 600) - 230) }}>
            <button type="button" role="menuitem" onClick={act(() => patch(l.id, { z: "back" }))}>Send to back</button>
            <button type="button" role="menuitem" onClick={act(() => patch(l.id, { z: "front" }))}>Bring to front</button>
            {l.kind === "logo" && <><button type="button" role="menuitem" onClick={act(() => setShape(l.id, "round"))}>Make it round</button><button type="button" role="menuitem" onClick={act(() => setShape(l.id, "box"))}>Make it a box</button><button type="button" role="menuitem" onClick={act(() => setShape(l.id, "none"))}>Show it as it is</button></>}
            {l.kind !== "logo" && <button type="button" role="menuitem" onClick={act(fitAuto)}>Fit automatically</button>}
            <button type="button" role="menuitem" onClick={act(() => tick(l.id, false))}>Take it off the page</button>
          </div></>; })()}
      {prev && <OutputSheet name={title} items={outItems()} make={makePdf} word={makeWord} defaultMode="swipe" onRestructure={() => { rsFromPrev.current = true; setPrev(false); setTimeout(openRestructure, 50); }} onTidy={() => { setPrev(false); setTimeout(() => openTidy(true), 50); }} onArrange={(o) => void arrange(o)} startWithPen={penFirst.current} onTable={() => { setTblEdit(null); setTblOpen(true); }} onPeople={() => setPpl(true)} onSuggest={() => void checkSuggested()} onPen={(r, pg) => void penDone(r, pg)} onResizeBox={resizeFromPreview} boxes={previewBoxes} onMoveBox={moveFromPreview} nudges={[{ key: "text", label: "Letter text" }, ...(header ? [{ key: "letterhead", label: "Letterhead" }] : [])]} onNudge={nudge} onNudgeReset={nudgeReset} onCopy={copyPage} onClose={() => setPrev(false)} />}

      {who === "ask" && view === "edit" && <div className="sheet" role="dialog" aria-modal="true" aria-label="Who is this for">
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
      </div>
    </main>
  );
}
