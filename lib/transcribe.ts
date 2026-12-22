import { AlignmentType, BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { api } from "./api";
import { toJpeg, makeZip } from "./scan";
import { readText } from "./ocr";
import { tableXlsx, } from "./xlsx";
import type { TableDoc } from "./tablepdf";

/** What a page says and how it looks: headings, paragraphs, lists and tables, in the order of the page. */
export type Run = { text: string; bold?: boolean; italic?: boolean; underline?: boolean };
export type Look = { align?: "left" | "center" | "right" | "justify"; size?: "title" | "large" | "normal" | "small"; bold?: boolean; italic?: boolean; underline?: boolean; gap?: "none" | "normal" | "big" };
type Txt = { text: string; runs?: Run[] } & Look;
export type Block = ({ t: "h" } & Txt) | ({ t: "p" } & Txt) | { t: "li"; items: string[]; numbered?: boolean } | { t: "table"; rows: string[][]; header?: boolean } | { t: "line" };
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
const PT: Record<string, number> = { title: 20, large: 15, normal: 12, small: 10 };
const GAP: Record<string, number> = { none: 0, normal: 1, big: 2 };
const runsOf = (b: { text: string; runs?: Run[] }): Run[] => (b.runs && b.runs.length ? b.runs : [{ text: b.text }]);
export const blocksText = (b: Block[]) => b.map((x) => x.t === "li" ? x.items.map((i, n) => (x.numbered ? `${n + 1}. ` : "• ") + i).join("\n") : x.t === "table" ? x.rows.map((r) => r.join("\t")).join("\n") : x.t === "line" ? "________________" : x.text).join("\n\n");
/** The same page as HTML for the typing page: same alignment, bold, sizes, spacing and real tables, at normal reading size. */
export function blocksHtml(b: Block[]): string {
  return b.map((x) => {
    if (x.t === "h" || x.t === "p") {
      const size = x.size && x.size !== "normal" ? PT[x.size] : 0;
      const inner = runsOf(x).map((r) => { let h = esc(r.text).replace(/\n/g, "<br>"); if (r.bold) h = `<b>${h}</b>`; if (r.italic) h = `<i>${h}</i>`; if (r.underline) h = `<u>${h}</u>`; return h; }).join("");
      const st = `text-align:${x.align || "left"};${size ? `font-size:${size}pt;` : ""}`;
      let h = inner; if (x.bold) h = `<b>${h}</b>`; if (x.italic) h = `<i>${h}</i>`; if (x.underline) h = `<u>${h}</u>`;
      return `<div style="${st}">${h}</div>` + "<div><br></div>".repeat(GAP[x.gap || "normal"] === 2 ? 2 : GAP[x.gap || "normal"]);
    }
    if (x.t === "li") return x.items.map((i, n) => `<div style="text-align:left">${x.numbered ? `${n + 1}. ` : "• "}${esc(i)}</div>`).join("") + "<div><br></div>";
    if (x.t === "line") return `<div style="border-bottom:1px solid #1b2b26;height:6px;margin-bottom:6px"></div>`;
    return `<table style="border-collapse:collapse;width:100%">${x.rows.map((r, i) => `<tr>${r.map((c) => `<${i === 0 && x.header !== false ? "th" : "td"} style="border:1px solid #333;padding:3px 5px;text-align:left">${esc(c)}</${i === 0 && x.header !== false ? "th" : "td"}>`).join("")}</tr>`).join("")}</table><div><br></div>`;
  }).join("");
}

const ALIGN = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED } as const;
/** Word file: one Word page for each scanned page, same alignment, bold, sizes and tables. */
export async function blocksDocx(pagesIn: Block[][], title: string): Promise<Blob> {
  const kids: (Paragraph | Table)[] = [];
  pagesIn.forEach((blocks, pi) => {
    let first = true;
    for (const x of blocks) {
      const brk = pi > 0 && first; first = false;
      if (x.t === "h" || x.t === "p") {
        const sz = (PT[x.size || "normal"] || 12) * 2;
        kids.push(new Paragraph({ alignment: ALIGN[x.align || "left"], pageBreakBefore: brk, spacing: { after: [0, 140, 320][GAP[x.gap || "normal"]] }, children: runsOf(x).flatMap((r) => r.text.split("\n").map((line, i) => new TextRun({ text: line, break: i ? 1 : 0, size: sz, bold: r.bold || x.bold, italics: r.italic || x.italic, underline: r.underline || x.underline ? {} : undefined }))) }));
      } else if (x.t === "li") x.items.forEach((i, n) => kids.push(new Paragraph({ pageBreakBefore: brk && n === 0, ...(x.numbered ? {} : { bullet: { level: 0 } }), children: [new TextRun((x.numbered ? `${n + 1}. ` : "") + i)] })));
      else if (x.t === "line") kids.push(new Paragraph({ pageBreakBefore: brk, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "1b2b26", space: 1 } }, children: [] }));
      else kids.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: x.rows.map((r, i) => new TableRow({ children: r.map((c) => new TableCell({ children: [new Paragraph({ pageBreakBefore: brk && i === 0, children: [new TextRun({ text: c, bold: i === 0 && x.header !== false })] })] })) })) }), new Paragraph({ children: [] }));
    }
  });
  void title;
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

/** "Change Bello to Musa", spoken or typed: the helper changes only that, and everything else stays as it was. */
export async function editPages(pages: Block[][], instruction: string): Promise<Block[][]> {
  const flat: unknown[] = []; pages.forEach((p, i) => { if (i) flat.push({ t: "pagebreak" }); flat.push(...p); });
  const r = await api("/docs/edit-scan", "POST", { blocks: flat, instruction });
  const out: Block[][] = [[]]; for (const b of (r.blocks || []) as (Block | { t: "pagebreak" })[]) { if (b.t === "pagebreak") out.push([]); else out[out.length - 1].push(b); }
  return out;
}
