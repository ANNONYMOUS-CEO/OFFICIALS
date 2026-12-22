"use client";
import { LANGS, canDictate, startDictation } from "../lib/dictate";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { api } from "../lib/api";
import { fileToDataUrl } from "../lib/img";
import { FIELD_LABELS, SIZES, TEMPLATES, brandFields, fillText, type Brand, type Element, type Fields, type SizeKey } from "../lib/templates";
import Icon from "./Icon";
import { listClips, type Clip } from "../lib/myfiles";

const PROPS = ["tpl", "role", "qrv"];            // our own settings kept inside the saved design
const FONTS = ["DM Sans", "Fraunces", "Georgia", "Arial", "Times New Roman", "Courier New"];
type FabricMod = typeof import("fabric");

export type Person = { name: string; title: string; staff_id: string; expiry: string; url: string; photo?: string | null };
export type Loaded = { id?: string; name: string; size: SizeKey; w: number; h: number; pages: string[] };

export default function Editor({ space, initial, brand, defaults, stamp, signature, onBrand, startTemplate, people }: {
  space: string; startTemplate?: string; people?: Person[]; initial: Loaded; brand: Brand; defaults: Fields; stamp?: string | null; signature?: string | null; onBrand: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLCanvasElement>(null);
  const fab = useRef<FabricMod | null>(null);
  const cv = useRef<any>(null);
  const hist = useRef<{ stack: string[]; at: number }>({ stack: [], at: -1 });
  const quiet = useRef(false);
  const zoom = useRef(1);
  const [name, setName] = useState(initial.name);
  const [lang, setLang] = useState("en-NG"); const [talk, setTalk] = useState(false); const [talkMsg, setTalkMsg] = useState(""); const stopTalk = useRef<null | (() => void)>(null); const canTalk = canDictate();
  const [size, setSize] = useState<SizeKey>(initial.size);
  const [dim, setDim] = useState({ w: initial.w, h: initial.h });
  const [pages, setPages] = useState<string[]>(initial.pages);
  const [page, setPage] = useState(0);
  const [id, setId] = useState(initial.id);
  const [fields, setFields] = useState<Fields>({ ...defaults, date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) });
  const [tab, setTab] = useState<"design" | "pages" | "fields" | "templates">("design");
  const [sel, setSel] = useState<any>(null);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState(""); const [clips, setClips] = useState<Clip[]>([]);
  const [, tick] = useState(0);
  const all = { ...brandFields(brand), ...fields };

  // ---- history ----
  const snap = useCallback(() => JSON.stringify(cv.current.toObject(PROPS)), []);
  const record = useCallback(() => {
    if (quiet.current || !cv.current) return;
    const h = hist.current; const s = snap();
    if (h.stack[h.at] === s) return;
    h.stack = h.stack.slice(0, h.at + 1); h.stack.push(s); if (h.stack.length > 60) h.stack.shift(); h.at = h.stack.length - 1; tick((n) => n + 1);
  }, [snap]);
  async function load(json: string | null, w = dim.w, h = dim.h) {
    quiet.current = true;
    cv.current.clear(); cv.current.backgroundColor = "#ffffff";
    if (json) await cv.current.loadFromJSON(json);
    fit(w, h); cv.current.renderAll(); quiet.current = false;
  }
  function fit(w: number, h: number) {
    const avail = (wrap.current?.clientWidth || 360) - 8;
    zoom.current = Math.min(1, avail / w);
    cv.current.setDimensions({ width: Math.round(w * zoom.current), height: Math.round(h * zoom.current) });
    cv.current.setZoom(zoom.current);
  }

  // ---- start ----
  useEffect(() => {
    let dead = false;
    (async () => {
      const f = await import("fabric"); if (dead) return; fab.current = f;
      cv.current = new f.Canvas(el.current!, { width: dim.w, height: dim.h, backgroundColor: "#ffffff", preserveObjectStacking: true });
      const c = cv.current;
      ["object:added", "object:modified", "object:removed"].forEach((e) => c.on(e, record));
      const pick = () => { setSel(c.getActiveObject() || null); tick((n) => n + 1); };
      c.on("selection:created", pick); c.on("selection:updated", pick); c.on("selection:cleared", pick); c.on("object:modified", pick);
      await load(pages[0] || null);
      if (people?.length) await buildPeople(people); else if (startTemplate) await applyTemplate(startTemplate);
      try { // text carried over from "Read the text" on Scan and pack: becomes a movable box on the page
        const carried = sessionStorage.getItem("officials_import_text");
        if (carried) { sessionStorage.removeItem("officials_import_text"); const m = fab.current!; const o = new m.Textbox(carried, { left: 48, top: 170, width: dim.w - 96, fontSize: 14, fill: "#1b2b26", fontFamily: ff() }); cv.current.add(o); cv.current.setActiveObject(o); }
      } catch {}
      hist.current = { stack: [snap()], at: 0 }; setReady(true);
    })();
    const onResize = () => { if (cv.current) { fit(dim.w, dim.h); cv.current.renderAll(); } };
    window.addEventListener("resize", onResize);
    return () => { dead = true; window.removeEventListener("resize", onResize); cv.current?.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- building things ----
  const ff = () => (brand.font || "DM Sans");
  async function addElement(e: Element, f: Fields = all, tpl = true) {
    const m = fab.current!; const c = cv.current;
    if (e.t === "text") {
      const o: any = new m.Textbox(tpl ? fillText(e.text, f) : e.text, { left: e.x, top: e.y, width: e.w, fontSize: e.size || 14, fontWeight: e.bold ? "bold" : "normal", fill: e.color || "#1b2b26",
        textAlign: e.align || "left", fontFamily: e.font === "serif" ? "Fraunces" : ff() });
      o.set("tpl", e.text); c.add(o);
    } else if (e.t === "rect") c.add(new m.Rect({ left: e.x, top: e.y, width: e.w, height: e.h, fill: e.fill, stroke: e.stroke || "", strokeWidth: e.stroke ? 3 : 0 }));
    else if (e.t === "line") c.add(new m.Rect({ left: e.x, top: e.y, width: e.w, height: e.width || 1, fill: e.color }));
    else if (e.t === "qr") await addQr(fillText(e.value, f), e.x, e.y, e.size, e.value);
    else if (e.t === "logo") { if (brand.logo) await addImage(brand.logo, e.x, e.y, e.w, e.h, "logo"); else c.add(placeholder(m, e.x, e.y, e.w, e.h, "Logo")); }
    else if (e.t === "photo") {
      let done = false;
      if (f._photo) { try { await addImage(f._photo, e.x, e.y, e.w, e.h, "photo"); done = true; } catch { /* picture could not load */ } }
      if (!done) c.add(placeholder(m, e.x, e.y, e.w, e.h, "Photo"));
    }
  }
  function placeholder(m: FabricMod, x: number, y: number, w: number, h: number, label: string) {
    const r = new m.Rect({ width: w, height: h, fill: "#eef3f1", stroke: "#b8c8c2", strokeDashArray: [5, 4], strokeWidth: 1 });
    const t = new m.FabricText(label, { fontSize: 11, fill: "#8a9a94", originX: "center", originY: "center", left: w / 2, top: h / 2 });
    const g: any = new m.Group([r, t], { left: x, top: y }); g.set("role", "placeholder"); return g;
  }
  async function addImage(src: string, x: number, y: number, w: number, h: number, role = "image") {
    const m = fab.current!;
    const img: any = await m.FabricImage.fromURL(src, { crossOrigin: "anonymous" });
    const k = Math.min(w / img.width, h / img.height); img.set({ left: x + (w - img.width * k) / 2, top: y + (h - img.height * k) / 2, scaleX: k, scaleY: k, role });
    cv.current.add(img); return img;
  }
  async function addQr(value: string, x: number, y: number, s: number, template?: string) {
    const url = await QRCode.toDataURL(value || "https://officials", { width: 300, margin: 1 });
    const img: any = await addImage(url, x, y, s, s, "qr"); img.set("qrv", template ?? value); return img;
  }
  async function applyTemplate(id_: string) {
    const t = TEMPLATES.find((x) => x.id === id_)!;
    if (cv.current.getObjects().length && !confirm("This replaces what is on the current page. Continue?")) return;
    const sz = SIZES[t.size]; setSize(t.size); setDim({ w: sz.w, h: sz.h });
    quiet.current = true; cv.current.clear(); cv.current.backgroundColor = "#ffffff"; fit(sz.w, sz.h);
    const built = t.build(brand);
    for (const e of built[0]) await addElement(e);
    quiet.current = false; cv.current.renderAll(); record(); setTab("design");
  }
  /** One ID card page per person, using the Staff ID card template. */
  async function buildPeople(list: Person[]) {
    const t = TEMPLATES.find((x) => x.id === "idcard")!; const sz = SIZES[t.size]; setSize(t.size); setDim({ w: sz.w, h: sz.h });
    const out: string[] = [];
    for (const p of list) {
      quiet.current = true; cv.current.clear(); cv.current.backgroundColor = "#ffffff"; fit(sz.w, sz.h);
      const f = { ...brandFields(brand), name: p.name, title: p.title, staff_id: p.staff_id, expiry: p.expiry, url: p.url, _photo: p.photo || "" } as Fields;
      for (const e of t.build(brand)[0]) await addElement(e, f);
      out.push(snap());
    }
    setPages(out); setPage(0); await load(out[0], sz.w, sz.h); quiet.current = false;
  }
  async function refill(f: Fields) {
    const all2 = { ...brandFields(brand), ...f };
    for (const o of cv.current.getObjects()) {
      if (o.tpl) o.set("text", fillText(o.tpl, all2));
      if (o.role === "qr" && o.qrv) {
        const v = fillText(o.qrv, all2); const url = await QRCode.toDataURL(v || "https://officials", { width: 300, margin: 1 });
        await o.setSrc(url, { crossOrigin: "anonymous" });
      }
    }
    cv.current.requestRenderAll(); record();
  }

  // ---- toolbar actions ----
  const c = () => cv.current;
  const act = {
    text: () => { const m = fab.current!; const o = new m.Textbox("Type here", { left: 40, top: 40, width: Math.min(300, dim.w - 80), fontSize: 20, fill: "#1b2b26", fontFamily: ff() }); c().add(o); c().setActiveObject(o); },
    speak: () => {
      if (stopTalk.current) { stopTalk.current(); stopTalk.current = null; return; }
      const m = fab.current!; let o: any = c().getActiveObject(); const reuse = o && (o.type === "textbox" || o.type === "Textbox");
      const before = reuse ? (o.text as string) : ""; if (!reuse) { o = new m.Textbox("", { left: 40, top: 40, width: Math.min(dim.w - 80, 520), fontSize: 18, fill: "#1b2b26", fontFamily: ff() }); c().add(o); c().setActiveObject(o); }
      setTalk(true); setTalkMsg("Listening… speak, then tap Stop. Say full stop, comma or new line for marks.");
      stopTalk.current = startDictation(lang, (t) => { o.set("text", before ? before + (before.endsWith("\n") ? "" : " ") + t : t); o.set("tpl", undefined); c().requestRenderAll(); tick((n) => n + 1); },
        (why) => { setTalk(false); stopTalk.current = null; setTalkMsg(why || ""); record(); });
    },
    rect: () => { const m = fab.current!; const o = new m.Rect({ left: 50, top: 50, width: 160, height: 100, fill: brand.primary }); c().add(o); c().setActiveObject(o); },
    circle: () => { const m = fab.current!; const o = new m.Circle({ left: 50, top: 50, radius: 60, fill: brand.secondary }); c().add(o); c().setActiveObject(o); },
    line: () => { const m = fab.current!; const o = new m.Rect({ left: 40, top: 80, width: Math.min(300, dim.w - 80), height: 2, fill: "#1b2b26" }); c().add(o); c().setActiveObject(o); },
    del: () => { const s = c().getActiveObjects(); if (s.length) { c().discardActiveObject(); c().remove(...s); c().requestRenderAll(); } },
    dup: async () => { const o = c().getActiveObject(); if (!o) return; const cl = await o.clone(PROPS); cl.set({ left: o.left + 16, top: o.top + 16 }); c().add(cl); c().setActiveObject(cl); },
    front: () => { const o = c().getActiveObject(); if (o) { c().bringObjectToFront(o); c().requestRenderAll(); record(); } },
    back: () => { const o = c().getActiveObject(); if (o) { c().sendObjectToBack(o); c().requestRenderAll(); record(); } },
    undo: async () => { const h = hist.current; if (h.at > 0) { h.at--; await load(h.stack[h.at]); tick((n) => n + 1); } },
    redo: async () => { const h = hist.current; if (h.at < h.stack.length - 1) { h.at++; await load(h.stack[h.at]); tick((n) => n + 1); } },
    qr: async () => { const o = await addQr(all.url || "https://officials", 40, 40, 90, "{{url}}"); c().setActiveObject(o); },
  };
  async function upload(f: File | undefined, role: string, alpha = false) {
    if (!f) return; setErr("");
    try { const url = await fileToDataUrl(f, role === "logo" ? 800 : 1200, alpha); const o = await addImage(url, 40, 40, Math.min(240, dim.w - 80), 240, role); c().setActiveObject(o); }
    catch (e) { setErr((e as Error).message); }
  }
  async function useAsset(src: string | null | undefined, role: string, w = 160) { if (!src) { setErr(role === "stamp" ? "No company stamp saved yet. Make one on the company page." : "No signature saved yet. Add one under Signature in your account."); return; } const o = await addImage(src, 60, 60, w, w, role); c().setActiveObject(o); }
  function style(patch: Record<string, unknown>) { const o = c().getActiveObject(); if (!o) return; o.set(patch); c().requestRenderAll(); record(); tick((n) => n + 1); }
  function align(how: "left" | "center" | "right") { const o = c().getActiveObject(); if (!o) return; const W = dim.w; const wd = o.getScaledWidth();
    o.set({ left: how === "left" ? 0 : how === "center" ? (W - wd) / 2 : W - wd }); o.setCoords(); c().requestRenderAll(); record(); }

  // ---- pages ----
  async function keep(): Promise<string[]> { const next = [...pages]; next[page] = snap(); setPages(next); return next; }
  async function goto(i: number) { const next = await keep(); setPage(i); await load(next[i]); hist.current = { stack: [snap()], at: 0 }; }
  async function addPage(copy = false) { const next = await keep(); next.splice(page + 1, 0, copy ? next[page] : JSON.stringify({ version: "6", objects: [], background: "#ffffff" })); setPages(next); setPage(page + 1); await load(next[page + 1]); hist.current = { stack: [snap()], at: 0 }; }
  async function delPage() { if (pages.length < 2) return; const next = await keep(); next.splice(page, 1); const i = Math.max(0, page - 1); setPages(next); setPage(i); await load(next[i]); hist.current = { stack: [snap()], at: 0 }; }

  // ---- save and export ----
  function thumb() { return cv.current.toDataURL({ format: "jpeg", quality: 0.5, multiplier: Math.min(1, 160 / dim.w) / zoom.current }); }
  async function save() {
    setErr(""); setMsg("");
    try {
      if (!localStorage.getItem("token")) { setErr("Create a free account to save your designs. Downloading works without one."); return; }
      const all2 = await keep(); const body = { name: name.trim() || "Untitled", size, w: dim.w, h: dim.h, pages: all2, thumb: thumb() };
      if (id) await api(`/designs/${id}`, "PUT", body); else { const r = await api(`/designs?space=${encodeURIComponent(space)}`, "POST", body); setId(r.id); history.replaceState(null, "", `?space=${encodeURIComponent(space)}&id=${r.id}`); }
      setMsg("Saved");
    } catch (e) { setErr((e as Error).message); }
  }
  function renderPage(json: string, k: number): Promise<string> {
    // draws one page on a hidden canvas at print quality
    return (async () => {
      const m = fab.current!; const tmp = document.createElement("canvas"); const t = new m.StaticCanvas(tmp, { width: dim.w, height: dim.h, backgroundColor: "#fff" });
      await t.loadFromJSON(json); t.renderAll(); const url = t.toDataURL({ format: "jpeg", quality: 0.92, multiplier: k }); t.dispose(); return url;
    })();
  }
  async function png() { const all2 = await keep(); const url = await renderPage(all2[page], 3); const a = document.createElement("a"); a.href = url.replace("image/jpeg", "image/jpeg"); a.download = `${(name || "design").replace(/[^a-z0-9]+/gi, "-")}-${page + 1}.jpg`; a.click(); }
  async function pdf() {
    setErr("");
    try {
      const { jsPDF } = await import("jspdf"); const all2 = await keep(); const [mw, mh] = SIZES[size]?.mm || [dim.w * 0.2646, dim.h * 0.2646];
      const doc = new jsPDF({ unit: "mm", format: [mw, mh], orientation: mw > mh ? "l" : "p" });
      for (let i = 0; i < all2.length; i++) { if (i) doc.addPage([mw, mh], mw > mh ? "l" : "p"); doc.addImage(await renderPage(all2[i], 3), "JPEG", 0, 0, mw, mh); }
      doc.save(`${(name || "design").replace(/[^a-z0-9]+/gi, "-")}.pdf`);
    } catch (e) { setErr((e as Error).message); }
  }

  const o: any = sel; const isText = o && (o.type === "textbox" || o.type === "Textbox");
  const canUndo = hist.current.at > 0, canRedo = hist.current.at < hist.current.stack.length - 1;
  const Tool = ({ label, onClick, icon, disabled }: { label: string; onClick: () => void; icon?: string; disabled?: boolean }) => (
    <button type="button" className="bt ghost sm" disabled={disabled} onClick={onClick} style={{ margin: 0, whiteSpace: "nowrap" }}>{icon && <Icon name={icon} className="" />}{label}</button>);

  return (
    <div>
      <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", alignItems: "center" }}>
        <input aria-label="Design name" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1, minWidth: "10rem", margin: 0 }} maxLength={80} />
        <button type="button" className="bt sm" onClick={save} disabled={!ready}>Save</button>
        <button type="button" className="bt ghost sm" onClick={png} disabled={!ready}>Download image</button>
        <button type="button" className="bt ghost sm" onClick={pdf} disabled={!ready}>Download PDF</button>
      </div>
      {msg && <p className="badge" role="status" style={{ marginTop: ".5rem" }}>{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <div role="toolbar" aria-label="Add and arrange" style={{ display: "flex", gap: ".4rem", overflowX: "auto", padding: ".6rem 0" }}>
        <Tool label="Text" icon="pen" onClick={act.text} />{canTalk && <Tool label={talk ? "■ Stop" : "🎤 Speak"} onClick={act.speak} />}<Tool label="Box" onClick={act.rect} /><Tool label="Circle" onClick={act.circle} /><Tool label="Line" onClick={act.line} />
        <label className="bt ghost sm" style={{ margin: 0, cursor: "pointer" }}><Icon name="camera" className="" />Picture<input type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0], "image"); e.target.value = ""; }} /></label>
        <select aria-label="Add a copied picture" value="" onFocus={() => void listClips().then(setClips)} onChange={(e) => { const cl = clips.find((x) => x.id === e.target.value); if (cl) void addImage(cl.src, 40, 40, Math.min(300, dim.w - 80), 300 * (cl.h / cl.w), "image").then((o) => c().setActiveObject(o)); }} style={{ margin: 0, width: "auto", minHeight: 40 }}><option value="">📋 Copied picture…</option>{clips.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <Tool label="QR" icon="qr" onClick={act.qr} />
        <Tool label="Logo" onClick={() => useAsset(brand.logo, "logo", 120)} /><Tool label="Stamp" onClick={() => useAsset(stamp, "stamp")} /><Tool label="Signature" onClick={() => useAsset(signature, "signature", 140)} />
        <Tool label="Undo" onClick={act.undo} disabled={!canUndo} /><Tool label="Redo" onClick={act.redo} disabled={!canRedo} />
        <Tool label="Copy" onClick={act.dup} disabled={!o} /><Tool label="Delete" onClick={act.del} disabled={!o} /><Tool label="Forward" onClick={act.front} disabled={!o} /><Tool label="Back" onClick={act.back} disabled={!o} />
      </div>
      <div ref={wrap} style={{ background: "#e9efec", borderRadius: 14, padding: 4, overflow: "auto", textAlign: "center" }}>
        <div style={{ display: "inline-block", boxShadow: "0 6px 24px -10px rgba(16,35,30,.4)", background: "#fff" }}><canvas ref={el} aria-label="Design canvas" /></div>
      </div>
      <p className="muted" style={{ margin: ".4rem 0" }}>Page {page + 1} of {pages.length} · {SIZES[size]?.label || `${dim.w}×${dim.h}`}</p>

      <div role="tablist" style={{ display: "flex", gap: ".4rem", margin: ".6rem 0" }}>
        {(["design", "pages", "fields", "templates"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => setTab(t)}>{{ design: "Edit", pages: "Pages", fields: "Fields", templates: "Templates" }[t]}</button>)}
      </div>

      {canTalk && (talk || talkMsg) && <p role="status" className="muted" style={{ margin: ".3rem 0" }}>{talkMsg} {!talk && null}</p>}
      {canTalk && <label style={{ margin: ".2rem 0", fontSize: ".85rem" }}>Voice language<select value={lang} onChange={(e) => setLang(e.target.value)} disabled={talk}>{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}

      {tab === "design" && (
        <div className="card" role="tabpanel">
          {!o && <p className="muted" style={{ margin: 0 }}>Tap something on the page to change it, or add text, shapes, pictures and a QR code above.</p>}
          {o && (
            <>
              {isText && <>
                <label>Text<textarea rows={2} value={o.text} onChange={(e) => { o.set("text", e.target.value); o.set("tpl", undefined); c().requestRenderAll(); tick((n) => n + 1); }} onBlur={record} /></label>
                <label>Font<select value={o.fontFamily} onChange={(e) => style({ fontFamily: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
                <label>Size<input type="number" min={6} max={200} value={Math.round(o.fontSize)} onChange={(e) => style({ fontSize: Number(e.target.value) || 12 })} /></label>
                <div style={{ display: "flex", gap: ".4rem", marginTop: ".6rem", flexWrap: "wrap" }}>
                  <Tool label="Bold" onClick={() => style({ fontWeight: o.fontWeight === "bold" ? "normal" : "bold" })} />
                  <Tool label="Italic" onClick={() => style({ fontStyle: o.fontStyle === "italic" ? "normal" : "italic" })} />
                  {(["left", "center", "right"] as const).map((a) => <Tool key={a} label={a[0].toUpperCase() + a.slice(1)} onClick={() => style({ textAlign: a })} />)}
                </div>
              </>}
              {(isText || o.type === "rect" || o.type === "circle") && <label>{isText ? "Text colour" : "Fill colour"}<input type="color" value={typeof o.fill === "string" && o.fill.startsWith("#") && o.fill.length === 7 ? o.fill : "#000000"} onChange={(e) => style({ fill: e.target.value })} /></label>}
              <label>See-through<input type="range" min={10} max={100} value={Math.round((o.opacity ?? 1) * 100)} onChange={(e) => style({ opacity: Number(e.target.value) / 100 })} /></label>
              <div style={{ display: "flex", gap: ".4rem", marginTop: ".6rem", flexWrap: "wrap" }}>
                <Tool label="Page left" onClick={() => align("left")} /><Tool label="Page centre" onClick={() => align("center")} /><Tool label="Page right" onClick={() => align("right")} />
              </div>
            </>
          )}
        </div>
      )}

      {tab === "pages" && (
        <div className="card" role="tabpanel">
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            {pages.map((_, i) => <button key={i} type="button" className={i === page ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => goto(i)}>Page {i + 1}</button>)}
          </div>
          <div style={{ display: "flex", gap: ".4rem", marginTop: ".8rem", flexWrap: "wrap" }}>
            <Tool label="Add blank page" onClick={() => addPage(false)} disabled={pages.length >= 20} /><Tool label="Copy this page" onClick={() => addPage(true)} disabled={pages.length >= 20} /><Tool label="Delete this page" onClick={delPage} disabled={pages.length < 2} />
          </div>
        </div>
      )}

      {tab === "fields" && (
        <div className="card" role="tabpanel">
          <p className="muted" style={{ marginTop: 0 }}>Text like {"{{name}}"} fills itself from these details. Company details come from your brand kit.</p>
          {["name", "title", "staff_id", "to", "subject", "ref", "date", "expiry", "url"].map((k) => <label key={k}>{FIELD_LABELS[k]}<input value={fields[k] || ""} onChange={(e) => setFields({ ...fields, [k]: e.target.value })} /></label>)}
          <button type="button" className="bt" style={{ marginTop: ".8rem" }} onClick={() => refill(fields)}>Fill the page</button>{" "}
          <button type="button" className="bt ghost" onClick={onBrand}>Edit brand kit</button>
        </div>
      )}

      {tab === "templates" && (
        <div className="card" role="tabpanel" style={{ display: "grid", gap: ".5rem" }}>
          {TEMPLATES.map((t) => <button key={t.id} type="button" className="tl" style={{ textAlign: "left" }} onClick={() => applyTemplate(t.id)}><b>{t.name}</b><span>{t.note} · {SIZES[t.size].label}</span></button>)}
        </div>
      )}
    </div>
  );
}
