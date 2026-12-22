/** A small, real .xlsx writer (opens in Excel, WPS, Google Sheets). Totals are live SUM formulas. */
import { makeZip } from "./scan";
import { colTotal, num, resolveTable, type TableDoc } from "./tablepdf";
const enc = new TextEncoder();
const X = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const colL = (i: number) => { let s = ""; for (let n = i; n >= 0; n = Math.floor(n / 26) - 1) s = String.fromCharCode(65 + (n % 26)) + s; return s; };

export function tableXlsx(d0: TableDoc): Blob {
  const d = resolveTable(d0);
  const rows: string[] = []; let r = 1;
  const str = (ref: string, t: string, s = 0) => `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ""}><is><t xml:space="preserve">${X(t)}</t></is></c>`;
  rows.push(`<row r="${r}">${str("A1", d.title || "Table", 1)}</row>`); r++;
  if (d.note) { rows.push(`<row r="${r}">${str(`A${r}`, d.note)}</row>`); r++; }
  r++; const head = r;
  rows.push(`<row r="${r}">${d.cols.map((c, i) => str(`${colL(i)}${r}`, c.name, 1)).join("")}</row>`); r++;
  const first = r;
  d.rows.forEach((row) => { rows.push(`<row r="${r}">${d.cols.map((c, i) => { const v = (row[i] || "").trim(); const ref = `${colL(i)}${r}`; if (!v) return ""; return c.type === "text" ? str(ref, v) : `<c r="${ref}" s="2"><v>${num(v)}</v></c>`; }).join("")}</row>`); r++; });
  const last = r - 1;
  if (d.totals && d.cols.some((c) => c.type !== "text") && d.rows.length) {
    const ft = d.cols.findIndex((c) => c.type === "text");
    rows.push(`<row r="${r}">${d.cols.map((c, i) => { const ref = `${colL(i)}${r}`; const t = colTotal(d, i); if (t === null) return i === (ft < 0 ? 0 : ft) ? str(ref, "Total", 1) : ""; return `<c r="${ref}" s="3"><f>SUM(${colL(i)}${first}:${colL(i)}${last})</f><v>${t}</v></c>`; }).join("")}</row>`);
  }
  const widths = d.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.type === "text" ? 28 : 16}" customWidth="1"/>`).join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${head}" topLeftCell="A${head + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${rows.join("")}</sheetData></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>`;
  const name = (d.title || "Table").replace(/[\\/?*\[\]:]/g, " ").slice(0, 28) || "Table";
  const f = (n: string, s: string) => ({ name: n, data: enc.encode(s) });
  const zip = makeZip([
    f("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    f("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    f("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${X(name)}" sheetId="1" r:id="rId1"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>`),
    f("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    f("xl/worksheets/sheet1.xml", sheet), f("xl/styles.xml", styles),
  ]);
  return new Blob([zip], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
