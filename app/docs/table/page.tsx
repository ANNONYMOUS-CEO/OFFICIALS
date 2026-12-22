"use client";
import { useRef, useState } from "react";
import { loadMine } from "../../../lib/mydetails";
import { download } from "../../../lib/scan";
import OutputSheet from "../../../components/OutputSheet";
import { tableXlsx } from "../../../lib/xlsx";
import { saveTable } from "../../../lib/mytables";
import { canDictate, startDictation, type Dictation } from "../../../lib/dictate";
import { colTotal, fmt, num, tableCsv, tablePdf, type Col, type ColType, type TableDoc } from "../../../lib/tablepdf";

const uid = () => Math.random().toString(36).slice(2, 8);
const PRESETS: Record<string, { label: string; title: string; cols: [string, ColType][] }> = {
  invoice: { label: "Items with quantity and price (totals add up)", title: "Price table", cols: [["Item", "text"], ["Quantity", "number"], ["Unit price", "money"], ["Amount", "money"]] },
  prices: { label: "Price list", title: "Price list", cols: [["Product or service", "text"], ["Details", "text"], ["Price", "money"]] },
  attend: { label: "Attendance or list", title: "Attendance", cols: [["Name", "text"], ["Phone", "text"], ["Signature", "text"]] },
  expense: { label: "Expenses", title: "Expenses", cols: [["Date", "text"], ["Description", "text"], ["Amount", "money"]] },
  blank: { label: "Blank table", title: "Table", cols: [["Column 1", "text"], ["Column 2", "text"], ["Column 3", "number"]] },
};
const mk = (k: string): TableDoc => { const p = PRESETS[k]; return { title: p.title, note: "", cols: p.cols.map(([name, type]) => ({ id: uid(), name, type, sum: name !== "Unit price" })), rows: [p.cols.map(() => "")], totals: true, accent: "#0f6b56", landscape: false, currency: "₦" }; };

export default function TablePage() {
  const [d, setD] = useState<TableDoc>(mk("invoice")); const [msg, setMsg] = useState(""); const [prev, setPrev] = useState(false); const [raw, setRaw] = useState(""); const [rawOpen, setRawOpen] = useState(false); const [headFirst, setHeadFirst] = useState(true); const [talk, setTalk] = useState(false); const dict = useRef<Dictation | null>(null);
  const set = (p: Partial<TableDoc>) => setD((x) => ({ ...x, ...p }));
  const isInvoice = d.cols.length === 4 && d.cols[1].name === "Quantity" && d.cols[2].name === "Unit price" && d.cols[3].name === "Amount";
  function cell(r: number, c: number, v: string) {
    setD((x) => { const rows = x.rows.map((row) => [...row]); rows[r][c] = v; if (isInvoice && (c === 1 || c === 2)) rows[r][3] = rows[r][1] && rows[r][2] ? String(Math.round(num(rows[r][1]) * num(rows[r][2]) * 100) / 100) : ""; return { ...x, rows }; });
  }
  const addRow = () => set({ rows: [...d.rows, d.cols.map(() => "")] }); const delRow = (i: number) => set({ rows: d.rows.length > 1 ? d.rows.filter((_, j) => j !== i) : d.rows });
  const addCol = () => setD((x) => ({ ...x, cols: [...x.cols, { id: uid(), name: `Column ${x.cols.length + 1}`, type: "text" }], rows: x.rows.map((r) => [...r, ""]) }));
  const delCol = (i: number) => setD((x) => x.cols.length > 1 ? { ...x, cols: x.cols.filter((_, j) => j !== i), rows: x.rows.map((r) => r.filter((_, j) => j !== i)) } : x);
  const col = (i: number, p: Partial<Col>) => setD((x) => ({ ...x, cols: x.cols.map((c, j) => (j === i ? { ...c, ...p } : c)) }));
  // plain words in, table out: lines become rows; commas, tabs, | or wide gaps split the columns; the first line can be the heading
  function structure() {
    const lines = raw.split(/\n/).map((l) => l.trim()).filter(Boolean); if (!lines.length) { setMsg("Write or speak some data first."); return; }
    const sep = lines.some((l) => l.includes("\t")) ? /\t+/ : lines.some((l) => l.includes("|")) ? /\s*\|\s*/ : lines.some((l) => l.includes(",")) ? /\s*,\s*/ : /\s{2,}/;
    let cells = lines.map((l) => l.split(sep).map((c) => c.trim())); const n = Math.max(...cells.map((r) => r.length)); cells = cells.map((r) => [...r, ...Array(n - r.length).fill("")]);
    const head = headFirst ? cells[0] : Array.from({ length: n }, (_, i) => `Column ${i + 1}`); const body = headFirst ? cells.slice(1) : cells; const rows = body.length ? body : [Array(n).fill("")];
    const cols: Col[] = head.map((h, i) => { const vals = rows.map((r) => r[i]).filter(Boolean); const numeric = vals.length > 0 && vals.every((v) => /^[\s₦$£€]*-?[0-9][0-9,]*(\.[0-9]+)?\s*$/.test(v)); const money = numeric && /price|amount|cost|total|fee|pay|naira|₦|salary/i.test(h); return { id: uid(), name: h || `Column ${i + 1}`, type: (money ? "money" : numeric ? "number" : "text") as ColType, sum: numeric }; });
    setD((x) => ({ ...x, cols, rows, title: x.title === "Price table" ? "Table" : x.title })); setMsg(`Made a table with ${cols.length} column${cols.length === 1 ? "" : "s"} and ${rows.length} row${rows.length === 1 ? "" : "s"}. Change anything below, then Save it.`);
  }
  function speakRaw() {
    if (dict.current) { dict.current(); return; }
    let base = raw ? raw.replace(/\s*$/, "\n") : ""; setTalk(true);
    dict.current = startDictation("en-NG", (t: string) => { setRaw(base + t); }, (why) => { setTalk(false); dict.current = null; if (why) setMsg(why); });
  }
  function save() { try { const r = saveTable(d); setMsg(`Saved “${r.name}”. In a typed document, tap Insert, then My tables.`); } catch (e) { setMsg((e as Error).message || "Could not save the table"); } }
  const base = (d.title || "table").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "table";
  async function pdf() { setMsg("Making PDF…"); try { download(await tablePdf(d), `${base}.pdf`); setMsg("Done."); } catch (e) { setMsg((e as Error).message || "Could not make the PDF"); } }
  const csv = () => { download(new Blob(["\ufeff" + tableCsv(d)], { type: "text/csv" }), `${base}.csv`); setMsg("Done. Opens in Excel."); };

  return (
    <main className="wrap" style={{ maxWidth: 980 }}>
      <h1>Table maker</h1>
      <p className="muted">Choose your columns, fill the rows, and the totals add up by themselves. Download a neat PDF or an Excel file.</p>
      <section className="card">
        <label>Start from<select value="" onChange={(e) => e.target.value && setD(mk(e.target.value))}><option value="">Choose a type…</option>{Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        <label>Title<input value={d.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} /></label>
        <label>Note under the title (optional)<input value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="For example: Bill to Ada Stores, due in 14 days" maxLength={200} /></label>
        <button type="button" className="bt ghost sm" onClick={async () => { const m = await loadMine(); if (m) set({ note: [m.name, m.address, m.phone, m.email].filter(Boolean).join(" · ") }); else setMsg("Sign in to use your saved details, or type them above."); }}>Put my details in the note</button>
      </section>
      <section className="card" style={{ marginTop: ".8rem" }}>
        <button type="button" className="bt ghost" aria-expanded={rawOpen} onClick={() => setRawOpen(!rawOpen)}>{rawOpen ? "▲ Hide" : "▼"} Write or speak plain data and I will make the table</button>
        {rawOpen && <div style={{ display: "grid", gap: ".4rem", marginTop: ".5rem" }}>
          <p className="muted" style={{ margin: 0 }}>One row on each line. Put commas between the parts, for example: <i>Item, Quantity, Price</i>. Say &quot;new line&quot; when you speak to start the next row.</p>
          <textarea aria-label="Plain data" rows={6} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={"Name, Phone, Amount paid\nAda, 0803 111 2222, 15000\nTunde, 0802 333 4444, 20000"} />
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={headFirst} onChange={(e) => setHeadFirst(e.target.checked)} />The first line is the heading</label>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>{canDictate() && <button type="button" className={talk ? "bt" : "bt ghost"} onClick={speakRaw}>{talk ? "■ Stop speaking" : "🎤 Speak it"}</button>}<button type="button" className="bt" onClick={structure}>Make the table</button></div>
        </div>}
      </section>
      <section className="card" style={{ marginTop: ".8rem", overflowX: "auto" }}>
        {isInvoice && <p className="muted" style={{ marginTop: 0 }}>The Amount fills itself from Quantity × Unit price.</p>}
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 480 }}>
          <thead><tr>{d.cols.map((c, i) => (
            <th key={c.id} style={{ padding: ".25rem", verticalAlign: "top", textAlign: "left" }}>
              <input aria-label={`Column ${i + 1} name`} value={c.name} onChange={(e) => col(i, { name: e.target.value })} maxLength={30} style={{ margin: 0, fontWeight: 700 }} />
              <select aria-label={`Column ${i + 1} kind`} value={c.type} onChange={(e) => col(i, { type: e.target.value as ColType })} style={{ margin: ".2rem 0 0", fontSize: ".8rem" }}><option value="text">Words</option><option value="number">Number</option><option value="money">Money</option></select>
              {c.type !== "text" && <label style={{ display: "flex", gap: ".3rem", alignItems: "center", margin: ".2rem 0 0", fontSize: ".8rem", fontWeight: 400 }}><input type="checkbox" style={{ width: "auto" }} checked={c.sum !== false} onChange={(e) => col(i, { sum: e.target.checked })} />Add up</label>}
              {d.cols.length > 1 && <button type="button" className="bt ghost sm" aria-label={`Remove column ${i + 1}`} onClick={() => delCol(i)} style={{ marginLeft: ".3rem" }}>✕</button>}
            </th>))}<th /></tr></thead>
          <tbody>{d.rows.map((r, ri) => (
            <tr key={ri}>{d.cols.map((c, ci) => <td key={c.id} style={{ padding: ".2rem" }}><input aria-label={`${c.name || "Column"} row ${ri + 1}`} inputMode={c.type === "text" ? "text" : "decimal"} value={r[ci] || ""} onChange={(e) => cell(ri, ci, e.target.value)} style={{ margin: 0, textAlign: c.type === "text" ? "left" : "right" }} /></td>)}
              <td><button type="button" className="bt ghost sm" aria-label={`Remove row ${ri + 1}`} onClick={() => delRow(ri)}>✕</button></td></tr>))}</tbody>
          {d.totals && d.cols.some((c) => c.type !== "text") && <tfoot><tr>{d.cols.map((c, i) => { const t = colTotal(d, i); const firstText = d.cols.findIndex((x) => x.type === "text"); return <td key={c.id} style={{ padding: ".35rem .5rem", fontWeight: 700, textAlign: c.type === "text" ? "left" : "right", background: "#e2eee9" }}>{t === null ? (i === (firstText < 0 ? 0 : firstText) ? "Total" : "") : fmt(t, c.type, d.currency)}</td>; })}<td /></tr></tfoot>}
        </table>
        <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem", flexWrap: "wrap" }}>
          <button type="button" className="bt ghost" onClick={addRow}>＋ Add a row</button>
          <button type="button" className="bt ghost" onClick={addCol}>＋ Add a column</button>
        </div>
      </section>
      <section className="card" style={{ marginTop: ".8rem" }}>
        <div style={{ display: "flex", gap: "1.2rem", flexWrap: "wrap", alignItems: "center" }}>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={d.totals} onChange={(e) => set({ totals: e.target.checked })} />Show totals</label>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={d.landscape} onChange={(e) => set({ landscape: e.target.checked })} />Wide page</label>
          <label style={{ margin: 0 }}>Colour <input type="color" value={d.accent} onChange={(e) => set({ accent: e.target.value })} style={{ width: 48, height: 34, padding: 2 }} /></label>
          <label style={{ margin: 0 }}>Money sign <select value={d.currency} onChange={(e) => set({ currency: e.target.value })}><option value="₦">₦ Naira</option><option value="$">$ Dollar</option><option value="£">£ Pound</option><option value="">None</option></select></label>
        </div>
        <div style={{ display: "flex", gap: ".5rem", marginTop: ".7rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={save}>Save this table</button>
          <button type="button" className="bt ghost" onClick={() => setPrev(true)}>Preview and download</button>
          <button type="button" className="bt ghost" onClick={pdf}>Download PDF</button>
          <button type="button" className="bt ghost" onClick={csv}>Download for Excel</button>
        </div>
        {msg && <p role="status" style={{ marginTop: ".5rem" }}>{msg}</p>}
        <p className="muted" style={{ margin: ".4rem 0 0" }}>The preview shows exactly what you will get. Save it as PDF, Word, Excel or a picture, or print.</p>
      </section>
      {prev && <OutputSheet name={d.title} make={() => tablePdf(d)} word={async () => (await import("../../../lib/tabledocx")).tableDocx(d)} excel={async () => tableXlsx(d)} onClose={() => setPrev(false)} />}
    </main>
  );
}
