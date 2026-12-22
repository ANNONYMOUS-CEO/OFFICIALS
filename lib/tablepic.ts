/** Draws a table as a clear picture (for putting into a typed document as a layer that can be switched on and off). */
import { colTotal, fmt, num, type TableDoc } from "./tablepdf";

export function tablePicture(d: TableDoc, width = 1400): string {
  const pad = 22, fs = 26, hfs = 26, lineH = 34; const c = document.createElement("canvas"); c.width = width; const x = c.getContext("2d")!;
  const n = d.cols.length; const wts = d.cols.map((col) => (col.type === "text" ? 2.2 : 1.2)); const tw = wts.reduce((a, b) => a + b, 0); const inner = width - 2;
  const cw = wts.map((w) => Math.floor((inner * w) / tw));
  const font = (b: boolean, s = fs) => `${b ? "bold " : ""}${s}px Arial, Helvetica, sans-serif`;
  const wrap = (t: string, w: number, b: boolean): string[] => { x.font = font(b); const words = String(t).split(/\s+/); const out: string[] = []; let cur = ""; for (const wd of words) { const tryS = cur ? cur + " " + wd : wd; if (x.measureText(tryS).width > w && cur) { out.push(cur); cur = wd; } else cur = tryS; } out.push(cur); return out; };
  const cell = (ci: number, v: string, hdr = false): string => { if (hdr) return v; const col = d.cols[ci]; if (col.type === "text") return v; return v === "" ? "" : fmt(num(v), col.type, d.currency); };
  const align = (ci: number) => (d.cols[ci].type === "text" ? "left" : "right");
  const rowsLines: string[][][] = d.rows.map((r) => r.map((v, ci) => wrap(cell(ci, v || ""), cw[ci] - pad, false)));
  const heads = d.cols.map((col, ci) => wrap(col.name, cw[ci] - pad, true));
  const rh = (ls: string[][]) => Math.max(1, ...ls.map((l) => l.length)) * lineH + 16;
  const hasTotals = d.totals && d.cols.some((_, ci) => colTotal(d, ci) !== null);
  const titleH = d.title ? 64 : 0, noteH = d.note ? 44 : 0;
  const total = titleH + noteH + rh(heads) + rowsLines.reduce((a, r) => a + rh(r), 0) + (hasTotals ? 54 : 0) + 2;
  c.height = Math.ceil(total); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); let y = 0;
  if (d.title) { x.fillStyle = "#14201b"; x.font = font(true, 40); x.textBaseline = "top"; x.textAlign = "left"; x.fillText(d.title, 2, y + 8); y += titleH; }
  if (d.note) { x.fillStyle = "#4a5a54"; x.font = font(false, 24); x.fillText(d.note.slice(0, 110), 2, y + 6); y += noteH; }
  const drawRow = (ls: string[][], top: number, bg: string | null, fg: string, bold: boolean, aligns: ("left" | "right")[]) => {
    const h = rh(ls); if (bg) { x.fillStyle = bg; x.fillRect(1, top, inner, h); } let cx = 1;
    ls.forEach((lines, ci) => { x.fillStyle = fg; x.font = font(bold); x.textBaseline = "top"; lines.forEach((l, li) => { x.textAlign = aligns[ci]; x.fillText(l, aligns[ci] === "left" ? cx + pad / 2 : cx + cw[ci] - pad / 2, top + 8 + li * lineH); }); cx += cw[ci]; });
    x.strokeStyle = "#c8d3ce"; x.lineWidth = 1.5; x.strokeRect(1, top, inner, h); cx = 1; for (let ci = 0; ci < n - 1; ci++) { cx += cw[ci]; x.beginPath(); x.moveTo(cx, top); x.lineTo(cx, top + h); x.stroke(); } return h;
  };
  y += drawRow(heads, y, d.accent || "#0f6b56", "#ffffff", true, d.cols.map((_, ci) => align(ci)));
  rowsLines.forEach((r, ri) => { y += drawRow(r, y, ri % 2 ? "#f3f7f5" : null, "#14201b", false, d.cols.map((_, ci) => align(ci))); });
  if (hasTotals) { const t = d.cols.map((col, ci) => { const v = colTotal(d, ci); return v === null ? (ci === 0 ? "Total" : "") : fmt(v, col.type, d.currency); }); y += drawRow(t.map((v, ci) => wrap(v, cw[ci] - pad, true)), y, "#e4eee9", "#14201b", true, d.cols.map((_, ci) => align(ci))); }
  return c.toDataURL("image/png");
}
