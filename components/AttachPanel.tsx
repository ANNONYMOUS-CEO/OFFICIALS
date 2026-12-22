"use client";
import { useEffect, useState } from "react";
import { listAllShelf, type ShelfItem } from "../lib/shelf";
import { KEEP_NAME, addCustomKind, type Keeper } from "../lib/keepers";
import SourceSheet from "./SourceSheet";
import SetsView, { type SetPic } from "./SetsView";
import type { Pic } from "../lib/cleanpic";
type Props = { kinds: string[]; kept: Record<string, Keeper>; isUsed: (k: string) => boolean; onUseKept: (k: string, on: boolean) => void; onTemp: (k: string, p: Pic) => void | Promise<void>; onMain: (k: string, p: Pic) => void | Promise<void>; onForget: (k: string) => void; onSet: (items: SetPic[]) => void | Promise<void>; current: SetPic[]; onKindsChanged: () => void; saved?: React.ReactNode };
function Sec({ id, title, sub, open, setOpen, children }: { id: string; title: string; sub: string; open: boolean; setOpen: (v: boolean) => void; children: React.ReactNode }) {
  return <div className="card" style={{ padding: ".4rem .6rem", margin: 0 }}>
    <button type="button" className="foldhead" aria-expanded={open} aria-label={`${open ? "Close" : "Open"} ${title}`} onClick={() => setOpen(!open)}><span aria-hidden="true">{open ? "▾" : "▸"}</span> <b>{title}</b></button>
    {!open && <p className="muted" style={{ margin: "0 0 .2rem", fontSize: ".85rem" }}>{sub}</p>}
    {open && <div id={id} style={{ display: "grid", gap: ".45rem", padding: ".3rem 0 .4rem" }}><p className="muted" style={{ margin: 0, fontSize: ".9rem" }}>{sub}</p>{children}</div>}
  </div>;
}
/** One simple place to attach things to the document: just this time, my main ones, or a saved name. Everything starts closed. */
export default function AttachPanel(p: Props) {
  const [open, setOpen] = useState<"" | "temp" | "main" | "sets" | "saved">(""); const [src, setSrc] = useState<null | { k: string; mode: "temp" | "main" }>(null); const [newKind, setNewKind] = useState(""); const [err, setErr] = useState("");
  const [named, setNamed] = useState<ShelfItem[]>([]);
  useEffect(() => { if (open === "main") void listAllShelf().then(setNamed).catch(() => setNamed([])); }, [open, p.kept]);
  const toggle = (id: "temp" | "main" | "sets" | "saved") => (v: boolean) => setOpen(v ? id : "");
  return <div style={{ display: "grid", gap: ".4rem" }}>
    <Sec id="att-temp" title="Use just this time" sub="Add something to this document only. It is not saved." open={open === "temp"} setOpen={toggle("temp")}>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>{p.kinds.map((k) => <button key={k} type="button" className="bt ghost sm" aria-label={`Add a ${KEEP_NAME[k]} for this time`} onClick={() => setSrc({ k, mode: "temp" })} style={{ margin: 0 }}>＋ {KEEP_NAME[k]}</button>)}</div>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><input aria-label="A new name for something else" value={newKind} onChange={(e) => setNewKind(e.target.value)} placeholder="Something else, for example My name" maxLength={30} style={{ margin: 0, flex: "1 1 180px" }} /><button type="button" className="bt ghost sm" onClick={() => { setErr(""); try { const id = addCustomKind(newKind); setNewKind(""); p.onKindsChanged(); setSrc({ k: id, mode: "temp" }); } catch (e) { setErr((e as Error).message); } }} style={{ margin: 0 }}>＋ New</button></div>
      {err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}
    </Sec>
    <Sec id="att-main" title="My main ones" sub="The ones you always use. Tick the ones you want on this document." open={open === "main"} setOpen={toggle("main")}>
      {p.kinds.map((k) => { const it = p.kept[k]; return it
        ? <div key={k} className="trow"><img className="th" src={it.src} alt="" style={{ height: k === "letterhead" ? 52 : 40, objectFit: k === "letterhead" ? "cover" : "contain" }} /><label className="tick"><input type="checkbox" checked={p.isUsed(k)} onChange={(e) => p.onUseKept(k, e.target.checked)} />Use my {KEEP_NAME[k]}</label><div className="acts"><button type="button" className="bt ghost sm" aria-label={`Replace my ${KEEP_NAME[k]}`} onClick={() => setSrc({ k, mode: "main" })}>Replace</button><button type="button" className="bt ghost sm" aria-label={`Forget my ${KEEP_NAME[k]}`} onClick={() => p.onForget(k)}>Forget</button></div></div>
        : <div key={k} className="trow"><span className="th none" aria-hidden="true">＋</span><span className="tick muted">No {KEEP_NAME[k]} saved yet{named.some((x) => x.kind === k) ? ". These are saved under names:" : ""}</span><div className="acts"><button type="button" className="bt sm" aria-label={`Attach my ${KEEP_NAME[k]}`} onClick={() => setSrc({ k, mode: "main" })}>＋ Attach</button></div></div>; }).flatMap((row, i) => { const k = p.kinds[i]; const it = p.kept[k]; if (it) return [row]; const f = named.filter((x) => x.kind === k); return [row, ...f.map((x) => <div key={k + x.id} className="trow"><img className="th" src={x.src} alt="" style={{ height: k === "letterhead" ? 52 : 40, objectFit: k === "letterhead" ? "cover" : "contain" }} /><span className="tick">{x.label}</span><div className="acts"><button type="button" className="bt ghost sm" aria-label={`Make ${x.label} my main ${KEEP_NAME[k]}`} onClick={() => void p.onMain(k, { src: x.src, w: x.w, h: x.h })}>Make it my main one</button></div></div>)]; })}
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
        <button type="button" className="bt sm" onClick={() => p.kinds.filter((k) => p.kept[k] && !p.isUsed(k)).forEach((k) => p.onUseKept(k, true))} style={{ margin: 0 }}>Use all</button>
        <button type="button" className="bt ghost sm" onClick={() => p.kinds.filter((k) => p.kept[k] && p.isUsed(k)).forEach((k) => p.onUseKept(k, false))} style={{ margin: 0 }}>Untick all</button></div>
    </Sec>
    <Sec id="att-sets" title="Saved under a name" sub="A person, customer or file with its own letterhead, logo, signature and stamp." open={open === "sets"} setOpen={toggle("sets")}>
      <SetsView current={p.current} onApply={p.onSet} />
    </Sec>
    {p.saved && <Sec id="att-saved" title="Saved from my documents" sub="Tables and handwriting you made and saved, ready to use again." open={open === "saved"} setOpen={toggle("saved")}>{p.saved}</Sec>}
    {src && <SourceSheet kind={src.k} name={KEEP_NAME[src.k]} onPick={(pic) => (src.mode === "temp" ? p.onTemp(src.k, pic) : p.onMain(src.k, pic))} onClose={() => setSrc(null)} />}
  </div>;
}
