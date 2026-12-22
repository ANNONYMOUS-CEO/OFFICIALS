"use client";
import { useCallback, useEffect, useState } from "react";
import { addName, addShelf, deleteShelf, listAllShelf, removeName, storedNames, type ShelfItem } from "../lib/shelf";
import { KEEP_NAME, allKinds } from "../lib/keepers";
import SourceSheet from "./SourceSheet";
export type SetPic = { kind: string; src: string; w?: number; h?: number };
/** Saved sets: a name (a person, a customer, a file) with its own letterhead, logo, signature and stamp. Pick a name, tick what to use, use all or all except. */
export default function SetsView({ current, onApply, manage = false }: { current: SetPic[]; onApply: (items: SetPic[]) => void | Promise<void>; manage?: boolean }) {
  const [all, setAll] = useState<ShelfItem[]>([]); const [names, setNames] = useState<string[]>([]); const [who, setWho] = useState<string | null>(null); const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [name, setName] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [src, setSrc] = useState<string | null>(null);
  const load = useCallback(async () => { const a = await listAllShelf(); setAll(a); setNames(Array.from(new Set([...storedNames(), ...a.map((x) => x.label)])).sort((x, y) => x.localeCompare(y))); return a; }, []);
  useEffect(() => { void load(); }, [load]);
  const mine = who ? all.filter((x) => x.label === who) : []; const kinds = allKinds();
  function open(p: string, a = all) { setWho(p); const t: Record<string, boolean> = {}; a.filter((x) => x.label === p).forEach((x) => { t[x.id] = true; }); setTicked(t); setMsg(""); setErr(""); }
  const chosen = mine.filter((x) => ticked[x.id]);
  async function create() { setErr(""); setMsg(""); try { const nm = addName(name); setName(""); const a = await load(); open(nm, a); } catch (e) { setErr((e as Error).message); } }
  async function saveCurrent() {
    setErr(""); setMsg(""); let nm: string; try { nm = addName(name); } catch (e) { setErr((e as Error).message); return; }
    if (!current.length) { setErr("There is nothing on this page to save yet."); await load(); return; }
    try { for (const c of current) { const old = all.find((x) => x.label === nm && x.kind === c.kind); if (old) await deleteShelf(old.id); await addShelf(c.kind, nm, c.src, c.w, c.h); } setMsg(`Saved ${current.length} thing${current.length === 1 ? "" : "s"} under “${nm}”.`); setName(""); await load(); } catch (e) { setErr((e as Error).message || "Could not save"); }
  }
  async function putIn(kind: string, p: { src: string; w?: number; h?: number }) { if (!who) return; const old = all.find((x) => x.label === who && x.kind === kind); if (old) await deleteShelf(old.id); const it = await addShelf(kind, who, p.src, p.w, p.h); const a = await load(); setTicked((t) => ({ ...t, [it.id]: true })); void a; }
  return <div style={{ display: "grid", gap: ".5rem" }}>
    {err && <p className="err" role="alert" style={{ margin: 0 }}>{err}</p>}{msg && <p role="status" className="muted" style={{ margin: 0 }}>{msg}</p>}
    {!who && <>
      <p className="muted" style={{ margin: 0, fontSize: ".9rem" }}>A name keeps its own letterhead, logo, signature and stamp. Open a name to use them.</p>
      {names.length === 0 && <p className="muted" style={{ margin: 0 }}>Nobody saved yet.</p>}
      {names.map((p) => <button key={p} type="button" className="qs-item" style={{ textAlign: "left" }} aria-label={`Open ${p}`} onClick={() => open(p)}><span className="ico">👤</span><span style={{ flex: 1 }}><b>{p}</b><br /><span className="muted">{all.filter((x) => x.label === p).map((x) => KEEP_NAME[x.kind]).join(", ") || "Nothing saved under it yet"}</span></span></button>)}
      <b>New name</b>
      <input aria-label="Name of the person or customer" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Mr Okoro" maxLength={40} style={{ margin: 0 }} />
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={() => void create()}>＋ Create this name</button>{current.length > 0 && <button type="button" className="bt ghost" onClick={() => void saveCurrent()}>Save under this name</button>}</div>
      {current.length > 0 && <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>“Save under this name” keeps what is on this page now ({current.map((c) => KEEP_NAME[c.kind]).join(", ")}).</p>}
    </>}
    {who && <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".4rem" }}><b style={{ fontSize: "1.05rem" }}>{who}</b><button type="button" className="bt ghost sm" aria-label="Back to all names" onClick={() => setWho(null)} style={{ margin: 0 }}>← All names</button></div>
      {kinds.map((k) => { const x = mine.find((m) => m.kind === k); return x
        ? <div key={k} className="qs-item" style={{ display: "flex", gap: ".5rem", alignItems: "center", textAlign: "left" }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={!!ticked[x.id]} onChange={(e) => setTicked({ ...ticked, [x.id]: e.target.checked })} aria-label={`Use the ${KEEP_NAME[k]}`} /><img src={x.src} alt="" style={{ height: k === "letterhead" ? 48 : 38, maxWidth: 96, objectFit: k === "letterhead" ? "cover" : "contain", background: "#fff", borderRadius: 6 }} /><b style={{ flex: 1 }}>{KEEP_NAME[k]}</b><button type="button" className="bt ghost sm" aria-label={`Replace the ${KEEP_NAME[k]} of ${who}`} onClick={() => setSrc(k)} style={{ margin: 0 }}>Replace</button><button type="button" className="bt ghost sm" aria-label={`Remove the ${KEEP_NAME[k]} of ${who}`} onClick={async () => { await deleteShelf(x.id); await load(); }} style={{ margin: 0 }}>✕</button></div>
        : <div key={k} className="qs-item" style={{ display: "flex", gap: ".5rem", alignItems: "center", textAlign: "left" }}><span className="muted" style={{ flex: 1 }}>No {KEEP_NAME[k]} yet</span><button type="button" className="bt ghost sm" aria-label={`Add the ${KEEP_NAME[k]} of ${who}`} onClick={() => setSrc(k)} style={{ margin: 0 }}>＋ Add</button></div>; })}
      {!manage && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>        <button type="button" className="bt" disabled={mine.length === 0} onClick={() => void onApply(mine)}>Use all</button>
        <button type="button" className="bt" disabled={chosen.length === 0} onClick={() => void onApply(chosen)}>Use all except the ones I untick ({chosen.length})</button></div>}
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
        <button type="button" className="bt ghost sm" onClick={() => setTicked(Object.fromEntries(mine.map((x) => [x.id, true])))} style={{ margin: 0 }}>Tick all</button>
        <button type="button" className="bt ghost sm" onClick={() => setTicked({})} style={{ margin: 0 }}>Untick all</button>
        <button type="button" className="bt ghost sm" aria-label={`Forget ${who}`} onClick={async () => { if (!confirm(`Take “${who}” and everything saved under it away?`)) return; for (const x of mine) await deleteShelf(x.id); removeName(who); setWho(null); await load(); }} style={{ margin: 0 }}>Forget {who}</button></div>
    </>}
    {src && who && <SourceSheet kind={src} name={KEEP_NAME[src]} onPick={(p) => putIn(src, p)} onClose={() => setSrc(null)} />}
  </div>;
}
