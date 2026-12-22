"use client";
import { useEffect, useRef, useState } from "react";
import { loadMine } from "../lib/mydetails";
import { download } from "../lib/scan";
import OutputSheet from "./OutputSheet";
import TableCalc from "./TableCalc";
import { tableXlsx } from "../lib/xlsx";
import { saveTable } from "../lib/mytables";
import { canDictate, startDictation, type Dictation } from "../lib/dictate";
import { TSTYLES, colTotal, fmt, num, tableCsv, tableLook, tablePdf, type Col, type ColType, type TableDoc, type TStyle } from "../lib/tablepdf";

const uid = () => Math.random().toString(36).slice(2, 8);
const PRESETS: Record<string, { label: string; title: string; cols: [string, ColType][] }> = {
  invoice: { label: "Items with quantity and price (totals add up)", title: "Price table", cols: [["Item", "text"], ["Quantity", "number"], ["Unit price", "money"], ["Amount", "money"]] },
  prices: { label: "Price list", title: "Price list", cols: [["Product or service", "text"], ["Details", "text"], ["Price", "money"]] },
  attend: { label: "Attendance or list", title: "Attendance", cols: [["Name", "text"], ["Phone", "text"], ["Signature", "text"]] },
  expense: { label: "Expenses", title: "Expenses", cols: [["Date", "text"], ["Description", "text"], ["Amount", "money"]] },
  blank: { label: "Blank table", title: "Table", cols: [["Column 1", "text"], ["Column 2", "text"], ["Column 3", "number"]] },
};
const mk = (k: string): TableDoc => { const p = PRESETS[k]; return { title: p.title, note: "", cols: p.cols.map(([name, type]) => ({ id: uid(), name, type, sum: name !== "Unit price" })), rows: [p.cols.map(() => "")], totals: true, accent: "#0f6b56", landscape: false, currency: "₦" }; };

export type TableBuilderProps = { mode?: "page" | "doc"; onUse?: (d: TableDoc) => void; onCancel?: () => void; initial?: TableDoc };
export default function TableBuilder({ mode = "page", onUse, onCancel, initial }: TableBuilderProps) {
  const [d, setD] = useState<TableDoc>(() => initial ? JSON.parse(JSON.stringify(initial)) : mk("invoice")); const [msg, setMsg] = useState(""); const [prev, setPrev] = useState(false); const [raw, setRaw] = useState(""); const [rawOpen, setRawOpen] = useState(false); const [headFirst, setHeadFirst] = useState(true); const [talk, setTalk] = useState(false); const dict = useRef<Dictation | null>(null);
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

  const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), []);
  const [big, setBig] = useState<{ r: number; c: number } | null>(null); const L = tableLook(d); const rgbs = (c: [number, number, number]) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const [calc, setCalc] = useState(false);
  const [colsOpen, setColsOpen] = useState(false); const [moreOpen, setMoreOpen] = useState(false);
  const money = d.cols.some((c) => c.type !== "text");
  return (
    <div className="tbld">
      <style>{`.tbld{display:grid;gap:.7rem;max-width:100%;min-width:0}.tbld *{box-sizing:border-box;min-width:0}.tbld .chips{display:flex;gap:.4rem;flex-wrap:wrap}.tbld .chips .bt{margin:0;min-height:38px;padding:.25rem .7rem}.tbld table{width:100%;table-layout:fixed;border-collapse:collapse}.tbld th,.tbld td{padding:2px}.tbld input.cell{width:100%;margin:0;padding:.4rem .35rem;font-size:.95rem;min-height:40px}.tbld .grid{overflow-x:auto;max-width:100%}.tbld th input.cell{font-weight:700}.tbld .x{width:34px}.tbld .no{width:38px}.tbld .nobox{display:flex;align-items:center;justify-content:center;min-height:40px;font-weight:700;font-size:.9rem;border-radius:6px}.tbld input.cell.head{border-radius:6px}.tbld .x button{margin:0;padding:0;width:32px;min-height:36px}.tbld .row2{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center}.tbld .row2 .bt{margin:0}.tbld details{border:1px solid rgba(128,150,140,.35);border-radius:10px;padding:.4rem .6rem}.tbld summary{cursor:pointer;min-height:36px;display:flex;align-items:center;font-weight:600}.tbld .colset{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center;padding:.3rem 0;border-top:1px solid rgba(128,150,140,.25)}.tbld .colset select{margin:0;width:auto}.tbld .colset label{display:flex;gap:.3rem;align-items:center;margin:0}.tbld .colset input[type=checkbox]{width:20px;height:20px}`}</style>
      <div>
        {!initial && <p style={{ margin: "0 0 .3rem", fontWeight: 600 }}>What is the table for?</p>}
        {!initial && <div className="chips" role="group" aria-label="Start from">{Object.entries(PRESETS).map(([k, v]) => <button key={k} type="button" className="bt ghost sm" onClick={() => setD(mk(k))}>{v.label.split(" (")[0]}</button>)}</div>}
      </div>
      <label style={{ margin: 0 }}>Title<input value={d.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} /></label>
      <label style={{ margin: 0 }}>Note under the title (optional)<input value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="For example: Bill to Ada Stores" maxLength={200} /></label>
      <button type="button" className="bt ghost sm" style={{ margin: 0, justifySelf: "start" }} onClick={async () => { const m = await loadMine(); if (m) set({ note: [m.name, m.address, m.phone, m.email].filter(Boolean).join(" · ") }); else setMsg("Sign in to use your saved details."); }}>Put my details in the note</button>
      <div className="card" style={{ padding: ".6rem", display: "grid", gap: ".4rem" }}>
        <strong>Say it or type it, I make the table</strong>
        <p className="muted" style={{ margin: 0 }}>One row on each line, parts separated by commas. Example: <i>Ada, 0803 111 2222, 15000</i>. When you speak, say “new line” for the next row.</p>
        <textarea aria-label="Plain data" rows={4} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={"Name, Phone, Amount paid\nAda, 0803 111 2222, 15000"} />
        <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 20, height: 20 }} checked={headFirst} onChange={(e) => setHeadFirst(e.target.checked)} />The first line is the heading</label>
        <div className="row2">{mounted && canDictate() && <button type="button" className={talk ? "bt" : "bt ghost"} onClick={speakRaw}>{talk ? "■ Stop speaking" : "🎤 Speak it"}</button>}<button type="button" className="bt" onClick={structure}>Make the table</button></div>
      </div>
      <div className="grid">
        {isInvoice && <p className="muted" style={{ margin: "0 0 .3rem" }}>Amount fills itself from Quantity × Unit price.</p>}
        <table>
          <thead><tr>{d.numbered && <th className="no"><span className="nobox" style={{ background: L.headFill ? rgbs(L.headFill) : "transparent", color: rgbs(L.headText) }}>No.</span></th>}{d.cols.map((c, i) => <th key={c.id}><input className="cell head" aria-label={`Column ${i + 1} name`} value={c.name} onChange={(e) => col(i, { name: e.target.value })} maxLength={30} style={{ background: L.headFill ? rgbs(L.headFill) : "transparent", color: rgbs(L.headText), borderBottom: L.headLine ? `3px solid ${rgbs(L.headLine)}` : undefined }} /></th>)}<th className="x" /></tr></thead>
          <tbody>{d.rows.map((r, ri) => <tr key={ri} style={{ background: ri % 2 && L.stripe ? rgbs(L.stripe) : undefined }}>{d.numbered && <td className="no"><span className="nobox">{ri + 1}</span></td>}{d.cols.map((c, ci) => <td key={c.id}><input className="cell" aria-label={`${c.name || "Column"} row ${ri + 1}`} inputMode={c.type === "text" ? "text" : "decimal"} value={r[ci] || ""} onChange={(e) => cell(ri, ci, e.target.value)} onDoubleClick={() => setBig({ r: ri, c: ci })} style={{ textAlign: c.type === "text" ? "left" : "right" }} /></td>)}
            <td className="x"><button type="button" className="bt ghost sm" aria-label={`Remove row ${ri + 1}`} onClick={() => delRow(ri)}>✕</button></td></tr>)}</tbody>
          {d.totals && money && <tfoot><tr>{d.numbered && <td />}{d.cols.map((c, i) => { const t = colTotal(d, i); const firstText = d.cols.findIndex((x) => x.type === "text"); return <td key={c.id} style={{ fontWeight: 700, textAlign: c.type === "text" ? "left" : "right", padding: ".35rem .3rem", overflowWrap: "anywhere" }}>{i === firstText ? "Total" : t === null ? "" : fmt(t, c.type, d.currency)}</td>; })}<td /></tr></tfoot>}
        </table>
      </div>
      <div className="row2"><button type="button" className="bt ghost" onClick={addRow}>＋ Row</button><button type="button" className="bt ghost" onClick={addCol}>＋ Column</button></div>
      <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Tap a box twice to make it big for a long description. Tap it twice again to shrink it.</p>
      <div className="card" style={{ padding: ".6rem", display: "grid", gap: ".5rem" }}>
        <strong>How it looks</strong>
        <div className="chips" role="group" aria-label="Table look">{TSTYLES.map(([k, n]) => <button key={k} type="button" aria-pressed={(d.style || "solid") === k} className={(d.style || "solid") === k ? "bt sm" : "bt ghost sm"} onClick={() => set({ style: k as TStyle })}>{n}</button>)}</div>
        <div className="row2"><label style={{ margin: 0 }}>Colour <input type="color" aria-label="Table colour" value={d.accent} onChange={(e) => set({ accent: e.target.value })} style={{ width: 48, height: 34, padding: 2 }} /></label>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 20, height: 20 }} checked={!!d.numbered} onChange={(e) => set({ numbered: e.target.checked })} />Number the rows (1, 2, 3…)</label></div>
      </div>
      <details open={colsOpen} onToggle={(e) => setColsOpen((e.target as HTMLDetailsElement).open)}><summary>Columns: remove, words or numbers</summary>
        {d.cols.map((c, i) => <div key={c.id} className="colset"><span style={{ flex: "1 1 90px", overflowWrap: "anywhere" }}>{c.name || `Column ${i + 1}`}</span>
          <select aria-label={`Column ${i + 1} kind`} value={c.type} onChange={(e) => col(i, { type: e.target.value as ColType })}><option value="text">Words</option><option value="number">Number</option><option value="money">Money</option></select>
          {c.type !== "text" && <label><input type="checkbox" checked={c.sum !== false} onChange={(e) => col(i, { sum: e.target.checked })} />Add up</label>}
          {d.cols.length > 1 && <button type="button" className="bt ghost sm" aria-label={`Remove column ${i + 1}`} onClick={() => delCol(i)} style={{ margin: 0 }}>Remove</button>}</div>)}
      </details>
      <details open={moreOpen} onToggle={(e) => setMoreOpen((e.target as HTMLDetailsElement).open)}><summary>More: totals, money sign</summary>
        <div style={{ display: "grid", gap: ".5rem", paddingTop: ".4rem" }}>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 20, height: 20 }} checked={d.totals} onChange={(e) => set({ totals: e.target.checked })} />Show totals</label>
          {mode === "page" && <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: 20, height: 20 }} checked={d.landscape} onChange={(e) => set({ landscape: e.target.checked })} />Wide page</label>}
          <div className="row2">
          <label style={{ margin: 0 }}>Money sign <select value={d.currency} onChange={(e) => set({ currency: e.target.value })} style={{ width: "auto", margin: 0 }}><option value="₦">₦ Naira</option><option value="$">$ Dollar</option><option value="£">£ Pound</option><option value="">None</option></select></label></div>
        </div>
      </details>
      {mode === "doc" ? <div className="row2" style={{ position: "sticky", bottom: 0, background: "#fff", padding: ".4rem 0" }}>
        <button type="button" className="bt ghost" onClick={() => setCalc(true)}>🧮 Do calculations (Excel)</button><button type="button" className="bt" onClick={() => onUse?.(d)}>{initial ? "✓ Update the table in my document" : "✓ Put the table in my document"}</button>{onCancel && <button type="button" className="bt ghost" onClick={onCancel}>Cancel</button>}</div>
      : <div className="row2">
        <button type="button" className="bt ghost" onClick={() => setCalc(true)}>🧮 Do calculations (Excel)</button><button type="button" className="bt" onClick={save}>Save this table</button><button type="button" className="bt ghost" onClick={() => setPrev(true)}>Preview and download</button><button type="button" className="bt ghost" onClick={pdf}>Download PDF</button><button type="button" className="bt ghost" onClick={csv}>Download for Excel</button></div>}
      {big && d.cols[big.c] && <div role="dialog" aria-modal="true" aria-label="Write in this box" onKeyDown={(e) => e.key === "Escape" && setBig(null)} style={{ position: "fixed", inset: 0, zIndex: 160, background: "rgba(10,30,25,.65)", display: "grid", placeItems: "center", padding: ".7rem" }}>
        <div style={{ background: "#fff", color: "#14201b", borderRadius: 16, padding: ".8rem", width: "100%", maxWidth: 560, display: "grid", gap: ".5rem" }}>
          <strong>{d.cols[big.c].name || `Column ${big.c + 1}`} · row {big.r + 1}</strong>
          <textarea autoFocus aria-label="Big box" rows={8} value={d.rows[big.r]?.[big.c] || ""} onChange={(e) => cell(big.r, big.c, e.target.value)} onDoubleClick={() => setBig(null)} style={{ width: "100%", margin: 0, fontSize: "1rem" }} />
          <div className="row2"><button type="button" className="bt" onClick={() => setBig(null)}>✓ Done, make it small again</button></div>
        </div></div>}
      {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      {prev && <OutputSheet name={d.title} make={() => tablePdf(d)} word={async () => (await import("../lib/tabledocx")).tableDocx(d)} excel={async () => tableXlsx(d)} onClose={() => setPrev(false)} />}
      {calc && <TableCalc d={d} onClose={() => setCalc(false)} onUse={(rows) => { setD((x) => ({ ...x, rows })); setMsg("The calculated numbers are now in your table."); }} />}
    </div>
  );
}
