/** Turns the typed page (the editable area) into a real PDF: text stays text, justify and lists work, pictures sit where they were put. */
import { toJpeg } from "./scan";
import { hOf, pageOf, type Layer } from "./layers";
type Run = { t: string; b: boolean; i: boolean; u: boolean; pt: number; f: "helvetica" | "times" | "courier"; color: [number, number, number] };
type Block =
  | { k: "p"; align: "left" | "center" | "right" | "justify"; runs: Run[]; lh: number; mark?: string; indent: number; after: number }
  | { k: "img"; src: string; wmm: number; hmm: number; align: string };
export type Header = { src: string; w: number; h: number; every: boolean; top: number; dx?: number; dy?: number; left?: number; right?: number; bottom?: number } | null; // a letterhead is a whole page picture behind the text; top = where typing starts (mm)
export type WriteOpts = { header: Header; numbers: boolean; title: string; layers?: Layer[]; tops?: number[]; shift?: { x: number; y: number } }; // tops: how far down page one starts for each page of the document (a logo at the top pushes it down)

const PX_MM = 25.4 / 96, PT_MM = 25.4 / 72;
const fam = (s: string): Run["f"] => /courier|mono/i.test(s) ? "courier" : /times|georgia|serif|cambria/i.test(s) && !/sans/i.test(s) ? "times" : "helvetica";
const col = (s: string): [number, number, number] => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s); if (!m) return [20, 30, 26]; const c: [number, number, number] = [+m[1], +m[2], +m[3]]; return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] > 215 ? [20, 30, 26] : c; }; // near-white text would vanish on the white page
const clean = (s: string) => s.replace(/₦/g, "NGN ").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, " ").replace(/[^\u0000-\u00ff\u2013\u2014\u2022\u2026]/g, "?");

function runsOf(el: Node, out: Run[]) {
  if (el.nodeType === 3) { const p = (el.parentElement || document.body); const cs = getComputedStyle(p); const t = (el.textContent || "").replace(/\s+/g, " ");
    if (t) out.push({ t: clean(t), b: +cs.fontWeight >= 600 || cs.fontWeight === "bold", i: cs.fontStyle === "italic", u: (cs.textDecorationLine || "").includes("underline"), pt: parseFloat(cs.fontSize) * 0.75, f: fam(cs.fontFamily), color: col(cs.color) }); return; }
  if (el.nodeType !== 1) return; const e = el as HTMLElement; if (e.tagName === "BR") { out.push({ t: "\n", b: false, i: false, u: false, pt: 12, f: "helvetica", color: [0, 0, 0] }); return; }
  if (e.classList.contains("mvh") || e.classList.contains("ph") || e.tagName === "IMG") return;
  e.childNodes.forEach((c) => runsOf(c, out));
}
const BLOCKS = new Set(["DIV", "P", "H1", "H2", "H3", "LI", "BLOCKQUOTE", "UL", "OL"]);

export function readBlocks(root: HTMLElement, pxPerMm: number): Block[] {
  const blocks: Block[] = []; const flowW = 210 - 40;
  const push = (e: HTMLElement, mark?: string, indent = 0) => {
    const imgs = Array.from(e.querySelectorAll(":scope > img, :scope > span > img")).filter((q) => !q.closest("[data-off]")); const runs: Run[] = []; runsOf(e, runs); e.childNodes.forEach(() => {});
    const cs = getComputedStyle(e); const ta = cs.textAlign as string; const align = ta === "center" ? "center" : ta === "right" || ta === "end" ? "right" : ta === "justify" ? "justify" : "left";
    const hasText = runs.some((r) => r.t.trim() || r.t === "\n");
    if (hasText || mark) { const px = parseFloat(cs.fontSize) || 16; let lh = parseFloat(cs.lineHeight); lh = Number.isFinite(lh) ? lh / px : 1.35; blocks.push({ k: "p", align, runs, lh: Math.max(1.05, Math.min(3, lh)), mark, indent, after: e.tagName.startsWith("H") ? 3 : 1.8 }); }
    else if (!imgs.length) blocks.push({ k: "p", align: "left", runs: [{ t: "\n", b: false, i: false, u: false, pt: 12, f: "helvetica", color: [0, 0, 0] }], lh: 1.2, indent: 0, after: 0 });
    imgs.forEach((im) => { const i = im as HTMLImageElement; const wmm = Math.min(flowW, (i.getBoundingClientRect().width || 120) / pxPerMm); const hmm = wmm * ((i.naturalHeight || 1) / (i.naturalWidth || 1)); blocks.push({ k: "img", src: i.src, wmm, hmm, align: (getComputedStyle(i.parentElement as HTMLElement).textAlign as string) || "left" }); });
  };
  const walk = (parent: HTMLElement, listMark: { n: number; ordered: boolean } | null, depth: number) => {
    let loose: HTMLElement | null = null;
    const flush = () => { if (loose) { const l = loose as HTMLElement; parent.appendChild(l); try { push(l); } finally { l.remove(); } loose = null; } };
    parent.childNodes.forEach((n) => {
      if (n.nodeType === 1) {
        const e = n as HTMLElement; if (e.classList.contains("mv") || e.classList.contains("mvh") || e.classList.contains("ph") || e.dataset.off) return;
        if (e.tagName === "UL" || e.tagName === "OL") { flush(); walk(e, { n: 0, ordered: e.tagName === "OL" }, depth + 1); return; }
        if (e.tagName === "LI") { flush(); listMark && listMark.n++; push(e, listMark ? (listMark.ordered ? `${listMark.n}.` : "•") : "•", 6 * depth); return; }
        if (BLOCKS.has(e.tagName)) { flush(); if (e.querySelector(":scope > div, :scope > p, :scope > ul, :scope > ol")) walk(e, null, depth); else push(e); return; }
        if (e.tagName === "IMG") { flush(); const i = e as HTMLImageElement; const wmm = Math.min(flowW, i.getBoundingClientRect().width / pxPerMm); blocks.push({ k: "img", src: i.src, wmm, hmm: wmm * (i.naturalHeight / (i.naturalWidth || 1)), align: getComputedStyle(parent).textAlign }); return; }
      }
      if (!loose) { loose = document.createElement("div"); loose.style.cssText = "display:none"; }
      loose.appendChild(n.cloneNode(true));
    });
    flush();
  };
  walk(root, null, 0); return blocks;
}

export async function writePdf(rootIn: HTMLElement | HTMLElement[], o: WriteOpts): Promise<Blob> {
  const roots = Array.isArray(rootIn) ? rootIn : [rootIn]; const root0 = roots[0];
  const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: "a4", compress: true }); const W = 210, H = 297, MX = 20, MT = 20; const MB = o.header ? (o.header.bottom ?? (o.header.every ? 28 : 20)) : 20; const SX = o.shift?.x || 0, SY = o.shift?.y || 0; const MXL = (o.header?.left ?? MX) + SX, MXR = o.header?.right ?? MX;
  const pxPerMm = root0.getBoundingClientRect().width / W; const hdr = o.header;
  let page = 1; let y = MT + SY; let ri = 0; let first = 1; const top = () => { let t = hdr && (hdr.every || page === 1) ? Math.max(MT, hdr.top) : MT; if (page === first) t = Math.max(t, o.tops?.[ri] || 0); return t + SY; };
  const lays = (o.layers || []).filter((l) => l.on).map((l) => ({ ...l, x: Math.max(0, Math.min(l.x, W - Math.min(l.w, W))), y: Math.max(0, Math.min(l.y, H - hOf(l) - 4)) })); // a picture always stays on its sheet
  const mine = (l: Layer, z: string, sheet: number) => l.z === z && Math.floor(l.y / H) === sheet && ((l.pg ?? 0) === ri || (l.all && sheet === 0));
  const putLayer = (l: Layer, sheet: number) => doc.addImage(l.src, /png/i.test(l.src.slice(0, 20)) ? "PNG" : "JPEG", l.x, l.y - sheet * H, l.w, hOf(l), undefined, "FAST");
  const drawHeader = () => { if (hdr && (hdr.every || page === 1)) doc.addImage(hdr.src, "JPEG", hdr.dx || 0, hdr.dy || 0, W, H, undefined, "FAST"); lays.filter((l) => mine(l, "back", page - first)).forEach((l) => putLayer(l, page - first)); }; // pictures set behind the text go down first
  const newPage = () => { doc.addPage(); page++; drawHeader(); y = top(); };
  const setF = (r: Run) => { doc.setFont(r.f, r.b && r.i ? "bolditalic" : r.b ? "bold" : r.i ? "italic" : "normal"); doc.setFontSize(r.pt); };

  const layout = (b: Extract<Block, { k: "p" }>, x0: number, width: number, draw: boolean, yy: number, pageFor?: (y: number) => void): number => {
    type Tok = { w: number; text: string; r: Run; space: boolean; nl?: boolean }; const toks: Tok[] = [];
    for (const r of b.runs) { if (r.t === "\n") { toks.push({ w: 0, text: "", r, space: false, nl: true }); continue; } setF(r); r.t.split(/( )/).forEach((p) => { if (p === "") return; toks.push({ w: doc.getTextWidth(p), text: p, r, space: p === " " }); }); }
    const lines: Tok[][] = []; let cur: Tok[] = []; let cw = 0; const avail = width - b.indent;
    for (const t of toks) { if (t.nl) { lines.push(cur); cur = []; cw = 0; continue; } if (!t.space && cw + t.w > avail && cur.length) { while (cur.length && cur[cur.length - 1].space) cur.pop(); lines.push(cur); cur = []; cw = 0; } if (t.space && !cur.length) continue; cur.push(t); cw += t.w; }
    if (cur.length || !lines.length) lines.push(cur);
    let yc = yy;
    lines.forEach((ln, li) => {
      const pt = Math.max(8, ...ln.map((t) => t.r.pt), ln.length ? 0 : 12); const lineH = pt * PT_MM * b.lh;
      if (draw && pageFor) { if (y + lineH > H - MB) pageFor(y); }
      if (draw) {
        const yb = y;
        const base = yb + pt * PT_MM; const used = ln.reduce((a, t) => a + t.w, 0); const gaps = ln.filter((t) => t.space).length; const last = li === lines.length - 1;
        const extra = b.align === "justify" && !last && gaps ? (avail - used) / gaps : 0; let x = x0 + b.indent + (b.align === "center" ? (avail - used) / 2 : b.align === "right" ? avail - used : 0);
        if (b.mark && li === 0) { setF(ln[0]?.r || b.runs[0]); doc.setTextColor(...(ln[0]?.r.color || [20, 30, 26])); doc.text(b.mark, x0 + b.indent - 5, base); }
        for (const t of ln) { setF(t.r); doc.setTextColor(...t.r.color); if (!t.space) { doc.text(t.text, x, base); if (t.r.u) { doc.setDrawColor(...t.r.color); doc.setLineWidth(0.15); doc.line(x, base + 0.7, x + t.w, base + 0.7); } } x += t.w + (t.space ? extra : 0); }
        y += lineH;
      }
      yc += lineH;
    });
    return yc - yy;
  };

  for (ri = 0; ri < roots.length; ri++) {
    const root = roots[ri]; const blocks = readBlocks(root, pxPerMm);
    if (ri > 0) { doc.addPage(); } page = doc.getNumberOfPages(); first = page; drawHeader(); y = top();
    for (const b of blocks) {
    if (b.k === "img") { let w = b.wmm, h = b.hmm; if (h > H - MB - top()) { h = H - MB - top(); w = h * (b.wmm / b.hmm); } if (y + h > H - MB) newPage(); const x = b.align === "center" ? (W - w) / 2 : b.align === "right" ? W - MXR - w : MXL; doc.addImage(b.src, /png/i.test(b.src.slice(0, 20)) ? "PNG" : "JPEG", x, y, w, h, undefined, "FAST"); y += h + 2; continue; }
    layout(b, MXL, W - MXL - MXR, true, y, () => newPage()); y += b.after;
  }

  // movable items: boxes and pictures sit where they were dropped (page = how far down the paper they are)
  const paper = root.getBoundingClientRect();
  root.querySelectorAll<HTMLElement>(".mv:not([data-off])").forEach((m) => {
    const r = m.getBoundingClientRect(); const xmm = (r.left - paper.left) / pxPerMm, ymm = (r.top - paper.top) / pxPerMm; const sh = Math.max(0, Math.floor(ymm / H)); const pg = first + sh; while (doc.getNumberOfPages() < pg) { doc.addPage(); }
    doc.setPage(pg); const py = ymm - sh * H; const img = m.querySelector("img");
    if (img) { const w = r.width / pxPerMm; const h = w * ((img as HTMLImageElement).naturalHeight / ((img as HTMLImageElement).naturalWidth || 1)); doc.addImage((img as HTMLImageElement).src, /png/i.test((img as HTMLImageElement).src.slice(0, 20)) ? "PNG" : "JPEG", xmm, py, w, h, undefined, "FAST"); return; }
    const bl = readBlocks(m, pxPerMm).filter((q): q is Extract<Block, { k: "p" }> => q.k === "p"); const save = y; y = py;
    for (const q of bl) { const h = layout(q, xmm, r.width / pxPerMm, true, y, () => {}); void h; y += q.after; } y = save;
  });
  // pictures attached as layers: behind-the-text ones were drawn with each page, in-front ones go on top now
  const mineHere = lays.filter((l) => (l.pg ?? 0) === ri || l.all); const maxSheet = Math.max(0, ...mineHere.map((l) => Math.floor(l.y / H)));
  page = doc.getNumberOfPages(); while (page - first < maxSheet) { doc.addPage(); page++; drawHeader(); }
  for (let sh = 0; page - first >= sh; sh++) lays.filter((l) => mine(l, "front", sh)).forEach((l) => { doc.setPage(first + sh); putLayer(l, sh); });
  }
  const n = doc.getNumberOfPages(); if (o.numbers) for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(120, 130, 126); doc.text(`${i} / ${n}`, W / 2, H - 8, { align: "center" }); }
  return doc.output("blob");
}
export { toJpeg };
