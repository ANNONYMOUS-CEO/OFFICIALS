"use client";
import VoiceBar from "./VoiceBar";
import { useEffect, useRef, useState } from "react";
import { FILTERS, applyFilter, download, loadScaled, makeZip, dataUrlBytes, rotate, toJpeg, crop, autoTrim, brighten, NO_TRIM, type Trim, type Filter } from "../lib/scan";
import { renderPdf } from "../lib/pdfpreview";
import { scansDocx } from "../lib/scandocx";
import { addScanFile } from "../lib/myfiles";
import { loadMine } from "../lib/mydetails";
import { readText } from "../lib/ocr";
import { buildFitted, type CoverStyle, type Paper, type PackItem, type PackOpts } from "../lib/packpdf";

type Pg = { kind: "page"; id: string; raw: HTMLCanvasElement; rot: number; trim: Trim; filter: Filter; bright: number; canvas: HTMLCanvasElement; thumb: string };
type Hd = { kind: "heading"; id: string; text: string };
type Item = Pg | Hd;
const uid = () => Math.random().toString(36).slice(2, 9);
const SIZES = [{ v: 0, l: "Best quality" }, { v: 2, l: "Under 2 MB" }, { v: 1, l: "Under 1 MB" }, { v: 0.5, l: "Under 500 KB" }];
const KITS: Record<string, { label: string; title: string; heads: string[] }> = {
  company: { label: "Company profile", title: "Company profile", heads: ["About the company", "CAC certificate of incorporation", "CAC status report", "Tax clearance and TIN", "Directors and key staff", "Completed projects", "Letters of award and recommendation", "Licences and professional certificates", "Equipment and premises", "Contact and bank details"] },
  tender: { label: "Tender or bid pack", title: "Tender submission", heads: ["Cover letter", "CAC certificate", "Tax clearance (last 3 years)", "VAT registration", "Pension and ITF compliance", "Company profile", "Experience: similar jobs done", "Technical staff and CVs", "Equipment list", "Financial statements and bank reference"] },
  person: { label: "My credentials", title: "My credentials", heads: ["CV", "Degree and school certificates", "Professional certificates", "Reference and award letters", "Samples of my work"] },
};
const COVERS: [CoverStyle, string][] = [["none", "No cover"], ["plain", "Plain"], ["band", "Colour band"], ["dark", "Dark"], ["gold", "Gold frame"]];
const PAPERS: [Paper, string][] = [["white", "White"], ["cream", "Cream"], ["grey", "Light grey"], ["tint", "Soft colour"]];

function render(raw: HTMLCanvasElement, rot: number, f: Filter, tr: Trim = NO_TRIM, br = 0) { const r = crop(rotate(raw, rot), tr); const c = brighten(applyFilter(r, f), br); return { canvas: c, thumb: toJpeg(c, 360, 0.6) }; }

export default function ScanPack({ embedded = false }: { embedded?: boolean }) {
  const [items, setItems] = useState<Item[]>([]); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const [title, setTitle] = useState(""); const [subtitle, setSubtitle] = useState(""); const [cover, setCover] = useState<CoverStyle>("plain");
  const [numbers, setNumbers] = useState(true); const [contents, setContents] = useState(true); const [paper, setPaper] = useState<Paper>("white");
  const [accent, setAccent] = useState("#0f6b56"); const [limit, setLimit] = useState(0); const [defFilter, setDefFilter] = useState<Filter>("clean");
  const [edit, setEdit] = useState<string | null>(null); const fileRef = useRef<HTMLInputElement>(null); const camRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const k = new URLSearchParams(location.search).get("kit"); if (k && KITS[k]) { useKit(k); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pages = items.filter((i): i is Pg => i.kind === "page");

  async function add(files: FileList | null) {
    if (!files?.length) return; setErr(""); setNote("");
    const made: Pg[] = [];
    for (let n = 0; n < files.length; n++) {
      setBusy(`Preparing page ${n + 1} of ${files.length}…`);
      try {
        if (files[n].type === "application/pdf" || /\.pdf$/i.test(files[n].name)) { setBusy(`Opening ${files[n].name}…`); const cs = await renderPdf(files[n], 1500); for (const raw of cs) made.push({ kind: "page", id: uid(), raw, rot: 0, trim: NO_TRIM, filter: "original", bright: 0, ...render(raw, 0, "original") }); continue; }
        if (/\.(docx?|xlsx?|pptx?)$/i.test(files[n].name)) { setErr(`"${files[n].name}" is a Word or Excel file. I cannot open those here yet. Save it as a PDF first, then pick the PDF.`); continue; }
        const raw = await loadScaled(files[n]); const r = render(raw, 0, defFilter); made.push({ kind: "page", id: uid(), raw, rot: 0, trim: NO_TRIM, filter: defFilter, bright: 0, ...r }); }
      catch { setErr(`"${files[n].name}" is not a picture. Use a photo or a JPG/PNG file.`); }
    }
    setItems((l) => [...l, ...made]); setBusy("");
    if (fileRef.current) fileRef.current.value = ""; if (camRef.current) camRef.current.value = "";
  }
  const [target, setTarget] = useState<string | null>(null); const tgtRef = useRef<HTMLInputElement>(null); const tgtCam = useRef<HTMLInputElement>(null);
  async function addHere(list: FileList | null, hid: string) {
    const files = list ? Array.from(list) : []; if (!files.length) return; setBusy("Preparing pages…"); const made: Pg[] = [];
    for (let n = 0; n < files.length; n++) { try { const raw = await loadScaled(files[n]); made.push({ kind: "page", id: uid(), raw, rot: 0, trim: NO_TRIM, filter: defFilter, bright: 0, ...render(raw, 0, defFilter) }); } catch { setErr(`"${files[n].name}" is not a picture.`); } }
    setItems((l) => { const i = l.findIndex((x) => x.id === hid); let j = i + 1; while (j < l.length && l[j].kind === "page") j++; return [...l.slice(0, j), ...made, ...l.slice(j)]; }); setBusy("");
  }
  const useKit = (k: string) => { const kit = KITS[k]; if (!kit) return; setTitle((t) => t || kit.title); setItems((l) => [...l, ...kit.heads.map((text) => ({ kind: "heading" as const, id: uid(), text }))]); };
  const patch = (id: string, p: Partial<Pg>) => setItems((l) => l.map((i) => (i.id === id && i.kind === "page" ? { ...i, ...p } : i)));
  function change(id: string, up: { rot?: number; filter?: Filter; trim?: Trim; bright?: number }) {
    const pg = pages.find((p) => p.id === id); if (!pg) return; const rot = up.rot ?? pg.rot; const filter = up.filter ?? pg.filter; const trim = up.trim ?? (up.rot !== undefined ? NO_TRIM : pg.trim); const bright = up.bright ?? pg.bright;
    setBusy("Updating…"); setTimeout(() => { patch(id, { rot, filter, trim, bright, ...render(pg.raw, rot, filter, trim, bright) }); setBusy(""); }, 20);
  }
  const move = (id: string, d: number) => setItems((l) => { const i = l.findIndex((x) => x.id === id), j = i + d; if (i < 0 || j < 0 || j >= l.length) return l; const c = [...l]; [c[i], c[j]] = [c[j], c[i]]; return c; });
  const remove = (id: string) => setItems((l) => l.filter((x) => x.id !== id));
  const addHeading = () => setItems((l) => [...l, { kind: "heading", id: uid(), text: "" }]);
  const setHead = (id: string, text: string) => setItems((l) => l.map((i) => (i.id === id && i.kind === "heading" ? { ...i, text } : i)));

  const opts = (): PackOpts => ({ title: title.trim() || "Document pack", subtitle: subtitle.trim(), cover, numbers, contents, paper, accent, maxMB: limit });
  const toPack = (): PackItem[] => items.map((i) => (i.kind === "heading" ? i : { kind: "page" as const, id: i.id, canvas: i.canvas }));
  const base = (title.trim() || "documents").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "documents";

  async function makePdf() {
    if (!pages.length) { setErr("Add at least one page first."); return; }
    setBusy("Making your PDF…"); setErr(""); setNote("");
    try {
      const b = await buildFitted(toPack(), opts()); download(b.blob, `${base}.pdf`);
      const mb = (b.blob.size / 1e6).toFixed(2);
      setNote(b.fits ? `Done: ${b.pages} pages, ${mb} MB.` : `Made ${b.pages} pages but it is ${mb} MB, which is over your limit. Remove a few pages or choose a larger limit.`);
    } catch (e) { setErr((e as Error).message || "Could not make the PDF"); } finally { setBusy(""); }
  }
  async function makeZipFile() {
    if (!pages.length) { setErr("Add at least one page first."); return; }
    setBusy("Packing pictures…"); setErr("");
    try { const files = pages.map((p, n) => ({ name: `${String(n + 1).padStart(2, "0")}.jpg`, data: dataUrlBytes(toJpeg(p.canvas, 1700, 0.85)) })); download(makeZip(files), `${base}-pictures.zip`); setNote(`Done: ${files.length} pictures in one ZIP.`); }
    catch (e) { setErr((e as Error).message || "Could not make the ZIP"); } finally { setBusy(""); }
  }
  async function makeWordFile() {
    if (!pages.length) { setErr("Add at least one page first."); return; }
    setBusy("Making the Word file…"); setErr("");
    try { download(await scansDocx(pages.map((p) => p.canvas)), `${base}.docx`); setNote(`Done: ${pages.length} pages as pictures in a Word file.`); } catch (e) { setErr((e as Error).message || "Could not make the Word file"); } finally { setBusy(""); }
  }
  async function saveToFiles() {
    if (!pages.length) { setErr("Add at least one page first."); return; }
    setBusy("Saving in My files…"); setErr("");
    try { const b = await buildFitted(toPack(), opts()); await addScanFile(title.trim() || "Scanned document", b.pages, b.blob); setNote(`Saved in My files: ${b.pages} pages, ${(b.blob.size / 1e6).toFixed(2)} MB. It stays on this device.`); } catch (e) { setErr((e as Error).message || "Could not save it here"); } finally { setBusy(""); }
  }
  const [ocr, setOcr] = useState<{ text: string; conf: number } | null>(null); const [ocrBusy, setOcrBusy] = useState("");
  async function read(p: Pg) { setOcr(null); setOcrBusy("Loading the reader (first time only)…"); try { const r = await readText(p.canvas, (x) => setOcrBusy(`Reading… ${Math.round(x * 100)}%`)); setOcr({ text: r.text, conf: r.confidence }); } catch { setErr("Could not read this page. Try Clean or Black & white first."); } finally { setOcrBusy(""); } }
  const cur = edit ? pages.find((p) => p.id === edit) : null; let n = 0;

  return (
    <main className={embedded ? undefined : "wrap"} style={embedded ? undefined : { maxWidth: 880 }}>
      {!embedded && <h1>Scan and pack</h1>}
      <p className="muted">Snap or pick your papers, clean them, put them in order and get one neat numbered PDF. It all happens on your device: nothing is uploaded, there is no watermark and no limit.</p>
      <section className="card">
        <div style={{ display: "flex", flexWrap: "wrap", gap: ".5rem" }}>
          <label className="bt" style={{ cursor: "pointer", margin: 0 }}>Snap a page<input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => add(e.target.files)} /></label>
          <label className="bt ghost" style={{ cursor: "pointer", margin: 0 }}>Pick pictures or a PDF<input ref={fileRef} type="file" accept="image/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx" multiple hidden aria-label="Pick pictures or a PDF" onChange={(e) => add(e.target.files)} /></label>
          <button type="button" className="bt ghost" onClick={addHeading}>Add a section name</button>
        </div>
        {items.length === 0 && <label style={{ marginTop: ".6rem" }}>Or start from a checklist
          <select value="" onChange={(e) => useKit(e.target.value)}><option value="">Choose…</option>{Object.entries(KITS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>}
        <label style={{ marginTop: ".6rem" }}>Clean new pages as
          <select value={defFilter} onChange={(e) => setDefFilter(e.target.value as Filter)}>{FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
        </label>
        {busy && <p className="muted" role="status">{busy}</p>}
        {err && <p className="err" role="alert">{err}</p>}
      </section>

      {items.length > 0 && <section className="card" style={{ marginTop: ".8rem" }}>
        <h2 style={{ marginTop: 0 }}>Your pages ({pages.length})</h2>
        <p className="muted" style={{ marginTop: 0 }}>Use the arrows to reorder. A section name appears above the page that follows it and in the contents.</p>
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: ".5rem" }}>
          {items.map((it, i) => it.kind === "heading" ? (
            <li key={it.id} style={{ display: "flex", gap: ".4rem", alignItems: "center", background: "#eef5f2", padding: ".4rem", borderRadius: 8 }}>
              <input aria-label="Section name" value={it.text} onChange={(e) => setHead(it.id, e.target.value)} placeholder="Section name, for example Certificates" maxLength={60} style={{ margin: 0, flex: 1 }} />
              <label className="bt ghost" style={{ cursor: "pointer", margin: 0 }} aria-label={`Add pages to ${it.text || "this section"}`}>＋ Pages<input type="file" accept="image/*" multiple hidden onChange={(e) => { addHere(e.target.files, it.id); e.target.value = ""; }} /></label>
              <button type="button" className="bt ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(it.id, -1)}>↑</button>
              <button type="button" className="bt ghost" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(it.id, 1)}>↓</button>
              <button type="button" className="bt ghost" aria-label="Remove section name" onClick={() => remove(it.id)}>✕</button>
            </li>
          ) : (
            <li key={it.id} style={{ display: "flex", gap: ".6rem", alignItems: "center", border: "1px solid #d6dfdb", padding: ".4rem", borderRadius: 8 }}>
              <button type="button" onClick={() => setEdit(it.id)} aria-label={`Edit page ${++n}`} style={{ border: 0, padding: 0, background: "none" }}><img src={it.thumb} alt={`Page ${n}`} style={{ width: 64, height: 86, objectFit: "contain", background: "#fff", border: "1px solid #d6dfdb" }} /></button>
              <div style={{ flex: 1 }}><b>Page {n}</b><br /><span className="muted">{FILTERS.find((f) => f.id === it.filter)?.label}{it.rot ? ` · turned ${it.rot * 90}°` : ""}</span></div>
              <button type="button" className="bt ghost" onClick={() => setEdit(it.id)}>Edit</button>
              <button type="button" className="bt ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(it.id, -1)}>↑</button>
              <button type="button" className="bt ghost" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(it.id, 1)}>↓</button>
              <button type="button" className="bt ghost" aria-label="Remove page" onClick={() => remove(it.id)}>✕</button>
            </li>
          ))}
        </ul>
      </section>}

      {cur && <div className="sheet-back" role="dialog" aria-label="Edit page" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 80, display: "grid", placeItems: "center", padding: ".6rem" }}>
        <div className="card" style={{ maxWidth: 520, width: "100%", maxHeight: "94vh", overflow: "auto" }}>
          <img src={toJpeg(cur.canvas, 900, 0.8)} alt="Page preview" style={{ width: "100%", maxHeight: "52vh", objectFit: "contain", background: "#fff", border: "1px solid #d6dfdb" }} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem", marginTop: ".6rem" }}>
            {FILTERS.map((f) => <button key={f.id} type="button" className={cur.filter === f.id ? "bt" : "bt ghost"} onClick={() => change(cur.id, { filter: f.id })}>{f.label}</button>)}
          </div>
          <label style={{ margin: ".5rem 0 0" }}>Brightness {cur.bright > 0 ? "+" : ""}{cur.bright}<input type="range" aria-label="Brightness" min={-50} max={50} step={5} value={cur.bright} onChange={(e) => patch(cur.id, { bright: Number(e.target.value) })} onPointerUp={(e) => change(cur.id, { bright: Number((e.target as HTMLInputElement).value) })} onKeyUp={(e) => change(cur.id, { bright: Number((e.target as HTMLInputElement).value) })} /></label>
          <details style={{ marginTop: ".4rem" }}><summary style={{ cursor: "pointer", minHeight: 36, display: "flex", alignItems: "center", fontWeight: 600 }}>Cut the edges myself</summary>
            {([["l", "Left"], ["t", "Top"], ["r", "Right"], ["b", "Bottom"]] as [keyof Trim, string][]).map(([k, lab]) => <label key={k} style={{ margin: ".2rem 0" }}>{lab} {Math.round(cur.trim[k])}%<input type="range" aria-label={`Cut from the ${lab.toLowerCase()}`} min={0} max={40} step={1} value={cur.trim[k]} onChange={(e) => patch(cur.id, { trim: { ...cur.trim, [k]: Number(e.target.value) } })} onPointerUp={(e) => change(cur.id, { trim: { ...cur.trim, [k]: Number((e.target as HTMLInputElement).value) } })} onKeyUp={(e) => change(cur.id, { trim: { ...cur.trim, [k]: Number((e.target as HTMLInputElement).value) } })} /></label>)}
          </details>
          <div style={{ display: "flex", gap: ".4rem", marginTop: ".5rem", flexWrap: "wrap" }}>
            <button type="button" className="bt ghost" onClick={() => change(cur.id, { rot: 0, filter: "original", trim: NO_TRIM, bright: 0 })}>↺ Back to how I snapped it</button>
            <button type="button" className="bt ghost" onClick={() => change(cur.id, { trim: autoTrim(rotate(cur.raw, cur.rot)) })}>Trim edges</button>
            <button type="button" className="bt ghost" disabled={!(cur.trim.l || cur.trim.t || cur.trim.r || cur.trim.b)} onClick={() => change(cur.id, { trim: NO_TRIM })}>Undo trim</button>
          </div>
          <div style={{ display: "flex", gap: ".4rem", marginTop: ".5rem" }}>
            <button type="button" className="bt ghost" onClick={() => change(cur.id, { rot: cur.rot + 3 })}>↺ Turn left</button>
            <button type="button" className="bt ghost" onClick={() => change(cur.id, { rot: cur.rot + 1 })}>↻ Turn right</button>
            <button type="button" className="bt" style={{ marginLeft: "auto" }} onClick={() => { setEdit(null); setOcr(null); }}>Done</button>
          </div>
          <div style={{ marginTop: ".6rem" }}>
            <button type="button" className="bt ghost" disabled={!!ocrBusy} onClick={() => read(cur)}>Read the text</button>
            {ocrBusy && <span className="muted" role="status"> {ocrBusy}</span>}
            {ocr && <div style={{ marginTop: ".5rem" }}>
              {ocr.text ? <>
                <p className="muted" style={{ margin: ".2rem 0" }}>{ocr.conf >= 75 ? "Looks clear." : "Not very sure about this one. Check it before you use it."} Handwriting is read poorly; typed or printed pages work best.</p>
                <textarea aria-label="Text read from the page" rows={6} value={ocr.text} onChange={(e) => setOcr({ ...ocr, text: e.target.value })} /><VoiceBar value={ocr.text} onChange={(v) => { setOcr({ ...ocr, text: v }); }} showResult={false} />
                <div style={{ display: "flex", gap: ".4rem", marginTop: ".3rem" }}>
                  <button type="button" className="bt ghost sm" onClick={() => navigator.clipboard?.writeText(ocr.text)}>Copy</button>
                  <a className="bt ghost sm" href="/studio/editor?space=personal&tpl=letterhead" onClick={() => { try { sessionStorage.setItem("officials_import_text", ocr.text); } catch {} }}>Put in a letter</a>
                  <button type="button" className="bt ghost sm" onClick={() => download(new Blob([ocr.text], { type: "text/plain" }), `${base}-text.txt`)}>Download .txt</button>
                </div></> : <p className="muted">No text found on this page.</p>}
            </div>}
          </div>
        </div>
      </div>}

      <section className="card" style={{ marginTop: ".8rem" }}>
        <h2 style={{ marginTop: 0 }}>Look of the pack</h2>
        <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Company documents" maxLength={80} /></label>
        <label>Under the title (optional)<input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="For example: Prepared for Ministry of Works" maxLength={100} /></label>
        <button type="button" className="bt ghost sm" onClick={async () => { const m = await loadMine(); if (m) { setTitle((t) => t || `${m.name} documents`); setSubtitle(m.name); } else setErr("Sign in to use your saved details, or type them above."); }}>Use my details</button>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: ".6rem" }}>
          <label>Cover<select value={cover} onChange={(e) => setCover(e.target.value as CoverStyle)}>{COVERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Page background<select value={paper} onChange={(e) => setPaper(e.target.value as Paper)}>{PAPERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Colour<input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} style={{ height: 42, padding: 2 }} /></label>
          <label>File size<select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{SIZES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}</select></label>
        </div>
        <div style={{ display: "flex", gap: "1.2rem", flexWrap: "wrap", margin: ".4rem 0" }}>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={numbers} onChange={(e) => setNumbers(e.target.checked)} />Number the pages</label>
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={contents} onChange={(e) => setContents(e.target.checked)} />Contents page</label>
        </div>
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={makePdf} disabled={!!busy}>Download PDF</button>
          <button type="button" className="bt ghost" onClick={makeZipFile} disabled={!!busy}>Download pictures (ZIP)</button>
          <button type="button" className="bt ghost" onClick={makeWordFile} disabled={!!busy}>Download Word</button>
          <button type="button" className="bt ghost" onClick={saveToFiles} disabled={!!busy}>Save in My files</button>
        </div>
        {note && <p role="status" style={{ marginTop: ".6rem" }}>{note}</p>}
        <p className="safety" role="note" style={{ marginTop: ".6rem" }}>Do not put ID, passport or bank card numbers in a pack you will share. Cover only what the other person needs to see.</p>
      </section>
    </main>
  );
}
