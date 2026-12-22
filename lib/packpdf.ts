import { toJpeg } from "./scan";

export type PackItem = { kind: "heading"; id: string; text: string } | { kind: "page"; id: string; canvas: HTMLCanvasElement; words?: Word[] };
/** A word found on a page, with where it sits in the picture (pixels): lets the PDF be searched and copied from. */
export type Word = { text: string; x0: number; y0: number; x1: number; y1: number };
export type CoverStyle = "none" | "plain" | "band" | "dark" | "gold";
export type Paper = "white" | "cream" | "grey" | "tint";
export type PackOpts = { title: string; subtitle: string; cover: CoverStyle; numbers: boolean; contents: boolean; paper: Paper; accent: string; maxMB: number; password?: string };

/** From best quality to smallest. A size limit walks down this ladder until the file fits. */
const LADDER: { side: number; q: number }[] = [{ side: 1700, q: 0.88 }, { side: 1400, q: 0.78 }, { side: 1150, q: 0.68 }, { side: 950, q: 0.58 }, { side: 750, q: 0.48 }, { side: 600, q: 0.4 }];

const rgb = (hex: string): [number, number, number] => { const m = /^#?([0-9a-f]{6})$/i.exec(hex) || ["", "0f6b56"]; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (c: [number, number, number], k: number): [number, number, number] => [Math.round(255 - (255 - c[0]) * k), Math.round(255 - (255 - c[1]) * k), Math.round(255 - (255 - c[2]) * k)];

export type Built = { blob: Blob; pages: number; step: number; fits: boolean; toc: { text: string; page: number }[] };

export async function buildPackPdf(items: PackItem[], o: PackOpts, step = 0): Promise<Built> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true, ...(o.password ? { encryption: { userPassword: o.password, ownerPassword: o.password + "-owner-" + Math.random().toString(36).slice(2), userPermissions: ["print", "copy"] as ("print" | "copy")[] } } : {}) });
  const W = 210, H = 297, M = 12; const acc = rgb(o.accent);
  const paper: [number, number, number] = o.paper === "cream" ? [251, 246, 233] : o.paper === "grey" ? [241, 243, 242] : o.paper === "tint" ? mix(acc, 0.07) : [255, 255, 255];
  const hasCover = o.cover !== "none"; const imgs = items.filter((i): i is Extract<PackItem, { kind: "page" }> => i.kind === "page");

  // which heading sits above which picture page
  const caption = new Map<string, string>(); const toc: { text: string; pageIdx: number }[] = []; let pendingH: string[] = []; let pageNo = 0;
  for (const it of items) {
    if (it.kind === "heading") { if (it.text.trim()) pendingH = [it.text.trim()]; continue; }
    if (pendingH.length) { caption.set(it.id, pendingH[pendingH.length - 1]); pendingH.forEach((t) => toc.push({ text: t, pageIdx: pageNo })); pendingH = []; }
    pageNo++;
  }
  const LINES = 30; const tocPages = o.contents && toc.length ? Math.ceil(toc.length / LINES) : 0;
  const first = (hasCover ? 1 : 0) + tocPages; const total = first + imgs.length;
  const tocOut = toc.map((t) => ({ text: t.text, page: first + t.pageIdx + 1 }));

  const bg = () => { doc.setFillColor(...paper); doc.rect(0, 0, W, H, "F"); };
  const foot = (n: number) => { if (!o.numbers) return; doc.setFontSize(9); doc.setTextColor(110, 120, 116); doc.text(`${n} / ${total}`, W / 2, H - 6, { align: "center" }); };
  let started = false; const next = () => { if (started) doc.addPage(); started = true; bg(); };

  if (hasCover) {
    next();
    const date = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    if (o.cover === "dark") { doc.setFillColor(...mix(acc, 1)); doc.setFillColor(Math.round(acc[0] * 0.55), Math.round(acc[1] * 0.55), Math.round(acc[2] * 0.55)); doc.rect(0, 0, W, H, "F"); }
    if (o.cover === "band") { doc.setFillColor(...acc); doc.rect(0, 0, W, 130, "F"); doc.setFillColor(201, 154, 46); doc.rect(0, 130, W, 3, "F"); }
    if (o.cover === "gold") { doc.setDrawColor(201, 154, 46); doc.setLineWidth(1.2); doc.rect(10, 10, W - 20, H - 20); doc.setLineWidth(0.3); doc.rect(14, 14, W - 28, H - 28); }
    const light = o.cover === "dark" || o.cover === "band";
    doc.setFont("helvetica", "bold"); doc.setFontSize(30); doc.setTextColor(...(light ? ([255, 255, 255] as [number, number, number]) : acc));
    const ty = o.cover === "band" ? 70 : 120; const lines = doc.splitTextToSize(o.title || "Document pack", W - 50) as string[];
    doc.text(lines, W / 2, ty, { align: "center" });
    const afterTitle = ty + lines.length * 12 + 4;
    if (o.cover === "plain" || o.cover === "dark" || o.cover === "gold") { doc.setDrawColor(201, 154, 46); doc.setLineWidth(0.8); doc.line(W / 2 - 25, afterTitle, W / 2 + 25, afterTitle); }
    doc.setFont("helvetica", "normal"); doc.setFontSize(15);
    doc.setTextColor(...(o.cover === "dark" || o.cover === "band" ? ([235, 245, 241] as [number, number, number]) : ([70, 85, 80] as [number, number, number])));
    if (o.subtitle) doc.text(doc.splitTextToSize(o.subtitle, W - 60) as string[], W / 2, o.cover === "band" ? ty + lines.length * 12 + 12 : afterTitle + 14, { align: "center" });
    doc.setFontSize(11); doc.setTextColor(...(o.cover === "dark" ? ([200, 225, 215] as [number, number, number]) : ([110, 120, 116] as [number, number, number])));
    doc.text(date, W / 2, H - 28, { align: "center" });
  }

  for (let p = 0; p < tocPages; p++) {
    next(); doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.setTextColor(...acc); doc.text("Contents", M + 6, 30);
    doc.setDrawColor(201, 154, 46); doc.setLineWidth(0.7); doc.line(M + 6, 34, M + 40, 34);
    doc.setFont("helvetica", "normal"); doc.setFontSize(12); doc.setTextColor(30, 40, 36);
    tocOut.slice(p * LINES, (p + 1) * LINES).forEach((t, i) => {
      const y = 48 + i * 7.6; const label = t.text.length > 62 ? t.text.slice(0, 60) + "…" : t.text; const num = String(t.page);
      doc.text(label, M + 6, y); doc.text(num, W - M - 6, y, { align: "right" });
      const w1 = doc.getTextWidth(label) + M + 8, w2 = W - M - 8 - doc.getTextWidth(num);
      doc.setTextColor(170, 180, 176); for (let x = w1; x < w2; x += 2) doc.text(".", x, y); doc.setTextColor(30, 40, 36);
    });
    foot(first - tocPages + p + 1 + (hasCover ? 0 : 0));
  }

  const L = LADDER[Math.min(step, LADDER.length - 1)];
  imgs.forEach((pg, n) => {
    next(); const cap = caption.get(pg.id); const topPad = cap ? 11 : 0; const botPad = o.numbers ? 8 : 0;
    if (cap) { doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...acc); doc.text(cap, M, M + 5); }
    const boxW = W - 2 * M, boxH = H - 2 * M - topPad - botPad; const r = pg.canvas.width / pg.canvas.height;
    let w = boxW, h = boxW / r; if (h > boxH) { h = boxH; w = boxH * r; }
    doc.addImage(toJpeg(pg.canvas, L.side, L.q), "JPEG", (W - w) / 2, M + topPad + (boxH - h) / 2, w, h, undefined, "FAST");
    if (pg.words?.length) { // invisible text on top of the picture: the page looks the same but can be searched and copied
      const ox = (W - w) / 2, oy = M + topPad + (boxH - h) / 2, kx = w / pg.canvas.width, ky = h / pg.canvas.height; doc.setFont("helvetica", "normal"); doc.setTextColor(0, 0, 0);
      for (const wd of pg.words) { const t = wd.text.replace(/[^\u0020-\u00ff]/g, "?"); if (!t.trim()) continue; const hh = (wd.y1 - wd.y0) * ky; doc.setFontSize(Math.max(3, Math.min(40, (hh / 0.3528) * 0.8))); try { doc.text(t, ox + wd.x0 * kx, oy + wd.y1 * ky - hh * 0.2, { renderingMode: "invisible", baseline: "alphabetic" } as never); } catch { /* skip a word the PDF cannot hold */ } }
    }
    foot(first + n + 1);
  });
  if (!started) { bg(); doc.setFontSize(14); doc.setTextColor(110, 120, 116); doc.text("Nothing added yet", W / 2, 140, { align: "center" }); }
  const blob = doc.output("blob");
  return { blob, pages: Math.max(1, total), step: Math.min(step, LADDER.length - 1), fits: !o.maxMB || blob.size <= o.maxMB * 1_000_000, toc: tocOut };
}

/** Builds the PDF; with a size limit it tries smaller settings until the file fits (or says it could not). */
export async function buildFitted(items: PackItem[], o: PackOpts): Promise<Built> {
  let b = await buildPackPdf(items, o, o.maxMB ? 0 : 0);
  if (!o.maxMB) return b;
  for (let s = 1; !b.fits && s < LADDER.length; s++) b = await buildPackPdf(items, o, s);
  return b;
}
