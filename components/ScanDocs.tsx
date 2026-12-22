"use client";
import { useEffect, useRef, useState } from "react";
import { clearDraft, loadDraft, saveDraft, type Draft } from "../lib/scandraft";
import { FILTERS, applyFilter, download, loadScaled, makeZip, dataUrlBytes, rotate, toJpeg, crop, autoTrim, brighten, NO_TRIM, warpQuad, quadOfTrim, FULL_QUAD, isFullQuad, twoSides, type Trim, type Quad, type Filter } from "../lib/scan";
import { renderPdf } from "../lib/pdfpreview";
import { addScanFile, listScanFiles, type ScanFile } from "../lib/myfiles";
import { buildFitted, type PackItem, type PackOpts } from "../lib/packpdf";
import { removePaper } from "../lib/layers";
import { keep, allKinds, KEEP_NAME, readKeepers } from "../lib/keepers";
import { readText, readWords } from "../lib/ocr";
import type { Word } from "../lib/packpdf";
import { docxPages, xlsxPages } from "../lib/officefile";
import { useBackLayer } from "../lib/backlayer";
import CameraSheet from "./CameraSheet";
import ShareSheet, { type ShareOption } from "./ShareSheet";
import VoiceBar from "./VoiceBar";
import { OUT_LANGS, getOutLang, setOutLang } from "../lib/outlang";
import { blocksDocx, blocksHtml, blocksText, tablesXlsx, transcribePage, editPages, type Read } from "../lib/transcribe";

type Mark = { id: string; src: string; x: number; y: number; w: number }; // a signature, stamp or handwriting on the page: position and width in percent of the page
type Pg = { id: string; raw: HTMLCanvasElement; rot: number; trim: Trim; quad: Quad | null; filter: Filter; bright: number; marks: Mark[]; init: { rot: number; trim: Trim; quad: Quad | null; filter: Filter; bright: number; marks: Mark[] }; canvas: HTMLCanvasElement; thumb: string };
const IMGS = new Map<string, HTMLImageElement>();
const loadMark = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const c = IMGS.get(src); if (c) { res(c); return; } const i = new Image(); i.onload = () => { IMGS.set(src, i); res(i); }; i.onerror = () => rej(new Error("Could not read that picture")); i.src = src; });
type Doc = { id: string; name: string; pages: Pg[] };
const uid = () => Math.random().toString(36).slice(2, 9);
const SIZES = [{ v: 0, l: "Best quality" }, { v: 2, l: "Under 2 MB" }, { v: 1, l: "Under 1 MB" }, { v: 0.5, l: "Under 500 KB" }];
const render = (raw: HTMLCanvasElement, rot: number, f: Filter, tr: Trim, br: number, q: Quad | null = null, marks: Mark[] = []) => { const r = rotate(raw, rot); let c = brighten(applyFilter(q && !isFullQuad(q) ? warpQuad(r, q) : crop(r, tr), f), br);
  if (marks.length) { const d = document.createElement("canvas"); d.width = c.width; d.height = c.height; const g = d.getContext("2d")!; g.drawImage(c, 0, 0); for (const m of marks) { const im = IMGS.get(m.src); if (!im) continue; const w = (m.w / 100) * d.width; g.drawImage(im, (m.x / 100) * d.width, (m.y / 100) * d.height, w, (w * im.naturalHeight) / im.naturalWidth); } c = d; } return { canvas: c, thumb: toJpeg(c, 220, 0.6) }; };
const mk = (raw: HTMLCanvasElement, filter: Filter, trim: Trim): Pg => ({ id: uid(), raw, rot: 0, trim, quad: null, filter, bright: 0, marks: [], init: { rot: 0, trim, quad: null, filter, bright: 0, marks: [] }, ...render(raw, 0, filter, trim, 0) });
const CSS = `.sc-lay{display:grid;gap:.6rem;grid-template-columns:minmax(0,1fr)}
.sc-strip{display:flex;gap:.45rem;overflow-x:auto;padding:.2rem;-webkit-overflow-scrolling:touch}
.sc-th{flex:0 0 auto;width:64px;border:2px solid #cfd9d5;border-radius:6px;padding:0;background:#fff;position:relative;cursor:pointer}
.sc-th[aria-current=true]{border-color:#0f6b56;box-shadow:0 0 0 2px #0f6b5655}
.sc-th img{display:block;width:100%;height:auto;border-radius:4px}
.sc-th b{position:absolute;left:2px;bottom:2px;background:#0f6b56;color:#fff;border-radius:8px;font-size:.7rem;padding:0 .35rem}
.sc-big{background:#e9eeec;border-radius:10px;padding:.5rem;display:grid;place-items:center;min-height:240px;position:relative}
.sc-big img{max-width:100%;max-height:68vh;background:#fff;box-shadow:0 1px 6px #0003}
@media(min-width:760px){.sc-lay.has{grid-template-columns:96px minmax(0,1fr)}.sc-lay.has .sc-strip{flex-direction:column;overflow-x:hidden;overflow-y:auto;max-height:74vh}.sc-th{width:80px}}
.sc-doc,.sc-doc button{color:#12302a}
.sc-doc{flex:0 0 auto;width:112px;border:2px solid #cfd9d5;border-radius:8px;padding:.3rem;background:#fff;text-align:center;font-size:.8rem}
.sc-doc[aria-current=true]{border-color:#0f6b56;background:#eef7f3}
.sc-doc.over{outline:3px dashed #0f6b56}
.sc-doc img{width:100%;height:70px;object-fit:cover;object-position:top;border-radius:4px;background:#f3f6f4}
.sc-h{position:absolute;width:30px;height:30px;margin:-15px;border-radius:50%;background:#0f6b56;border:3px solid #fff;touch-action:none}`;

/** Scan documents, like a phone scanner: a small strip of pages, the page you are on shown big, crop, brighten, PDFs you can join, then one PDF, pictures, share or print. */
export default function ScanDocs({ embedded = false, convert = false, signFirst = false }: { embedded?: boolean; convert?: boolean; signFirst?: boolean }) {
  const [docs, setDocs] = useState<Doc[]>([{ id: uid(), name: "Scan " + new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" }), pages: [] }]); const [cur, setCur] = useState(0); const [pgId, setPgId] = useState<string | null>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const [auto, setAuto] = useState(true); const [defFilter, setDefFilter] = useState<Filter>("clean"); const [limit, setLimit] = useState(0);
  const [ticked, setTicked] = useState<Record<string, boolean>>({}); const [over, setOver] = useState<string | null>(null);
  const [cropOn, setCropOn] = useState(false); const [box, setBox] = useState<Quad>(FULL_QUAD()); const [prev, setPrev] = useState(false); const [saved, setSaved] = useState<ScanFile[] | null>(null);
  const [mine, setMine] = useState(false); const [mineKind, setMineKind] = useState("signature"); const [mineOut, setMineOut] = useState<string>("");
  const [ocr, setOcr] = useState<{ text: string; conf: number } | null>(null); const [ocrBusy, setOcrBusy] = useState("");
  const [searchable, setSearchable] = useState(false); const [pw, setPw] = useState(""); const wordsCache = useRef(new WeakMap<HTMLCanvasElement, Word[]>());
  // ---- sign or write on a page: with a pen, or put down a saved signature or stamp ----
  const [sign, setSign] = useState(false); const [signTab, setSignTab] = useState("pen"); const [penCol, setPenCol] = useState("#0b2a8a"); const [penW, setPenW] = useState(4); const [strokes, setStrokes] = useState<[number, number][][]>([]);
  const [placing, setPlacing] = useState<null | { src: string; x: number; y: number; w: number }>(null); const [keepSig, setKeepSig] = useState(false); const [mineList, setMineList] = useState<Record<string, { src: string }>>({});
  const cvs = useRef<HTMLCanvasElement>(null); const signBox = useRef<HTMLDivElement>(null); const drawing = useRef(false);
  const [many, setMany] = useState(true); const [cam, setCam] = useState(false);
  const [lang, setLang] = useState("Same as I speak"); const [reading, setReading] = useState(""); const [done, setDone] = useState<{ title: string; pages: Read["blocks"][]; how: string; sig: string } | null>(null);
  const [ask, setAsk] = useState(""); const [asking, setAsking] = useState(false); const prevDone = useRef<Read["blocks"][][]>([]);
  const sigOf = () => pages.map((p) => p.id + ":" + p.thumb.length).join("|") + "@" + lang;
  useEffect(() => { setLang(getOutLang() === "English" ? "Same as I speak" : getOutLang()); }, []);
  const cache = useRef(new WeakMap<HTMLCanvasElement, Record<string, Read>>());
  const fileRef = useRef<HTMLInputElement>(null); const camRef = useRef<HTMLInputElement>(null); const imgBox = useRef<HTMLDivElement>(null); const dragPg = useRef<string | null>(null);
  const doc = docs[Math.min(cur, docs.length - 1)]; const pages = doc.pages; const page = pages.find((p) => p.id === pgId) || pages[0] || null; const pi = page ? pages.indexOf(page) : -1;
  useBackLayer(prev, () => setPrev(false)); useBackLayer(sign, () => { setSign(false); setPlacing(null); setStrokes([]); }); useBackLayer(cropOn, () => setCropOn(false));
  // keep the work on this device, so a closed page or a lost signal loses nothing
  const [draft, setDraft] = useState<Draft | null>(null); const ready = useRef(false);
  useEffect(() => { void loadDraft().then((d) => { setDraft(d); ready.current = true; }); }, []);
  useEffect(() => {
    if (!ready.current || draft) return; if (!docs.some((d) => d.pages.length)) { void clearDraft(); return; }
    const t = setTimeout(() => { void saveDraft(docs.map((d) => ({ id: d.id, name: d.name, pages: d.pages.map((p) => ({ id: p.id, raw: toJpeg(p.raw, 2000, 0.9), rot: p.rot, trim: p.trim, quad: p.quad, filter: p.filter, bright: p.bright, marks: p.marks })) })), cur); }, 1500);
    return () => clearTimeout(t);
  }, [docs, cur, draft]);
  async function resume() {
    if (!draft) return; setBusy("Bringing your pages back…");
    try { const out: Doc[] = []; for (const d of draft.docs) { const ps: Pg[] = []; for (const p of d.pages) { for (const m of p.marks || []) await loadMark(m.src).catch(() => undefined); const raw = await loadScaled(await (await fetch(p.raw)).blob(), 2000); ps.push({ id: p.id, raw, rot: p.rot, trim: p.trim, quad: p.quad, filter: p.filter as Filter, bright: p.bright, marks: p.marks || [], init: { rot: 0, trim: NO_TRIM, quad: null, filter: "original", bright: 0, marks: [] }, ...render(raw, p.rot, p.filter as Filter, p.trim, p.bright, p.quad, p.marks || []) }); } out.push({ id: d.id, name: d.name, pages: ps }); }
      if (out.length) { setDocs(out); setCur(Math.min(draft.cur, out.length - 1)); } setDraft(null); } catch { setErr("I could not bring the pages back."); setDraft(null); } finally { setBusy(""); }
  }
  const setDoc = (f: (d: Doc) => Doc) => setDocs((l) => l.map((d, i) => (i === Math.min(cur, l.length - 1) ? f(d) : d)));
  // ---- undo and redo for everything done to the pages ----
  type Snap = { docs: Doc[]; cur: number; pgId: string | null };
  const now = useRef<Snap>({ docs, cur, pgId }); now.current = { docs, cur, pgId };
  const past = useRef<Snap[]>([]); const future = useRef<Snap[]>([]); const [, tick] = useState(0);
  const push = () => { past.current.push(now.current); if (past.current.length > 30) past.current.shift(); future.current = []; tick((n) => n + 1); };
  const restore = (x: Snap) => { setDocs(x.docs); setCur(x.cur); setPgId(x.pgId); setCropOn(false); tick((n) => n + 1); };
  const undo = () => { const x = past.current.pop(); if (!x) return; future.current.push(now.current); restore(x); setNote("Undone."); };
  const undoAll = () => { const first = past.current[0]; if (!first) return; future.current = [now.current, ...past.current.slice(1).reverse(), ...future.current]; past.current = []; restore(first); setNote("Everything is back to how it was when you started."); };
  const redo = () => { const x = future.current.pop(); if (!x) return; past.current.push(now.current); restore(x); setNote("Done again."); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement)?.closest?.("input,textarea,select")) return; if (e.key === "z" && !e.shiftKey) { e.preventDefault(); undo(); } else if (e.key === "y" || (e.key === "z" && e.shiftKey)) { e.preventDefault(); redo(); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }); // eslint-disable-line react-hooks/exhaustive-deps
  const base = (doc.name.trim() || "scan").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "scan";

  async function add(files: FileList | null) {
    if (!files?.length) return; setErr(""); setNote(""); const made: Pg[] = [];
    for (let n = 0; n < files.length; n++) {
      const f = files[n]; setBusy(`Preparing page ${n + 1} of ${files.length}…`);
      try {
        if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) { setBusy(`Opening ${f.name}…`); for (const raw of await renderPdf(f, 1500)) made.push(mk(raw, "original", NO_TRIM)); continue; }
        if (/\.docx$/i.test(f.name)) { setBusy(`Opening ${f.name}…`); for (const raw of await docxPages(f)) made.push(mk(raw, "original", NO_TRIM)); continue; }
        if (/\.xlsx$/i.test(f.name)) { setBusy(`Opening ${f.name}…`); for (const raw of await xlsxPages(f)) made.push(mk(raw, "original", NO_TRIM)); continue; }
        if (/\.(doc|xls|ppt|pptx)$/i.test(f.name)) { setErr(`"${f.name}" is an old Word, Excel or PowerPoint file. Save it again as .docx or .xlsx (or as a PDF), then pick it.`); continue; }
        const raw = await loadScaled(f); made.push(mk(raw, defFilter, auto ? autoTrim(raw) : NO_TRIM));
      } catch (e) { setErr(/Word|Excel/.test((e as Error).message) ? (e as Error).message : `"${f.name}" could not be opened. Use a photo, a JPG/PNG file, a PDF, or a .docx or .xlsx file.`); }
    }
    if (made.length) { push(); setDoc((d) => ({ ...d, pages: [...d.pages, ...made] })); setPgId(made[0].id); }
    setBusy(""); if (fileRef.current) fileRef.current.value = ""; if (camRef.current) camRef.current.value = "";
  }
  type Up = { rot?: number; filter?: Filter; trim?: Trim; bright?: number; quad?: Quad | null; marks?: Mark[] };
  const apply = (x: Pg, up: Up): Pg => { const rot = up.rot ?? x.rot; const filter = up.filter ?? x.filter; const bright = up.bright ?? x.bright; const reset = up.rot !== undefined; const trim = up.trim ?? (reset ? NO_TRIM : x.trim); const quad = up.quad !== undefined ? up.quad : up.trim ? null : reset ? null : x.quad; const marks = up.marks ?? x.marks; return { ...x, rot, filter, trim, bright, quad, marks, ...render(x.raw, rot, filter, trim, bright, quad, marks) }; };
  function change(id: string, up: Up) { push(); setBusy("Updating…"); setTimeout(() => { setDoc((d) => ({ ...d, pages: d.pages.map((x) => (x.id === id ? apply(x, up) : x)) })); setBusy(""); }, 20); }
  const allPages = (fn: (p: Pg) => Up) => { push(); setBusy("Updating all pages…"); setTimeout(() => { setDoc((d) => ({ ...d, pages: d.pages.map((x) => apply(x, fn(x))) })); setBusy(""); }, 20); };
  const move = (id: string, d: number) => { push(); setDoc((x) => { const i = x.pages.findIndex((p) => p.id === id), j = i + d; if (i < 0 || j < 0 || j >= x.pages.length) return x; const c = [...x.pages]; [c[i], c[j]] = [c[j], c[i]]; return { ...x, pages: c }; }); };
  const dropOn = (target: string) => { const from = dragPg.current; dragPg.current = null; if (!from || from === target) return; push(); setDoc((x) => { const c = [...x.pages]; const a = c.findIndex((p) => p.id === from), b = c.findIndex((p) => p.id === target); if (a < 0 || b < 0) return x; const [m] = c.splice(a, 1); c.splice(b, 0, m); return { ...x, pages: c }; }); };
  /** An ID or card has two sides: this page and the next one go on one sheet, one above the other. */
  function sheet2() { if (!page || pi >= pages.length - 1) return; push(); const nx = pages[pi + 1]; const raw = twoSides(page.canvas, nx.canvas); const n = mk(raw, "original", NO_TRIM); setDoc((d) => ({ ...d, pages: d.pages.flatMap((x) => (x.id === page.id ? [n] : x.id === nx.id ? [] : [x])) })); setPgId(n.id); setNote("Both sides are now on one page."); }
  const remove = (id: string) => { push(); setDoc((x) => ({ ...x, pages: x.pages.filter((p) => p.id !== id) })); setPgId(null); setCropOn(false); };

  // ---- PDFs on the shelf: new, open from My files, join ----
  const newDoc = () => { push(); setDocs((l) => [...l, { id: uid(), name: `Scan ${l.length + 1}`, pages: [] }]); setCur(docs.length); setPgId(null); setTicked({}); };
  const removeDoc = (id: string) => { if (!confirm("Take this PDF away from the shelf? You can bring it back with Undo.")) return; push(); setDocs((l) => (l.length > 1 ? l.filter((d) => d.id !== id) : [{ id: uid(), name: "My scan", pages: [] }])); setCur(0); setPgId(null); setTicked({}); };
  function join(ids: string[], into?: string) {
    const list = docs.filter((d) => ids.includes(d.id)); if (list.length < 2) { setErr("Tick two or more PDFs on the shelf, then join them."); return; }
    push(); const first = into ? list.find((d) => d.id === into) || list[0] : list[0]; const ordered = [first, ...list.filter((d) => d !== first)];
    const merged: Doc = { id: first.id, name: first.name, pages: ordered.flatMap((d) => d.pages) };
    setDocs((l) => l.filter((d) => !ids.includes(d.id) || d.id === first.id).map((d) => (d.id === first.id ? merged : d)));
    setCur(Math.max(0, docs.filter((d) => !ids.includes(d.id) || d.id === first.id).findIndex((d) => d.id === first.id))); setTicked({}); setNote(`Joined ${list.length} PDFs into “${merged.name}”: ${merged.pages.length} pages.`); setErr(""); setPgId(null);
  }

  // ---- convert: read every page with the helper, then make Word, Excel, text, or open it in the typing page ----
  async function readAll(): Promise<{ title: string; pages: Read["blocks"][]; blocks: Read["blocks"]; how: string } | null> {
    if (!pages.length) { setErr("Add at least one page first."); return null; } setErr("");
    if (done && done.sig === sigOf() && done.pages.some((p) => p.length)) return { title: done.title, pages: done.pages, blocks: done.pages.flat(), how: done.how };
    setOutLang(lang === "Same as I speak" ? "English" : lang);
    const pgs: Read["blocks"][] = []; let title = ""; let how = "helper";
    try {
      for (let i = 0; i < pages.length; i++) {
        setReading(`Reading page ${i + 1} of ${pages.length}…`); const m = cache.current.get(pages[i].canvas) || {}; let r = m[lang];
        if (!r) { r = await transcribePage(pages[i].canvas, lang); m[lang] = r; cache.current.set(pages[i].canvas, m); }
        if (r.how === "offline") how = "offline"; if (!title && r.title) title = r.title; pgs.push(r.blocks);
      }
    } catch (e) { setErr((e as Error).message || "Could not read the pages"); setReading(""); return null; }
    setReading(""); const blocks = pgs.flat(); const out = { title: title || doc.name, pages: pgs, blocks, how }; setDone({ title: out.title, pages: pgs, how, sig: sigOf() }); prevDone.current = [];
    if (!blocks.length) setNote("I could not find any writing on these pages."); else if (how === "offline") setNote("The page reader is busy, so I used the offline reader. Typed pages come out well; handwriting may need checking."); else setNote(`Read ${pages.length} page${pages.length === 1 ? "" : "s"}. Check the words before you use them.`);
    return out;
  }
  async function askChange() {
    if (!done || !ask.trim()) { setErr("Say or type what you want changed first."); return; } setErr(""); setAsking(true);
    try { const np = await editPages(done.pages, ask.trim()); prevDone.current.push(done.pages); setDone({ ...done, pages: np }); setNote("Changed. Check it below, then make your Word file, PDF or open it in the typing page."); setAsk(""); }
    catch (e) { setErr((e as Error).message || "Could not change it"); } finally { setAsking(false); }
  }
  async function toWord() { const r = await readAll(); if (r?.blocks.length) { download(await blocksDocx(r.pages, r.title), `${base}.docx`); } }
  async function toExcel() { const r = await readAll(); if (!r?.blocks.length) return; const f = tablesXlsx(r.blocks, r.title); if (!f.length) { setErr("I found no table or list to put in Excel on these pages."); return; } if (f.length === 1) download(f[0].blob, f[0].name); else { download(makeZip(await Promise.all(f.map(async (x) => ({ name: x.name, data: new Uint8Array(await x.blob.arrayBuffer()) })))), `${base}-excel.zip`); } }
  async function toText() { await readAll(); }
  async function toTyping() { const r = await readAll(); if (!r?.blocks.length) return; try { sessionStorage.setItem("officials_import_pages", JSON.stringify(r.pages.filter((p) => p.length).map((p) => blocksHtml(p)))); } catch { setErr("This is too long to carry across. Download it as Word instead."); return; } location.href = "/docs/write?from=scan"; }
  async function toStudio() { const r = await readAll(); if (!r?.blocks.length) return; try { sessionStorage.setItem("officials_import_text", blocksText(r.blocks)); } catch { /* fine */ } location.href = "/studio/editor?space=personal&tpl=letterhead"; }
  const items = (): PackItem[] => pages.map((p) => ({ kind: "page" as const, id: p.id, canvas: p.canvas, words: wordsCache.current.get(p.canvas) }));
  const opts = (): PackOpts => ({ title: doc.name || "Scan", subtitle: "", cover: "none", numbers: false, contents: false, paper: "white", accent: "#0f6b56", maxMB: limit, password: pw.trim() || undefined });
  const need = () => { if (!pages.length) { setErr("Add at least one page first."); return false; } setErr(""); return true; };
  async function pdfBlob() {
    if (searchable) { for (let i = 0; i < pages.length; i++) { if (wordsCache.current.has(pages[i].canvas)) continue; setBusy(`Making the PDF searchable: page ${i + 1} of ${pages.length}…`); try { wordsCache.current.set(pages[i].canvas, await readWords(pages[i].canvas)); } catch { wordsCache.current.set(pages[i].canvas, []); } } }
    return buildFitted(items(), opts());
  }
  async function doPdf() { if (!need()) return; setBusy("Making your PDF…"); try { const b = await pdfBlob(); download(b.blob, `${base}.pdf`); setNote(b.fits ? `Done: ${b.pages} pages, ${(b.blob.size / 1e6).toFixed(2)} MB.` : `The PDF is ${(b.blob.size / 1e6).toFixed(2)} MB, over your size limit. Take a few pages out or choose a bigger limit.`); } catch (e) { setErr((e as Error).message || "Could not make the PDF"); } finally { setBusy(""); } }
  async function doJpeg() { if (!need() || !page) return; download(await (await fetch(toJpeg(page.canvas, 2000, 0.9))).blob(), `${base}-page-${pi + 1}.jpg`); setNote(`Page ${pi + 1} saved as a picture.`); }
  async function doZip() { if (!need()) return; setBusy("Packing pictures…"); try { download(makeZip(pages.map((p, n) => ({ name: `${String(n + 1).padStart(2, "0")}.jpg`, data: dataUrlBytes(toJpeg(p.canvas, 2000, 0.88)) }))), `${base}-pictures.zip`); setNote(`Done: ${pages.length} pictures in one ZIP.`); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); } }
  const [shareOpen, setShareOpen] = useState(false);
  function doShare() { if (!need()) return; setShareOpen(true); }
  const shareOptions = (): ShareOption[] => {
    const o: ShareOption[] = [{ id: "pdf", label: "PDF", hint: `All ${pages.length} page${pages.length === 1 ? "" : "s"} in one file`, make: async () => ({ blob: (await pdfBlob()).blob, name: `${base}.pdf` }) }];
    if (page) { o.push({ id: "jpg", label: "Picture (JPEG)", hint: `Page ${pi + 1} only`, make: async () => ({ blob: await (await fetch(toJpeg(page.canvas, 2000, 0.9))).blob(), name: `${base}-page-${pi + 1}.jpg` }) });
      o.push({ id: "png", label: "Picture (PNG)", hint: `Page ${pi + 1} only, sharpest`, make: async () => ({ blob: await new Promise<Blob>((res, rej) => page.canvas.toBlob((x) => (x ? res(x) : rej(new Error("Could not make the picture"))), "image/png")), name: `${base}-page-${pi + 1}.png` }) }); }
    if (pages.length > 1) o.push({ id: "zip", label: "All pages as pictures (ZIP)", make: async () => ({ blob: makeZip(pages.map((p, n) => ({ name: `${String(n + 1).padStart(2, "0")}.jpg`, data: dataUrlBytes(toJpeg(p.canvas, 2000, 0.88)) }))), name: `${base}-pictures.zip` }) });
    o.push({ id: "docx", label: "Word (.docx)", hint: "I read the text from the pages first", make: async () => { const r = await readAll(); if (!r?.blocks.length) throw new Error("I could not read any text on these pages."); return { blob: await blocksDocx(r.pages, r.title), name: `${base}.docx` }; } });
    o.push({ id: "xlsx", label: "Excel (.xlsx)", hint: "Tables and lists found on the pages", make: async () => { const r = await readAll(); if (!r?.blocks.length) throw new Error("I could not read any text on these pages."); const f = tablesXlsx(r.blocks, r.title); if (!f.length) throw new Error("I found no table or list to put in Excel on these pages."); if (f.length === 1) return { blob: f[0].blob, name: f[0].name }; return { blob: makeZip(await Promise.all(f.map(async (x) => ({ name: x.name, data: new Uint8Array(await x.blob.arrayBuffer()) })))), name: `${base}-excel.zip` }; } });
    o.push({ id: "txt", label: "Plain text (.txt)", make: async () => { const r = await readAll(); if (!r?.blocks.length) throw new Error("I could not read any text on these pages."); return { blob: new Blob([blocksText(r.blocks)], { type: "text/plain" }), name: `${base}.txt` }; } });
    return o;
  }
  function doPrint() {
    if (!need()) return; const w = window.open("", "_blank"); if (!w) { setErr("Your browser stopped the print window. Allow pop-ups, or download the PDF and print it."); return; }
    w.document.write(`<html><head><title>${doc.name}</title><style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:100%;page-break-after:always;max-height:100vh;object-fit:contain}</style></head><body>${pages.map((p) => `<img src="${toJpeg(p.canvas, 1700, 0.85)}">`).join("")}</body></html>`); w.document.close(); setTimeout(() => { w.focus(); w.print(); }, 400);
  }
  async function doSave() { if (!need()) return; setBusy("Saving in My files…"); try { const b = await pdfBlob(); await addScanFile(doc.name.trim() || "Scanned document", b.pages, b.blob); setNote(`Saved in My files: ${b.pages} pages, ${(b.blob.size / 1e6).toFixed(2)} MB. You can find it again on the Files page.`); } catch (e) { setErr((e as Error).message || "Could not save"); } finally { setBusy(""); } }
  async function openSaved() { setSaved(await listScanFiles()); }
  async function takeSaved(s: ScanFile) { setBusy(`Opening ${s.name}…`); setSaved(null); try { const cs = await renderPdf(s.pdf, 1500); push(); const d: Doc = { id: uid(), name: s.name, pages: cs.map((raw) => mk(raw, "original", NO_TRIM)) }; setDocs((l) => [...l, d]); setCur(docs.length); setPgId(null); } catch (e) { setErr((e as Error).message || "Could not open that PDF"); } finally { setBusy(""); } }

  // ---- crop by hand: four corners that you can put anywhere, so a page photographed at an angle comes out straight ----
  function startCrop() { if (!page) return; setBox(page.quad ? page.quad.map((c) => [...c] as [number, number]) : quadOfTrim(page.trim.l || page.trim.t || page.trim.r || page.trim.b ? page.trim : { l: 4, t: 4, r: 4, b: 4 })); setCropOn(true); }
  function dragH(i: number, e: React.PointerEvent) {
    e.preventDefault(); const el = e.currentTarget as HTMLElement; try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } const r = imgBox.current!.getBoundingClientRect(); const start = box.map((c) => [...c] as [number, number]);
    const mv = (m: PointerEvent) => { const x = Math.max(0, Math.min(100, start[i][0] + ((m.clientX - e.clientX) / r.width) * 100)), y = Math.max(0, Math.min(100, start[i][1] + ((m.clientY - e.clientY) / r.height) * 100)); setBox(start.map((c, k) => (k === i ? [x, y] : c)) as Quad); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  }
  const edited = !!page && (page.rot !== page.init.rot || page.filter !== page.init.filter || page.bright !== page.init.bright || JSON.stringify(page.trim) !== JSON.stringify(page.init.trim) || JSON.stringify(page.quad) !== JSON.stringify(page.init.quad) || page.marks.length !== page.init.marks.length);
  const rotated = page ? toJpeg(rotate(page.raw, page.rot), 1100, 0.8) : "";

  // ---- paper off a stamp, signature or logo ----
  async function cleanMine() {
    if (!page) return; setBusy("Taking the paper away…"); setMineOut("");
    try { const blob: Blob = await new Promise((res, rej) => page.canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not read the page"))), "image/jpeg", 0.92)); setMineOut(await removePaper(new File([blob], "page.jpg", { type: "image/jpeg" }))); }
    catch (e) { setErr((e as Error).message || "Could not take the paper away"); } finally { setBusy(""); }
  }
  function openSign() { setMineList(readKeepers()); setSignTab("pen"); setStrokes([]); setPlacing(null); setCropOn(false); setSign(true); }
  const CW = 1000; const CH = () => Math.round((CW * (page?.canvas.height || 1400)) / (page?.canvas.width || 1000));
  function paint() { const c = cvs.current; if (!c) return; const g = c.getContext("2d")!; g.clearRect(0, 0, c.width, c.height); g.strokeStyle = penCol; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = penW * 2;
    for (const st of strokes) { g.beginPath(); st.forEach(([x, y], i) => (i ? g.lineTo(x * c.width, y * c.height) : g.moveTo(x * c.width, y * c.height))); if (st.length === 1) g.lineTo(st[0][0] * c.width + 0.1, st[0][1] * c.height); g.stroke(); } }
  useEffect(() => { if (sign && signTab === "pen") paint(); }); // eslint-disable-line react-hooks/exhaustive-deps
  const pt = (e: React.PointerEvent): [number, number] => { const r = cvs.current!.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
  async function addMark(src: string, x: number, y: number, w: number) { if (!page) return; await loadMark(src); const m: Mark = { id: uid(), src, x, y, w }; change(page.id, { marks: [...page.marks, m] }); }
  async function addWriting() {
    if (!page || !strokes.length) return; const W = page.canvas.width, H = page.canvas.height, k = W / CW; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d")!; g.strokeStyle = penCol; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = penW * 2 * k;
    for (const st of strokes) { g.beginPath(); st.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H))); if (st.length === 1) g.lineTo(st[0][0] * W + 0.1, st[0][1] * H); g.stroke(); }
    const xs = strokes.flat().map((p) => p[0]), ys = strokes.flat().map((p) => p[1]); const pad = Math.ceil(penW * k * 2); const x0 = Math.max(0, Math.floor(Math.min(...xs) * W - pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) * H - pad)), x1 = Math.min(W, Math.ceil(Math.max(...xs) * W + pad)), y1 = Math.min(H, Math.ceil(Math.max(...ys) * H + pad));
    const o = document.createElement("canvas"); o.width = Math.max(10, x1 - x0); o.height = Math.max(10, y1 - y0); o.getContext("2d")!.drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); const src = o.toDataURL("image/png"); await loadMark(src);
    if (keepSig) keep("signature", { src, w: o.width, h: o.height });
    // the writing now floats over the page as one piece: move it and resize it, then tap "Put it here"
    setPlacing({ src, x: (x0 / W) * 100, y: (y0 / H) * 100, w: Math.max(6, ((x1 - x0) / W) * 100) }); setSignTab("placed"); setStrokes([]); setNote(keepSig ? "Drag it where it should go, make it bigger or smaller, then tap Put it here. It is also kept as my signature." : "Drag it where it should go, make it bigger or smaller, then tap Put it here.");
  }
  async function pickPicture(f: File | undefined) { if (!f) return; const r = new FileReader(); r.onload = () => { const src = String(r.result); void loadMark(src).then(() => { setPlacing({ src, x: 55, y: 70, w: 30 }); setSignTab("placed"); }); }; r.readAsDataURL(f); }
  function moveAgain(m: Mark) { if (!page) return; change(page.id, { marks: page.marks.filter((x) => x.id !== m.id) }); setMineList(readKeepers()); setStrokes([]); setCropOn(false); setSign(true); setPlacing({ src: m.src, x: m.x, y: m.y, w: m.w }); setSignTab("placed"); }
  function growPlace(e: React.PointerEvent) { if (!placing || !signBox.current) return; e.preventDefault(); e.stopPropagation(); try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* fine */ } const r = signBox.current.getBoundingClientRect(); const st = { ...placing }; const mv = (m: PointerEvent) => setPlacing({ ...st, w: Math.max(5, Math.min(100 - st.x, st.w + ((m.clientX - e.clientX) / r.width) * 100)) }); const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); }
  async function putIt() { if (!placing) return; await addMark(placing.src, placing.x, placing.y, placing.w); setPlacing(null); setSign(false); setNote("Put on the page. Use Undo if you want it off."); }
  function startPlace(src: string) { setPlacing({ src, x: 58, y: 76, w: 30 }); }
  function dragPlace(e: React.PointerEvent) { if (!placing || !signBox.current) return; e.preventDefault(); const el = e.currentTarget as HTMLElement; try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } const r = signBox.current.getBoundingClientRect(); const st = { ...placing }; const mv = (m: PointerEvent) => setPlacing({ ...st, x: Math.max(0, Math.min(100 - st.w, st.x + ((m.clientX - e.clientX) / r.width) * 100)), y: Math.max(0, Math.min(98, st.y + ((m.clientY - e.clientY) / r.height) * 100)) }); const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); }
  async function read() { if (!page) return; setOcr(null); setOcrBusy("Loading the reader (first time only)…"); try { const r = await readText(page.canvas, (x) => setOcrBusy(`Reading… ${Math.round(x * 100)}%`)); setOcr({ text: r.text, conf: r.confidence }); } catch (e) { setErr((e as Error).message || "Could not read the text"); } finally { setOcrBusy(""); } }
  const tickedIds = docs.filter((d) => ticked[d.id]).map((d) => d.id);

  return (
    <div style={{ display: "grid", gap: ".7rem" }}>
      <style>{CSS}</style>
      {!embedded && <h1>Scan documents</h1>}
      <p className="muted" style={{ margin: 0 }}>{signFirst ? "Attach or snap the document, a PDF, a Word or Excel file or pictures. Open a page, tap “Sign or write on this page”, sign with your pen or your saved signature and stamp, then share, print or save it." : convert ? "Snap or attach a page, a PDF or pictures. Then turn it into Word, Excel, text, a typed document or a PDF." : "Snap or pick your papers. I trim and clean them. Then save, share or print one PDF. Everything happens on this device."}</p>

      {draft && <section className="card" role="status" aria-label="Unfinished scans" style={{ padding: ".6rem", display: "grid", gap: ".4rem", borderColor: "#0f6b56" }}>
        <b>You have scans you did not finish</b>
        <span className="muted">{draft.docs.reduce((n, d) => n + d.pages.length, 0)} page{draft.docs.reduce((n, d) => n + d.pages.length, 0) === 1 ? "" : "s"} in {draft.docs.filter((d) => d.pages.length).length} PDF{draft.docs.filter((d) => d.pages.length).length === 1 ? "" : "s"}, kept on this device.</span>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt sm" onClick={() => void resume()} style={{ margin: 0 }}>Continue where I stopped</button><button type="button" className="bt ghost sm" onClick={() => { void clearDraft(); setDraft(null); }} style={{ margin: 0 }}>Start fresh</button></div>
      </section>}
      {!convert && <section className="card" aria-label="My PDFs" style={{ padding: ".6rem" }}>
        <b>My PDFs</b> <span className="muted">Tap one to work on it. Tick two or more to join them into one.</span>
        <div className="sc-strip" role="list" style={{ marginTop: ".3rem" }}>
          {docs.map((d, i) => <div key={d.id} role="listitem" className={"sc-doc" + (over === d.id ? " over" : "")} aria-current={i === cur} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", d.id); dragPg.current = "doc:" + d.id; }} onDragOver={(e) => { e.preventDefault(); setOver(d.id); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); setOver(null); const f = dragPg.current; dragPg.current = null; if (f?.startsWith("doc:") && f.slice(4) !== d.id) join([f.slice(4), d.id], d.id); }}>
            <label style={{ display: "flex", gap: ".25rem", alignItems: "center", margin: 0, justifyContent: "center" }}><input type="checkbox" style={{ width: 18, height: 18 }} aria-label={`Tick ${d.name} to join`} checked={!!ticked[d.id]} onChange={(e) => setTicked({ ...ticked, [d.id]: e.target.checked })} /></label>
            <button type="button" aria-label={`Open ${d.name}`} onClick={() => { setCur(i); setPgId(null); setCropOn(false); }} style={{ border: 0, background: "none", padding: 0, width: "100%" }}>{d.pages[0] ? <img src={d.pages[0].thumb} alt="" /> : <div style={{ height: 70, display: "grid", placeItems: "center", background: "#f3f6f4", borderRadius: 4 }}>empty</div>}<br /><b>{d.name}</b><br /><span className="muted">{d.pages.length} page{d.pages.length === 1 ? "" : "s"}</span></button>
          </div>)}
        </div>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", marginTop: ".4rem" }}>
          <button type="button" className="bt ghost sm" onClick={newDoc} style={{ margin: 0 }}>＋ New PDF</button>
          <button type="button" className="bt ghost sm" onClick={() => void openSaved()} style={{ margin: 0 }}>📂 Open one from My files</button>
          <button type="button" className="bt sm" disabled={tickedIds.length < 2} onClick={() => join(tickedIds)} style={{ margin: 0 }}>🔗 Join the ticked PDFs ({tickedIds.length})</button>
          {docs.length > 1 && <button type="button" className="bt ghost sm" onClick={() => removeDoc(doc.id)} style={{ margin: 0 }}>🗑 Remove this PDF</button>}
        </div>
        <p className="muted" style={{ margin: ".3rem 0 0", fontSize: ".85rem" }}>On a computer you can also drag one PDF onto another to join them.</p>
      </section>}

      <section className="card" style={{ padding: ".6rem", display: "grid", gap: ".5rem" }}>
        <label style={{ margin: 0 }}>Name of this PDF<input aria-label="Name of this PDF" value={doc.name} maxLength={60} onChange={(e) => setDoc((d) => ({ ...d, name: e.target.value }))} /></label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem" }}>
          <button type="button" className="bt" onClick={() => setCam(true)} style={{ margin: 0 }} aria-label="Open the camera">📷 Snap {many ? "pages" : "a page"}</button>
          <span role="group" aria-label="How many pages" style={{ display: "inline-flex", gap: 0 }}>
            <button type="button" aria-pressed={!many} className={!many ? "bt sm" : "bt ghost sm"} onClick={() => setMany(false)} style={{ margin: 0, borderRadius: "8px 0 0 8px" }}>One page</button>
            <button type="button" aria-pressed={many} className={many ? "bt sm" : "bt ghost sm"} onClick={() => setMany(true)} style={{ margin: 0, borderRadius: "0 8px 8px 0" }}>Many pages</button>
          </span>
          <label className="bt ghost" style={{ cursor: "pointer", margin: 0 }} title="Photos, PDFs, Word (.docx) or Excel (.xlsx) files">🖼 Pick pictures or a PDF<input ref={fileRef} type="file" accept="image/*,application/pdf,.pdf,.docx,.xlsx,.doc,.xls" multiple hidden onChange={(e) => add(e.target.files)} aria-label="Pick pictures or a PDF" /></label>
        </div>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={auto} onChange={(e) => setAuto(e.target.checked)} />Cut the edges by itself</label>
          <label style={{ margin: 0 }}>Make new pages<select aria-label="Make new pages" value={defFilter} onChange={(e) => setDefFilter(e.target.value as Filter)}>{FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
        </div>
        {busy && <p className="muted" role="status" style={{ margin: 0 }}>{busy}</p>}
        {err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}
        {note && <p role="status" style={{ margin: 0 }}>{note}</p>}
      </section>

      {pages.length === 0 ? <p className="muted" style={{ textAlign: "center" }}>No pages in “{doc.name}” yet. Snap a page or pick pictures or a PDF above.</p> :
        <section className={"sc-lay has"} aria-label="Pages">
          <div className="sc-strip" role="list" aria-label="Pages in this PDF">
            {pages.map((p, i) => <button key={p.id} type="button" className="sc-th" aria-current={p === page} aria-label={`Page ${i + 1}`} draggable onDragStart={() => { dragPg.current = p.id; }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); dropOn(p.id); }} onClick={() => { setPgId(p.id); setCropOn(false); }}><img src={p.thumb} alt="" /><b>{i + 1}</b></button>)}
          </div>
          {page && <div style={{ display: "grid", gap: ".5rem", minWidth: 0 }}>
            {!sign && <div style={{ display: "grid", gap: ".4rem" }}>
              <button type="button" className="bt" onClick={openSign} style={{ margin: 0 }}>✍ Sign or write on this page</button>
              {page.marks.length > 0 && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}><span className="muted">On this page:</span>{page.marks.map((m, i) => <button key={m.id} type="button" className="bt ghost sm" aria-label={`Take off what I added, number ${i + 1}`} onClick={() => change(page.id, { marks: page.marks.filter((x) => x.id !== m.id) })} style={{ margin: 0 }}>🗑 Take off {i + 1}</button>)}{page.marks.map((m, i) => <button key={m.id + "m"} type="button" className="bt ghost sm" aria-label={`Move or resize what I added, number ${i + 1}`} onClick={() => moveAgain(m)} style={{ margin: 0 }}>✋ Move or resize {i + 1}</button>)}</div>}
            </div>}
            {sign && <div className="card" role="group" aria-label="Sign or write on this page" style={{ padding: ".6rem", display: "grid", gap: ".5rem" }}>
              <b>Sign or write on this page</b>
              <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }}>
                <button type="button" className={signTab === "pen" ? "bt sm" : "bt ghost sm"} aria-pressed={signTab === "pen"} onClick={() => { setSignTab("pen"); setPlacing(null); }} style={{ margin: 0 }}>✍ Write with a pen</button>
                {["signature", "stamp", "logo"].filter((k) => mineList[k]?.src).map((k) => <button key={k} type="button" className={signTab === k ? "bt sm" : "bt ghost sm"} aria-pressed={signTab === "placed" && placing?.src === mineList[k].src} onClick={() => { setSignTab("placed"); startPlace(mineList[k].src); }} style={{ margin: 0 }}>Use my {KEEP_NAME[k]}</button>)}
                <label className="bt ghost sm" style={{ margin: 0, cursor: "pointer" }}>🖼 A picture from my device<input type="file" accept="image/*" aria-label="Pick a picture to put on the page" style={{ display: "none" }} onChange={(e) => { void pickPicture(e.target.files?.[0]); e.target.value = ""; }} /></label>
              </div>
              {signTab === "pen" ? <>
                <p className="muted" style={{ margin: 0, fontSize: ".9rem" }}>Write on the page above with your finger or a stylus. It goes exactly where you write.</p>
                <div style={{ display: "flex", gap: ".4rem", alignItems: "center", flexWrap: "wrap" }}>
                  {[["#0b2a8a", "Blue"], ["#111111", "Black"], ["#b3261e", "Red"]].map(([c, n]) => <button key={c} type="button" aria-label={`${n} pen`} aria-pressed={penCol === c} onClick={() => setPenCol(c)} style={{ width: 34, height: 34, borderRadius: "50%", background: c, border: penCol === c ? "4px solid #0f6b56" : "2px solid #fff", boxShadow: "0 0 0 1px #888", margin: 0, padding: 0 }} />)}
                  <label style={{ margin: 0, flex: "1 1 120px" }}>Thickness {penW}<input type="range" aria-label="Pen thickness" min={2} max={14} value={penW} onChange={(e) => setPenW(Number(e.target.value))} /></label>
                </div>
                <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={keepSig} onChange={(e) => setKeepSig(e.target.checked)} />Also keep what I wrote as my signature</label>
                <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
                  <button type="button" className="bt" disabled={!strokes.length} onClick={() => void addWriting()} style={{ margin: 0 }}>✓ Done writing, now place it</button>
                  <button type="button" className="bt ghost" disabled={!strokes.length} onClick={() => setStrokes((l) => l.slice(0, -1))} style={{ margin: 0 }}>↶ Take back a stroke</button>
                  <button type="button" className="bt ghost" disabled={!strokes.length} onClick={() => setStrokes([])} style={{ margin: 0 }}>Clear</button>
                </div></> : placing && <>
                <p className="muted" style={{ margin: 0, fontSize: ".9rem" }}>Drag it on the page to where it should go. Drag the round green corner, or use the slider, to make it bigger or smaller.</p>
                <label style={{ margin: 0 }}>Size<input type="range" aria-label="Size of what I put on the page" min={8} max={80} value={placing.w} onChange={(e) => setPlacing({ ...placing, w: Number(e.target.value), x: Math.min(placing.x, 100 - Number(e.target.value)) })} /></label>
                <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={() => void putIt()} style={{ margin: 0 }}>✓ Put it here</button><button type="button" className="bt ghost" onClick={() => { setPlacing(null); setSignTab("pen"); }} style={{ margin: 0 }}>✍ Write again</button></div></>}
              <button type="button" className="bt ghost sm" onClick={() => { setSign(false); setPlacing(null); setStrokes([]); }} style={{ margin: 0, justifySelf: "start" }}>Close without adding</button>
              {Object.keys(mineList).filter((k) => mineList[k]?.src).length === 0 && <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Tip: save your signature or stamp once in “My things I use often” and it will be offered here.</p>}
            </div>}
            <div className="sc-big">
              {sign ? <div ref={signBox} style={{ position: "relative", display: "inline-block", lineHeight: 0, touchAction: signTab === "pen" ? "none" : "auto" }}>
                  <img src={toJpeg(page.canvas, 1100, 0.8)} alt={`Page ${pi + 1} to sign`} style={{ maxWidth: "100%", maxHeight: "68vh", display: "block" }} />
                  {signTab === "pen" && <canvas ref={cvs} width={CW} height={CH()} aria-label="Write here with your finger or pen" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none", cursor: "crosshair" }}
                    onPointerDown={(e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* fine */ } drawing.current = true; setStrokes((l) => [...l, [pt(e)]]); }}
                    onPointerMove={(e) => { if (!drawing.current) return; const q = pt(e); setStrokes((l) => l.map((st, i) => (i === l.length - 1 ? [...st, q] : st))); }}
                    onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} />}
                  {signTab !== "pen" && placing && <div style={{ position: "absolute", left: `${placing.x}%`, top: `${placing.y}%`, width: `${placing.w}%`, outline: "2px dashed #0f6b56", background: "rgba(255,255,255,.15)", touchAction: "none" }}>
                    <img src={placing.src} alt="Drag me to where it should go" role="slider" aria-label="Drag to move it" draggable={false} style={{ width: "100%", display: "block", cursor: "move", touchAction: "none" }} onPointerDown={dragPlace} />
                    <span role="slider" aria-label="Drag this corner to make it bigger or smaller" tabIndex={0} onPointerDown={growPlace} style={{ position: "absolute", right: -14, bottom: -14, width: 28, height: 28, borderRadius: "50%", background: "#0f6b56", border: "3px solid #fff", touchAction: "none", cursor: "nwse-resize" }} />
                  </div>}
                </div>
              : !cropOn ? <img src={toJpeg(page.canvas, 1100, 0.8)} alt={`Page ${pi + 1} of ${pages.length}`} /> :
                <div ref={imgBox} style={{ position: "relative", display: "inline-block", lineHeight: 0, touchAction: "none" }}>
                  <img src={rotated} alt="Crop this page" style={{ maxWidth: "100%", maxHeight: "62vh", display: "block" }} />
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden="true"><path fillRule="evenodd" d={`M0 0H100V100H0Z M${box.map((c) => c.join(" ")).join(" L")} Z`} fill="rgba(0,0,0,.5)" /><polygon points={box.map((c) => c.join(",")).join(" ")} fill="none" stroke="#fff" strokeWidth="0.6" vectorEffect="non-scaling-stroke" /></svg>
                  {box.map(([x, y], i) => <span key={i} className="sc-h" role="slider" aria-label={`Crop corner ${["top left", "top right", "bottom right", "bottom left"][i]}`} aria-valuenow={Math.round(x)} style={{ left: `${x}%`, top: `${y}%` }} onPointerDown={(e) => dragH(i, e)} />)}
                </div>}
            </div>
            <p className="muted" style={{ margin: 0, textAlign: "center" }}>Page {pi + 1} of {pages.length}</p>
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }} role="group" aria-label="Undo">
              <button type="button" className="bt ghost sm" disabled={!past.current.length} onClick={undo} style={{ margin: 0 }}>↶ Undo</button>
              <button type="button" className="bt ghost sm" disabled={!future.current.length} onClick={redo} style={{ margin: 0 }}>↷ Redo</button>
              <button type="button" className="bt ghost sm" disabled={!edited} onClick={() => { if (confirm("Undo every change on this page and go back to how it was when you added it?")) change(page.id, { ...page.init }); }} style={{ margin: 0 }}>⟲ Undo all edits on this page</button>
              <button type="button" className="bt ghost sm" disabled={!past.current.length} onClick={() => { if (confirm("Undo everything you did in this scan, all pages and all PDFs, and go back to the start?")) undoAll(); }} style={{ margin: 0 }}>⟲ Undo everything</button>
            </div>
            {cropOn ? <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
              <p className="muted" style={{ margin: 0, flex: "1 1 100%" }}>Drag each round corner onto a corner of the paper. If the photo was taken at an angle, the page is straightened for you. Then tap Apply.</p>
              <button type="button" className="bt" onClick={() => { change(page.id, { quad: box, trim: NO_TRIM }); setCropOn(false); }}>✓ Apply the crop</button>
              <button type="button" className="bt ghost" onClick={() => setBox(quadOfTrim(autoTrim(rotate(page.raw, page.rot))))}>✨ Find the edges for me</button>
              <button type="button" className="bt ghost" onClick={() => setBox(FULL_QUAD())}>Whole page</button>
              <button type="button" className="bt ghost" onClick={() => setCropOn(false)}>Cancel</button>
            </div> : <>
              <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
                <button type="button" className="bt sm" onClick={startCrop} style={{ margin: 0 }}>✂ Crop</button>
                <button type="button" className="bt ghost sm" onClick={() => change(page.id, { trim: autoTrim(rotate(page.raw, page.rot)) })} style={{ margin: 0 }}>✨ Auto-crop</button>
                <button type="button" className="bt ghost sm" onClick={() => change(page.id, { rot: page.rot + 3 })} style={{ margin: 0 }}>↺ Turn left</button>
                <button type="button" className="bt ghost sm" onClick={() => change(page.id, { rot: page.rot + 1 })} style={{ margin: 0 }}>↻ Turn right</button>
                <button type="button" className="bt ghost sm" disabled={pi === 0} onClick={() => move(page.id, -1)} style={{ margin: 0 }}>◀ Move earlier</button>
                <button type="button" className="bt ghost sm" disabled={pi === pages.length - 1} onClick={() => move(page.id, 1)} style={{ margin: 0 }}>Move later ▶</button>
                <button type="button" className="bt ghost sm" disabled={pi >= pages.length - 1} onClick={() => sheet2()} style={{ margin: 0 }}>🪪 Front and back on one page</button>
                <button type="button" className="bt ghost sm" onClick={() => remove(page.id)} style={{ margin: 0 }}>🗑 Delete this page</button>
              </div>
              <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }} role="group" aria-label="Look of this page">{FILTERS.map((f) => <button key={f.id} type="button" className={page.filter === f.id ? "bt sm" : "bt ghost sm"} aria-pressed={page.filter === f.id} onClick={() => change(page.id, { filter: f.id })} style={{ margin: 0 }}>{f.label}</button>)}</div>
              <label style={{ margin: 0 }}>Brightness {page.bright > 0 ? "+" : ""}{page.bright}<input type="range" aria-label="Brightness" min={-50} max={50} step={5} value={page.bright} onChange={(e) => change(page.id, { bright: Number(e.target.value) })} /></label>
              <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
                <button type="button" className="bt ghost sm" onClick={() => allPages((p) => ({ filter: page.filter, bright: page.bright }))} style={{ margin: 0 }}>Same look on every page</button>
                <button type="button" className="bt ghost sm" onClick={() => allPages((p) => ({ trim: autoTrim(rotate(p.raw, p.rot)) }))} style={{ margin: 0 }}>Auto-crop every page</button>
                <button type="button" className="bt ghost sm" onClick={() => change(page.id, { rot: 0, filter: "original", trim: NO_TRIM, bright: 0, quad: null })} style={{ margin: 0 }}>🖼 Plain photo (no crop, no look)</button>
              </div>
              <details><summary style={{ cursor: "pointer", minHeight: 36, display: "flex", alignItems: "center", fontWeight: 600 }}>More: take the paper off a stamp, signature or logo · read the text</summary>
                <div style={{ display: "grid", gap: ".4rem", padding: ".4rem 0" }}>
                  <p className="muted" style={{ margin: 0 }}>Scanned a stamp, signature or logo on white paper? Crop it first, then take the paper away and keep it as a picture with no background.</p>
                  <button type="button" className="bt ghost sm" onClick={() => void cleanMine()} style={{ margin: 0 }}>🧽 Take the paper off this page</button>
                  {mineOut && <div style={{ display: "grid", gap: ".4rem" }}>
                    <img src={mineOut} alt="Cleaned picture with no background" style={{ maxWidth: 220, background: "repeating-conic-gradient(#e5e5e5 0 25%,#fff 0 50%) 0 0/16px 16px", border: "1px solid #cfd9d5" }} />
                    <label style={{ margin: 0 }}>It is my<select aria-label="It is my" value={mineKind} onChange={(e) => setMineKind(e.target.value)}>{allKinds().map((k) => <option key={k} value={k}>{KEEP_NAME[k]}</option>)}</select></label>
                    <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
                      <button type="button" className="bt sm" onClick={() => { const im = new Image(); im.onload = () => { keep(mineKind, { src: mineOut, w: im.naturalWidth, h: im.naturalHeight }); setNote(`Saved as my main ${KEEP_NAME[mineKind]}. You will find it under “Attach to your document”.`); }; im.src = mineOut; }} style={{ margin: 0 }}>Save as my {KEEP_NAME[mineKind]}</button>
                      <button type="button" className="bt ghost sm" onClick={async () => download(await (await fetch(mineOut)).blob(), `${base}-no-background.png`)} style={{ margin: 0 }}>Download (PNG)</button>
                    </div></div>}
                  <button type="button" className="bt ghost sm" disabled={!!ocrBusy} onClick={() => void read()} style={{ margin: 0 }}>Read the text on this page</button>
                  {ocrBusy && <span className="muted" role="status">{ocrBusy}</span>}
                  {ocr && (ocr.text ? <><p className="muted" style={{ margin: 0 }}>{ocr.conf >= 75 ? "Looks clear." : "Not very sure. Check it before you use it."}</p><textarea aria-label="Text read from the page" rows={6} value={ocr.text} onChange={(e) => setOcr({ ...ocr, text: e.target.value })} /><button type="button" className="bt ghost sm" onClick={() => navigator.clipboard?.writeText(ocr.text)} style={{ margin: 0 }}>Copy</button></> : <p className="muted">No text found on this page.</p>)}
                </div>
              </details>
            </>}
          </div>}
        </section>}

      {pages.length > 0 && <section className="card" style={{ padding: ".6rem", display: "grid", gap: ".5rem", borderColor: "#0f6b56" }} aria-label="Convert">
        <b>Convert “{doc.name}” to another kind of file</b>
        <span className="muted" style={{ fontSize: ".9rem" }}>Word, Excel, text and the typing page need me to read the writing on the pages first. I read printed and handwritten pages, keep tables as tables, and you can ask for the result in another language.</span>
        <label style={{ margin: 0 }}>Write the result in<select aria-label="Write the result in" value={lang} onChange={(e) => setLang(e.target.value)}>{OUT_LANGS.map((l) => <option key={l} value={l}>{l === "Same as I speak" ? "The same language as the page" : l}</option>)}</select></label>
        {convert && <>
        <label style={{ margin: 0, display: "flex", gap: ".4rem", alignItems: "center" }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={searchable} onChange={(e) => setSearchable(e.target.checked)} />Make the PDF searchable (you can search and copy words from it; slower)</label>
        <label style={{ margin: 0 }}>Password for the PDF (optional)<input aria-label="Password for the PDF" type="text" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Leave empty for no password" maxLength={40} /></label>
        </>}
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" disabled={!!reading || !!busy} onClick={() => void doPdf()} style={{ margin: 0 }}>📄 PDF</button>
          <button type="button" className="bt" disabled={!!reading} onClick={() => void toWord()} style={{ margin: 0 }}>📝 Word (.docx)</button>
          <button type="button" className="bt" disabled={!!reading} onClick={() => void toExcel()} style={{ margin: 0 }}>📊 Excel (.xlsx)</button>
          <button type="button" className="bt ghost" disabled={!!reading} onClick={() => void toText()} style={{ margin: 0 }}>🔤 Just the text</button>
          <button type="button" className="bt ghost" disabled={!!reading} onClick={() => void toTyping()} style={{ margin: 0 }}>✍ Open in the typing page</button>
          <button type="button" className="bt ghost" disabled={!!reading} onClick={() => void toStudio()} style={{ margin: 0 }}>🎨 Open in Studio</button>
        </div>
        {pw.trim() && <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>The PDF will ask for the password “{pw.trim()}” when it is opened. Keep it safe: I cannot recover it.</p>}
        {reading && <p role="status" className="muted" style={{ margin: 0 }}>{reading}</p>}
        {done && done.pages.some((p) => p.length) && <div style={{ display: "grid", gap: ".4rem" }}>
          <b>What I read</b>
          <textarea aria-label="The text I read" rows={8} value={done.pages.map((p) => blocksText(p)).join("\n\n— — —\n\n")} readOnly />
          <label style={{ margin: 0 }}>Tell me what to change<textarea aria-label="Tell me what to change" rows={2} value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="For example: change Mr Bello to Mr Musa, and make the date 12 January 2027" maxLength={600} /></label>
          <VoiceBar value={ask} onChange={setAsk} showResult={false} />
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            <button type="button" className="bt sm" disabled={asking || !ask.trim()} onClick={() => void askChange()} style={{ margin: 0 }}>{asking ? "Changing…" : "✎ Make this change"}</button>
            <button type="button" className="bt ghost sm" disabled={!prevDone.current.length} onClick={() => { const b = prevDone.current.pop(); if (b && done) setDone({ ...done, pages: b }); }} style={{ margin: 0 }}>↶ Undo that change</button>
            <button type="button" className="bt ghost sm" onClick={() => { setDone(null); prevDone.current = []; }} style={{ margin: 0 }}>Read the pages again</button>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>For many changes or fine work, tap “Open in the typing page” above: it keeps the page as it was and you can edit it there like any document.</p>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt ghost sm" onClick={() => navigator.clipboard?.writeText(done.pages.map((p) => blocksText(p)).join("\n\n"))} style={{ margin: 0 }}>Copy</button><button type="button" className="bt ghost sm" onClick={() => download(new Blob([done.pages.map((p) => blocksText(p)).join("\n\n")], { type: "text/plain" }), `${base}.txt`)} style={{ margin: 0 }}>Download .txt</button></div>
        </div>}
      </section>}
      {!convert && pages.length > 0 && <section className="card" style={{ padding: ".6rem", display: "grid", gap: ".5rem" }} aria-label="Finish">
        <b>Finish “{doc.name}”</b>
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={() => setPrev(true)} style={{ margin: 0 }}>👁 Preview as PDF</button>
          <button type="button" className="bt" onClick={() => void doPdf()} disabled={!!busy} style={{ margin: 0 }}>⬇ Download PDF</button>
          <button type="button" className="bt ghost" onClick={() => void doShare()} disabled={!!busy} style={{ margin: 0 }}>↗ Share</button>
          <button type="button" className="bt ghost" onClick={doPrint} style={{ margin: 0 }}>🖨 Print</button>
          <button type="button" className="bt ghost" onClick={() => void doSave()} disabled={!!busy} style={{ margin: 0 }}>💾 Save in My files</button>
          <button type="button" className="bt ghost" onClick={() => void doJpeg()} style={{ margin: 0 }}>This page as a picture (JPEG)</button>
          <button type="button" className="bt ghost" onClick={() => void doZip()} disabled={!!busy} style={{ margin: 0 }}>All pages as pictures (ZIP)</button>
        </div>
        <label style={{ margin: 0, display: "flex", gap: ".4rem", alignItems: "center" }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={searchable} onChange={(e) => setSearchable(e.target.checked)} />Make the PDF searchable (you can search and copy words from it; slower)</label>
        <label style={{ margin: 0 }}>Password for the PDF (optional)<input aria-label="Password for the PDF" type="text" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Leave empty for no password" maxLength={40} /></label>
        <label style={{ margin: 0 }}>PDF size<select aria-label="PDF size" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{SIZES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}</select></label>
        <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Nothing is uploaded and there is no watermark. Your scans are kept on this device while you work, so you can come back to them.</p>
      </section>}

      {shareOpen && <ShareSheet title="Share" options={shareOptions()} onClose={() => setShareOpen(false)} />}
      {cam && <CameraSheet batch={many} onDone={(f) => { setCam(false); const dt = new DataTransfer(); f.forEach((x) => dt.items.add(x)); void add(dt.files); }} onClose={() => setCam(false)} />}
      {prev && <div className="sheet" role="dialog" aria-modal="true" aria-label="Preview of the PDF" style={{ zIndex: 230 }}>
        <div className="sheet-in" style={{ maxWidth: "46rem", display: "grid", gap: ".5rem", maxHeight: "94vh", overflow: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".4rem" }}><h2 style={{ margin: 0 }}>{doc.name} · {pages.length} page{pages.length === 1 ? "" : "s"}</h2><button type="button" className="bt ghost sm" aria-label="Close preview" onClick={() => setPrev(false)} style={{ margin: 0 }}>✕</button></div>
          <p className="muted" style={{ margin: 0 }}>This is how the PDF will look. Use the arrows to swap pages around.</p>
          {pages.map((p, i) => <div key={p.id} style={{ background: "#e9eeec", padding: ".4rem", borderRadius: 8 }}>
            <img src={toJpeg(p.canvas, 800, 0.75)} alt={`Page ${i + 1} in the PDF`} style={{ width: "100%", background: "#fff", boxShadow: "0 1px 5px #0003" }} />
            <div style={{ display: "flex", gap: ".4rem", alignItems: "center", justifyContent: "center", paddingTop: ".3rem" }}>
              <button type="button" className="bt ghost sm" aria-label={`Move page ${i + 1} up`} disabled={i === 0} onClick={() => move(p.id, -1)} style={{ margin: 0 }}>↑</button>
              <span>Page {i + 1} of {pages.length}</span>
              <button type="button" className="bt ghost sm" aria-label={`Move page ${i + 1} down`} disabled={i === pages.length - 1} onClick={() => move(p.id, 1)} style={{ margin: 0 }}>↓</button>
            </div></div>)}
          <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", position: "sticky", bottom: 0, background: "#fff", padding: ".4rem 0" }}>
            <button type="button" className="bt" onClick={() => void doPdf()} style={{ margin: 0 }}>⬇ Download PDF</button>
            <button type="button" className="bt ghost" onClick={() => void doShare()} style={{ margin: 0 }}>↗ Share</button>
            <button type="button" className="bt ghost" onClick={doPrint} style={{ margin: 0 }}>🖨 Print</button>
            <button type="button" className="bt ghost" onClick={() => void doSave()} style={{ margin: 0 }}>💾 Save in My files</button>
          </div>
        </div></div>}

      {saved && <div className="sheet" role="dialog" aria-modal="true" aria-label="PDFs in My files" style={{ zIndex: 230 }} onClick={(e) => e.target === e.currentTarget && setSaved(null)}>
        <div className="sheet-in" style={{ maxWidth: "36rem", display: "grid", gap: ".4rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>Open a PDF from My files</h2><button type="button" className="bt ghost sm" aria-label="Close" onClick={() => setSaved(null)} style={{ margin: 0 }}>✕</button></div>
          {saved.length === 0 ? <p className="muted">Nothing saved yet. Finish a scan and tap Save in My files.</p> : saved.map((s) => <button key={s.id} type="button" className="qs-item" style={{ textAlign: "left" }} aria-label={`Open ${s.name}`} onClick={() => void takeSaved(s)}><b>{s.name}</b><br /><span className="muted">{s.pages} pages · {(s.size / 1e6).toFixed(2)} MB</span></button>)}
        </div></div>}
    </div>
  );
}
