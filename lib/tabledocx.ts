import { AlignmentType, Document, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { colTotal, fmt, num, resolveTable, type TableDoc } from "./tablepdf";
export async function tableDocx(d0: TableDoc): Promise<Blob> {
  const d = resolveTable(d0);
  const acc = (d.accent || "#0f6b56").replace("#", ""); const cur = d.currency;
  const cell = (t: string, o: { head?: boolean; right?: boolean; bold?: boolean; fill?: string } = {}) => new TableCell({ shading: o.head ? { type: ShadingType.CLEAR, fill: acc, color: "auto" } : o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: "auto" } : undefined, margins: { top: 60, bottom: 60, left: 90, right: 90 },
    children: [new Paragraph({ alignment: o.right ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: t, bold: o.head || o.bold, color: o.head ? "FFFFFF" : "1E2824", size: 20, font: "Arial" })] })] });
  const rows = [new TableRow({ tableHeader: true, children: d.cols.map((c) => cell(c.name, { head: true, right: c.type !== "text" })) })];
  d.rows.forEach((r, ri) => rows.push(new TableRow({ children: d.cols.map((c, i) => { const v = (r[i] || "").trim(); return cell(c.type === "text" || !v ? v : fmt(num(v), c.type, cur), { right: c.type !== "text", fill: ri % 2 ? "F4F8F6" : undefined }); }) })));
  if (d.totals && d.cols.some((c) => c.type !== "text")) { const ft = d.cols.findIndex((c) => c.type === "text"); rows.push(new TableRow({ children: d.cols.map((c, i) => { const t = colTotal(d, i); return cell(t === null ? (i === (ft < 0 ? 0 : ft) ? "Total" : "") : fmt(t, c.type, cur), { right: c.type !== "text", bold: true, fill: "E6EFEB" }); }) })); }
  const doc = new Document({ title: d.title, creator: "Officials", sections: [{ properties: { page: { size: { width: d.landscape ? 16838 : 11906, height: d.landscape ? 11906 : 16838 }, margin: { top: 800, bottom: 800, left: 800, right: 800 } } },
    children: [new Paragraph({ children: [new TextRun({ text: d.title || "Table", bold: true, size: 36, color: acc, font: "Arial" })] }), ...(d.note ? [new Paragraph({ children: [new TextRun({ text: d.note, size: 20, color: "5A6460", font: "Arial" })], spacing: { after: 160 } })] : []), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows })] }] });
  return Packer.toBlob(doc);
}
