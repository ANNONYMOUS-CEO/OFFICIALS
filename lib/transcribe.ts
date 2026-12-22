import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { api } from "./api";
import { toJpeg, makeZip } from "./scan";
import { readText } from "./ocr";
import { tableXlsx, } from "./xlsx";
import type { TableDoc } from "./tablepdf";

/** What a page says, written down: headings, paragraphs, lists and tables, in the order of the page. */
export type Block = { t: "h"; text: string } | { t: "p"; text: string } | { t: "li"; items: string[] } | { t: "table"; rows: string[][] };
export type Read = { title: string; blocks: Block[]; how: "helper" | "offline" };

/** Reads one page with the AI helper. If it is busy or switched off, the offline reader is used and the person is told. */
export async function transcribePage(c: HTMLCanvasElement, outLang: string): Promise<Read> {
  try {
    const r = await api("/docs/transcribe", "POST", { image: toJpeg(c, 1800, 0.82), out_lang: outLang });
    return { title: r.title || "", blocks: (r.blocks || []) as Block[], how: "helper" };
  } catch (e) {
    const msg = (e as Error).message || "";
    if (/limit|today|read \d+ pages/i.test(msg)) throw e; // a daily limit is said as it is
    const o = await readText(c);
    return { title: "", blocks: o.text.split(/\n{2,}|\r?\n/).map((x) => x.trim()).filter(Boolean).map((text) => ({ t: "p" as const, text })), how: "offline" };
  }
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
export const blocksText = (b: Block[]) => b.map((x) => x.t === "li" ? x.items.map((i) => "• " + i).join("\n") : x.t === "table" ? x.rows.map((r) => r.join("\t")).join("\n") : x.text).join("\n\n");
/** The same words as HTML for the typing page (justified paragraphs, real tables). */
export const blocksHtml = (b: Block[]) => b.map((x) => x.t === "h" ? `<div><b style="font-size:1.15em">${esc(x.text)}</b></div><div><br></div>` : x.t === "p" ? `<div>${esc(x.text)}</div><div><br></div>` : x.t === "li" ? x.items.map((i) => `<div>• ${esc(i)}</div>`).join("") + "<div><br></div>" : `<table style="border-collapse:collapse;width:100%">${x.rows.map((r, i) => `<tr>${r.map((c) => `<${i ? "td" : "th"} style="border:1px solid #333;padding:3px 5px">${esc(c)}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table><div><br></div>`).join("");

export async function blocksDocx(b: Block[], title: string): Promise<Blob> {
  const kids: (Paragraph | Table)[] = [];
  if (title) kids.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(title)] }));
  for (const x of b) {
    if (x.t === "h") kids.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(x.text)] }));
    else if (x.t === "p") kids.push(new Paragraph({ spacing: { after: 140 }, children: [new TextRun(x.text)] }));
    else if (x.t === "li") x.items.forEach((i) => kids.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(i)] })));
    else kids.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: x.rows.map((r, i) => new TableRow({ children: r.map((c) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: c, bold: i === 0 })] })] })) })) }), new Paragraph({ children: [] }));
  }
  return Packer.toBlob(new Document({ sections: [{ children: kids.length ? kids : [new Paragraph("")] }] }));
}

const numLike = (v: string) => /^[₦$€£]?\s*-?[\d,]+(\.\d+)?\s*%?$/.test(v.trim());
/** Each table the page held becomes a sheet file; one table is one .xlsx, several are zipped. */
export function tablesXlsx(b: Block[], title: string): { name: string; blob: Blob }[] {
  const tabs = b.filter((x): x is Extract<Block, { t: "table" }> => x.t === "table" && x.rows.length > 0);
  const lines = b.filter((x) => x.t === "p").map((x) => (x as { text: string }).text);
  // a table that carries on over several pages has the same heading again: join those into one
  const merged: string[][][] = []; for (const t of tabs) { const key = t.rows[0].map((c) => c.trim().toLowerCase()).join("|"); const hit = merged.find((m) => m[0].map((c) => c.trim().toLowerCase()).join("|") === key); if (hit) hit.push(...t.rows.slice(1)); else merged.push(t.rows.map((r) => [...r])); }
  const sets = merged.length ? merged : lines.length ? [lines.map((l) => [l])] : [];
  return sets.map((rows, i) => {
    const head = rows[0]; const body = rows.slice(1); const cols = head.map((h, ci) => { const vals = body.map((r) => (r[ci] || "").trim()).filter(Boolean); const isNum = vals.length > 0 && vals.filter(numLike).length / vals.length >= 0.8; return { id: "c" + ci, name: h || `Column ${ci + 1}`, type: (isNum ? "number" : "text") as "number" | "text" }; });
    const d: TableDoc = { title: sets.length > 1 ? `${title || "Table"} ${i + 1}` : title || "Table", note: "", cols, rows: body.map((r) => r.map((c, ci) => (cols[ci]?.type === "number" ? c.replace(/[₦$€£,\s%]/g, "") : c))), totals: false, accent: "#0f6b56", landscape: false, currency: "" };
    return { name: `${(d.title || "table").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.xlsx`, blob: tableXlsx(d) };
  });
}
export { makeZip };
