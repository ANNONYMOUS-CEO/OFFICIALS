export type ColType = "text" | "number" | "money";
export type Col = { id: string; name: string; type: ColType; sum?: boolean };
export type TableDoc = { title: string; note: string; cols: Col[]; rows: string[][]; totals: boolean; accent: string; landscape: boolean; currency: string };

export const num = (s: string) => { const n = parseFloat(String(s).replace(/[^0-9.\-]/g, "")); return Number.isFinite(n) ? n : 0; };
export const fmt = (n: number, t: ColType, cur: string) => t === "money" ? `${cur}${n.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : n.toLocaleString("en-NG", { maximumFractionDigits: 2 });
export function colTotal(d: TableDoc, ci: number): number | null { const c = d.cols[ci]; if (c.type === "text" || c.sum === false) return null; return d.rows.reduce((a, r) => a + num(r[ci] || ""), 0); }
const rgb = (hex: string): [number, number, number] => { const n = parseInt((/^#?([0-9a-f]{6})$/i.exec(hex) || ["", "0f6b56"])[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export async function tablePdf(d0: TableDoc): Promise<Blob> {
  const d: TableDoc = { ...d0, currency: d0.currency === "₦" ? "NGN " : d0.currency }; // the PDF font has no naira sign
  const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: "a4", orientation: d.landscape ? "landscape" : "portrait", compress: true });
  const W = d.landscape ? 297 : 210, H = d.landscape ? 210 : 297, M = 14, acc = rgb(d.accent); const cw = (W - 2 * M) / d.cols.length;
  const cells = (r: string[]) => d.cols.map((c, i) => (c.type === "text" ? r[i] || "" : (r[i] || "").trim() === "" ? "" : fmt(num(r[i]), c.type, d.currency)));
  let y = M, page = 1;
  const head = (first: boolean) => {
    if (first) { doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...acc); doc.text(d.title || "Table", M, y + 6); y += 11; if (d.note) { doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(90, 100, 96); const l = doc.splitTextToSize(d.note, W - 2 * M) as string[]; doc.text(l, M, y + 2); y += l.length * 4.6 + 3; } }
    doc.setFillColor(...acc); doc.rect(M, y, W - 2 * M, 8, "F"); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(10);
    d.cols.forEach((c, i) => { const x = M + i * cw; c.type === "text" ? doc.text(c.name || " ", x + 2, y + 5.5, { maxWidth: cw - 4 }) : doc.text(c.name || " ", x + cw - 2, y + 5.5, { align: "right", maxWidth: cw - 4 }); }); y += 8;
  };
  const foot = () => { doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(130, 140, 136); doc.text(`Page ${page}`, W / 2, H - 6, { align: "center" }); };
  head(true);
  const rowH = (cs: string[]) => { doc.setFontSize(10); let n = 1; cs.forEach((t, i) => { if (d.cols[i].type === "text") n = Math.max(n, (doc.splitTextToSize(t, cw - 4) as string[]).length); }); return n * 4.6 + 3.2; };
  const draw = (cs: string[], bold = false, fill?: [number, number, number]) => {
    const h = rowH(cs); if (y + h > H - 14) { foot(); doc.addPage(); page++; y = M; head(false); }
    if (fill) { doc.setFillColor(...fill); doc.rect(M, y, W - 2 * M, h, "F"); }
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(10); doc.setTextColor(30, 40, 36);
    cs.forEach((t, i) => { const x = M + i * cw; if (d.cols[i].type === "text") doc.text(doc.splitTextToSize(t, cw - 4) as string[], x + 2, y + 5); else doc.text(t, x + cw - 2, y + 5, { align: "right" }); });
    doc.setDrawColor(214, 223, 219); doc.setLineWidth(0.2); doc.line(M, y + h, W - M, y + h); y += h;
  };
  d.rows.forEach((r, i) => draw(cells(r), false, i % 2 ? [244, 248, 246] : undefined));
  if (d.totals && d.cols.some((c) => c.type !== "text")) { const first = d.cols.findIndex((c) => c.type === "text"); draw(d.cols.map((c, i) => { const t = colTotal(d, i); return t === null ? (i === (first < 0 ? 0 : first) ? "Total" : "") : fmt(t, c.type, d.currency); }), true, [226, 238, 233]); }
  foot(); return doc.output("blob");
}
export function tableCsv(d: TableDoc): string {
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`; const lines = [d.cols.map((c) => q(c.name)).join(",")];
  d.rows.forEach((r) => lines.push(d.cols.map((_, i) => q(r[i] || "")).join(","))); return lines.join("\r\n");
}
