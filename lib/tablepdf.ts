export type ColType = "text" | "number" | "money";
export type Col = { id: string; name: string; type: ColType; sum?: boolean; narrow?: boolean };
export type TStyle = "solid" | "stripes" | "grid" | "light" | "plain";
export const TSTYLES: [TStyle, string][] = [["solid", "Colour heading"], ["stripes", "Striped rows"], ["grid", "Boxed lines"], ["light", "Light heading"], ["plain", "Plain"]];
export type TableDoc = { title: string; note: string; cols: Col[]; rows: string[][]; totals: boolean; accent: string; landscape: boolean; currency: string; style?: TStyle; numbered?: boolean };
/** Adds the 1, 2, 3 column when asked, so every output (picture, PDF, Word, Excel) gets it the same way. */
export function resolveTable(d: TableDoc): TableDoc {
  if (!d.numbered) return d;
  return { ...d, numbered: false, cols: [{ id: "no", name: "No.", type: "text", narrow: true, sum: false }, ...d.cols], rows: d.rows.map((r, i) => [String(i + 1), ...r]) };
}
const hexRgb = (hex: string): [number, number, number] => { const n = parseInt((/^#?([0-9a-f]{6})$/i.exec(hex) || ["", "0f6b56"])[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const tint = (c: [number, number, number], k: number): [number, number, number] => [Math.round(c[0] + (255 - c[0]) * k), Math.round(c[1] + (255 - c[1]) * k), Math.round(c[2] + (255 - c[2]) * k)];
/** How the heading, stripes and lines look for a style and colour. */
export function tableLook(d: TableDoc) {
  const acc = hexRgb(d.accent); const st: TStyle = d.style || "solid";
  return {
    headFill: st === "solid" || st === "stripes" ? acc : st === "grid" ? tint(acc, 0.82) : null as [number, number, number] | null,
    headText: st === "solid" || st === "stripes" ? [255, 255, 255] as [number, number, number] : st === "light" ? acc : [20, 32, 27] as [number, number, number],
    headLine: st === "light" || st === "plain" ? (st === "light" ? acc : [20, 32, 27] as [number, number, number]) : null,
    stripe: st === "solid" ? [244, 248, 246] as [number, number, number] : st === "stripes" ? tint(acc, 0.9) : null as [number, number, number] | null,
    grid: st === "grid", totalFill: st === "plain" || st === "light" ? null as [number, number, number] | null : tint(acc, 0.86), acc,
  };
}
export const colWeight = (c: Col) => (c.narrow ? 0.55 : c.type === "text" ? 2.2 : 1.2);

export const num = (s: string) => { const n = parseFloat(String(s).replace(/[^0-9.\-]/g, "")); return Number.isFinite(n) ? n : 0; };
export const fmt = (n: number, t: ColType, cur: string) => t === "money" ? `${cur}${n.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : n.toLocaleString("en-NG", { maximumFractionDigits: 2 });
export function colTotal(d: TableDoc, ci: number): number | null { const c = d.cols[ci]; if (c.type === "text" || c.sum === false) return null; return d.rows.reduce((a, r) => a + num(r[ci] || ""), 0); }
const rgb = (hex: string): [number, number, number] => { const n = parseInt((/^#?([0-9a-f]{6})$/i.exec(hex) || ["", "0f6b56"])[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export async function tablePdf(d0: TableDoc): Promise<Blob> {
  const r0 = resolveTable(d0); const d: TableDoc = { ...r0, currency: r0.currency === "₦" ? "NGN " : r0.currency }; // the PDF font has no naira sign
  const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: "a4", orientation: d.landscape ? "landscape" : "portrait", compress: true });
  const W = d.landscape ? 297 : 210, H = d.landscape ? 210 : 297, M = 14, L = tableLook(d), acc = L.acc; const wts = d.cols.map(colWeight); const wsum = wts.reduce((a, b) => a + b, 0); const cwi = wts.map((w) => ((W - 2 * M) * w) / wsum); const cx = cwi.map((_, i) => M + cwi.slice(0, i).reduce((a, b) => a + b, 0));
  const cells = (r: string[]) => d.cols.map((c, i) => (c.type === "text" ? r[i] || "" : (r[i] || "").trim() === "" ? "" : fmt(num(r[i]), c.type, d.currency)));
  let y = M, page = 1;
  const head = (first: boolean) => {
    if (first) { doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...acc); doc.text(d.title || "Table", M, y + 6); y += 11; if (d.note) { doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(90, 100, 96); const l = doc.splitTextToSize(d.note, W - 2 * M) as string[]; doc.text(l, M, y + 2); y += l.length * 4.6 + 3; } }
    if (L.headFill) { doc.setFillColor(...L.headFill); doc.rect(M, y, W - 2 * M, 8, "F"); } doc.setTextColor(...L.headText); doc.setFont("helvetica", "bold"); doc.setFontSize(10);
    d.cols.forEach((c, i) => { const x = cx[i]; c.type === "text" ? doc.text(c.name || " ", x + 2, y + 5.5, { maxWidth: cwi[i] - 4 }) : doc.text(c.name || " ", x + cwi[i] - 2, y + 5.5, { align: "right", maxWidth: cwi[i] - 4 }); });
    if (L.headLine) { doc.setDrawColor(...L.headLine); doc.setLineWidth(0.7); doc.line(M, y + 8, W - M, y + 8); }
    if (L.grid) { doc.setDrawColor(150, 165, 158); doc.setLineWidth(0.2); doc.rect(M, y, W - 2 * M, 8); cx.slice(1).forEach((x) => doc.line(x, y, x, y + 8)); }
    y += 8;
  };
  const foot = () => { doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(130, 140, 136); doc.text(`Page ${page}`, W / 2, H - 6, { align: "center" }); };
  head(true);
  const rowH = (cs: string[]) => { doc.setFontSize(10); let n = 1; cs.forEach((t, i) => { if (d.cols[i].type === "text") n = Math.max(n, (doc.splitTextToSize(t, cwi[i] - 4) as string[]).length); }); return n * 4.6 + 3.2; };
  const draw = (cs: string[], bold = false, fill?: [number, number, number] | null) => {
    const h = rowH(cs); if (y + h > H - 14) { foot(); doc.addPage(); page++; y = M; head(false); }
    if (fill) { doc.setFillColor(...fill); doc.rect(M, y, W - 2 * M, h, "F"); }
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(10); doc.setTextColor(30, 40, 36);
    cs.forEach((t, i) => { const x = cx[i]; if (d.cols[i].type === "text") doc.text(doc.splitTextToSize(t, cwi[i] - 4) as string[], x + 2, y + 5); else doc.text(t, x + cwi[i] - 2, y + 5, { align: "right" }); });
    doc.setDrawColor(L.grid ? 150 : 214, L.grid ? 165 : 223, L.grid ? 158 : 219); doc.setLineWidth(0.2); doc.line(M, y + h, W - M, y + h);
    if (L.grid) { doc.line(M, y, M, y + h); doc.line(W - M, y, W - M, y + h); cx.slice(1).forEach((x) => doc.line(x, y, x, y + h)); }
    y += h;
  };
  d.rows.forEach((r, i) => draw(cells(r), false, i % 2 && L.stripe ? L.stripe : undefined));
  if (d.totals && d.cols.some((c) => c.type !== "text")) { const first = d.cols.findIndex((c) => c.type === "text" && !c.narrow); draw(d.cols.map((c, i) => { const t = colTotal(d, i); return t === null ? (i === (first < 0 ? 0 : first) ? "Total" : "") : fmt(t, c.type, d.currency); }), true, L.totalFill); }
  foot(); return doc.output("blob");
}
export function tableCsv(d0: TableDoc): string {
  const d = resolveTable(d0);
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`; const lines = [d.cols.map((c) => q(c.name)).join(",")];
  d.rows.forEach((r) => lines.push(d.cols.map((_, i) => q(r[i] || "")).join(","))); return lines.join("\r\n");
}
