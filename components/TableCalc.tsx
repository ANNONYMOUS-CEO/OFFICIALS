"use client";
import { useRef, useState } from "react";
import { useBackLayer } from "../lib/backlayer";
import { download } from "../lib/scan";
import { tableXlsx } from "../lib/xlsx";
import { num, type TableDoc } from "../lib/tablepdf";
/** A separate Excel-style copy of the table: tap a cell twice, pick add / minus / times / divide / percent, say which cells, and accept. The table itself is not touched until the person says so. */
type Op = "add" | "sub" | "mul" | "div" | "pct" | "of" | "avg" | "max" | "min" | "count";
const OPS: [Op, string, string][] = [["add", "Add", "+"], ["sub", "Minus", "−"], ["mul", "Multiply", "×"], ["div", "Divide", "÷"], ["of", "Percent of", "% of"], ["pct", "Percentage", "%"], ["avg", "Average", "avg"], ["max", "Biggest", "max"], ["min", "Smallest", "min"], ["count", "Count", "#"]];
type Cell = [number, number]; type F = { op: Op; cells: Cell[] };
const key = (r: number, c: number) => `${r},${c}`; const colName = (c: number) => String.fromCharCode(65 + (c % 26));
export function evalF(f: F, val: (r: number, c: number) => number): number {
  const v = f.cells.map(([r, c]) => val(r, c)); const a = v[0] ?? 0;
  switch (f.op) {
    case "add": return v.reduce((x, y) => x + y, 0);
    case "sub": return v.slice(1).reduce((x, y) => x - y, a);
    case "mul": return v.length ? v.reduce((x, y) => x * y, 1) : 0;
    case "div": return v.slice(1).reduce((x, y) => (y === 0 ? NaN : x / y), a);
    case "of": return v.length > 1 && v[1] !== 0 ? (a / v[1]) * 100 : NaN;        // A is what percent of B
    case "pct": return v.length > 1 ? (a / 100) * v[1] : NaN;                      // A percent of B
    case "avg": return v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0;
    case "max": return v.length ? Math.max(...v) : 0; case "min": return v.length ? Math.min(...v) : 0; case "count": return v.length;
  }
}
const fmtN = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "Error");
export default function TableCalc({ d, onClose, onUse }: { d: TableDoc; onClose: () => void; onUse: (rows: string[][]) => void }) {
  useBackLayer(true, onClose);
  const [rows, setRows] = useState<string[][]>(() => d.rows.map((r) => [...r])); const [fs, setFs] = useState<Record<string, F>>({});
  const [sel, setSel] = useState<Cell | null>(null); const [op, setOp] = useState<Op | null>(null); const [scope, setScope] = useState<"two" | "row" | "col" | "block">("two"); const [msg, setMsg] = useState("");
  const [a, setA] = useState<Cell | null>(null); const [b, setB] = useState<Cell | null>(null); const [pick, setPick] = useState<"a" | "b" | null>(null);
  const [rw, setRw] = useState("1"); const [r1, setR1] = useState("1"); const [r2, setR2] = useState(String(d.rows.length)); const [cl, setCl] = useState("1"); const [c1, setC1] = useState("1"); const [c2, setC2] = useState(String(d.cols.length));
  const last = useRef({ k: "", t: 0 }); const nr = rows.length, nc = d.cols.length;
  const val = (r: number, c: number, depth = 0): number => { const f = fs[key(r, c)]; if (f && depth < 8) return evalF(f, (rr, cc) => val(rr, cc, depth + 1)); return num(rows[r]?.[c] ?? ""); };
  const show = (r: number, c: number) => (fs[key(r, c)] ? fmtN(val(r, c)) : rows[r]?.[c] ?? "");
  function cells(): Cell[] | string {
    const n = (s: string) => Math.max(1, parseInt(s) || 1);
    if (scope === "two") { if (!a || !b) return "Pick the two cells first."; return [a, b]; }
    if (scope === "row") { const r = n(rw) - 1, x = n(c1) - 1, y = n(c2) - 1; if (r >= nr || x >= nc || y >= nc) return "That row or column is not in the table."; return Array.from({ length: Math.abs(y - x) + 1 }, (_, i) => [r, Math.min(x, y) + i] as Cell); }
    if (scope === "col") { const c = n(cl) - 1, x = n(r1) - 1, y = n(r2) - 1; if (c >= nc || x >= nr || y >= nr) return "That row or column is not in the table."; return Array.from({ length: Math.abs(y - x) + 1 }, (_, i) => [Math.min(x, y) + i, c] as Cell); }
    const x1 = n(r1) - 1, x2 = n(r2) - 1, y1 = n(c1) - 1, y2 = n(c2) - 1; if (Math.max(x1, x2) >= nr || Math.max(y1, y2) >= nc) return "That block is not in the table.";
    const out: Cell[] = []; for (let r = Math.min(x1, x2); r <= Math.max(x1, x2); r++) for (let c = Math.min(y1, y2); c <= Math.max(y1, y2); c++) out.push([r, c]); return out;
  }
  const chosen = op && sel ? cells() : null;
  const preview = (() => { if (!op || !sel || !chosen || typeof chosen === "string") return typeof chosen === "string" ? chosen : ""; const w = chosen.filter(([r, c]) => !(r === sel[0] && c === sel[1])); return `${OPS.find((o) => o[0] === op)![1]} ${w.length} cell${w.length === 1 ? "" : "s"} = ${fmtN(evalF({ op, cells: w }, (r, c) => val(r, c)))}`; })();
  function tap(r: number, c: number) {
    if (pick) { (pick === "a" ? setA : setB)([r, c]); setPick(null); return; }
    const now = Date.now(), k = key(r, c); const dbl = last.current.k === k && now - last.current.t < 400; last.current = { k, t: now };
    setSel([r, c]); if (dbl) { setMsg(`The answer will go in row ${r + 1}, column ${c + 1}. Pick what to do below.`); setTimeout(() => document.getElementById("calcpanel")?.scrollIntoView({ block: "nearest" }), 50); }
  }
  function accept() {
    if (!op || !sel || !chosen || typeof chosen === "string") { setMsg(typeof chosen === "string" ? chosen : "Pick what to do first."); return; }
    const w = chosen.filter(([r, c]) => !(r === sel[0] && c === sel[1])); if (!w.length) { setMsg("The answer cell cannot be the only cell used."); return; }
    setFs((x) => ({ ...x, [key(sel[0], sel[1])]: { op, cells: w } })); setMsg(`Done: ${preview}.`);
  }
  const result = () => rows.map((r, i) => r.map((_, j) => show(i, j)));
  const num2 = (v: string, set: (x: string) => void, label: string) => <label style={{ margin: 0, fontSize: ".85rem" }}>{label}<input aria-label={label} inputMode="numeric" value={v} onChange={(e) => set(e.target.value.replace(/\D/g, ""))} style={{ margin: 0, width: 64 }} /></label>;
  const slot = (v: Cell | null, id: "a" | "b", label: string) => <span style={{ display: "flex", gap: ".3rem", alignItems: "center" }}><button type="button" className={pick === id ? "bt sm" : "bt ghost sm"} aria-label={`Tap ${label}`} onClick={() => setPick(pick === id ? null : id)} style={{ margin: 0 }}>{pick === id ? "Tap it in the table…" : `Tap ${label}`}</button><b>{v ? `row ${v[0] + 1}, col ${v[1] + 1}` : "not picked"}</b></span>;
  return <div className="sheet" role="dialog" aria-modal="true" aria-label="Do calculations" style={{ zIndex: 210 }}>
    <div className="sheet-in" style={{ maxWidth: "46rem", display: "grid", gap: ".6rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>Do calculations</h2><button type="button" className="bt ghost sm" aria-label="Close the calculations" onClick={onClose}>✕</button></div>
      <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>This is a separate copy of your table, so your table is not changed. Tap a box twice to put an answer there.</p>
      <div style={{ overflow: "auto", maxHeight: "40vh", border: "1px solid #d6dfdb", borderRadius: 8 }}>
        <table style={{ borderCollapse: "collapse", fontSize: ".9rem" }}><thead><tr><th style={{ padding: 4 }}></th>{d.cols.map((c, j) => <th key={c.id} style={{ padding: 4, background: "#eef3f1", whiteSpace: "nowrap" }}>{j + 1} · {c.name}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><th style={{ padding: 4, background: "#eef3f1" }}>{i + 1}</th>{r.map((_, j) => { const isSel = sel && sel[0] === i && sel[1] === j; const isF = !!fs[key(i, j)]; return <td key={j} data-cell={`${i + 1}-${j + 1}`} onClick={() => tap(i, j)} style={{ border: "1px solid #d6dfdb", padding: "6px 8px", minWidth: 74, cursor: "pointer", background: isSel ? "#d9efe8" : isF ? "#fff7d6" : pick && (a?.[0] === i && a?.[1] === j || b?.[0] === i && b?.[1] === j) ? "#e4e8ff" : undefined, outline: isSel ? "2px solid #0f6b56" : undefined }}>{show(i, j)}</td>; })}</tr>)}</tbody></table></div>
      <div id="calcpanel" className="card" style={{ padding: ".6rem", display: "grid", gap: ".5rem" }}>
        <b>{sel ? `Answer goes in row ${sel[0] + 1}, column ${sel[1] + 1}` : "Tap a box twice to choose where the answer goes"}</b>
        <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }} role="group" aria-label="What to do">{OPS.map(([o, l, s]) => <button key={o} type="button" className={op === o ? "bt sm" : "bt ghost sm"} aria-pressed={op === o} onClick={() => setOp(o)} style={{ margin: 0 }}>{s} {l}</button>)}</div>
        {op && <>
          <div style={{ display: "flex", gap: ".35rem", flexWrap: "wrap" }} role="group" aria-label="Which cells">{([["two", "Two cells"], ["row", "A whole row"], ["col", "A whole column"], ["block", "From one box to another"]] as const).map(([s, l]) => <button key={s} type="button" className={scope === s ? "bt sm" : "bt ghost sm"} aria-pressed={scope === s} onClick={() => setScope(s)} style={{ margin: 0 }}>{l}</button>)}</div>
          {scope === "two" && <div style={{ display: "grid", gap: ".3rem" }}>{slot(a, "a", "the first cell")}{slot(b, "b", "the second cell")}</div>}
          {scope === "row" && <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", alignItems: "end" }}>{num2(rw, setRw, "Row")}{num2(c1, setC1, "From column")}{num2(c2, setC2, "To column")}</div>}
          {scope === "col" && <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", alignItems: "end" }}>{num2(cl, setCl, "Column")}{num2(r1, setR1, "From row")}{num2(r2, setR2, "To row")}</div>}
          {scope === "block" && <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", alignItems: "end" }}>{num2(r1, setR1, "From row")}{num2(c1, setC1, "From column")}{num2(r2, setR2, "To row")}{num2(c2, setC2, "To column")}</div>}
          <p role="status" style={{ margin: 0 }}>{sel ? preview : "Tap a box twice first."}</p>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={accept}>✓ Accept</button><button type="button" className="bt ghost" onClick={() => { setOp(null); setMsg(""); }}>Cancel</button></div></>}
        {msg && <p role="status" className="muted" style={{ margin: 0 }}>{msg}</p>}
      </div>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
        <button type="button" className="bt ghost" onClick={() => { const nf = { ...fs }; if (sel) delete nf[key(sel[0], sel[1])]; setFs(nf); }} disabled={!sel || !fs[sel ? key(sel[0], sel[1]) : ""]}>Clear this answer</button>
        <button type="button" className="bt ghost" onClick={() => { try { download(tableXlsx({ ...d, rows: result() }), `${(d.title || "table").replace(/[^A-Za-z0-9]+/g, "-")}-calculated.xlsx`); } catch (e) { setMsg((e as Error).message); } }}>Download as Excel</button>
        <button type="button" className="bt" aria-label="Put these numbers into my table" onClick={() => { onUse(result()); onClose(); }}>Put these numbers into my table</button></div>
    </div></div>;
}
