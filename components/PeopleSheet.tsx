"use client";
import { useCallback, useEffect, useState } from "react";
import { useBackLayer } from "../lib/backlayer";
import { addShelf, deleteShelf, listAllShelf, type ShelfItem } from "../lib/shelf";
import { KEEP_NAME } from "../lib/keepers";
type Pic = { kind: string; src: string; w?: number; h?: number };
/** "My people": everything saved for one person or customer (letterhead, logo, signature, stamp...) under one name. Pick a person, tick what to use, use all or all except. */
export default function PeopleSheet({ current, onApply, onClose }: { current: Pic[]; onApply: (items: Pic[]) => void; onClose: () => void }) {
  useBackLayer(true, onClose);
  const [all, setAll] = useState<ShelfItem[]>([]); const [who, setWho] = useState<string | null>(null); const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [name, setName] = useState(""); const [err, setErr] = useState(""); const [msg, setMsg] = useState("");
  const load = useCallback(async () => setAll(await listAllShelf()), []);
  useEffect(() => { void load(); }, [load]);
  const people = Array.from(new Set(all.map((x) => x.label))).sort((a, b) => a.localeCompare(b));
  const mine = who ? all.filter((x) => x.label === who) : [];
  function open(p: string) { setWho(p); const t: Record<string, boolean> = {}; all.filter((x) => x.label === p).forEach((x) => { t[x.id] = true; }); setTicked(t); setMsg(""); setErr(""); }
  const chosen = mine.filter((x) => ticked[x.id]);
  async function saveCurrent() {
    setErr(""); setMsg(""); const nm = name.replace(/\s+/g, " ").trim(); if (!nm) { setErr("Type or say a name first, for example the customer's name."); return; }
    if (!current.length) { setErr("There is nothing to save yet. Tick or add a letterhead, logo, signature or stamp first."); return; }
    try { for (const c of current) { const old = all.find((x) => x.label === nm && x.kind === c.kind); if (old) await deleteShelf(old.id); await addShelf(c.kind, nm, c.src, c.w, c.h); } setMsg(`Saved ${current.length} thing${current.length === 1 ? "" : "s"} under “${nm}”.`); setName(""); await load(); }
    catch (e) { setErr((e as Error).message || "Could not save"); }
  }
  return <div className="sheet" role="dialog" aria-modal="true" aria-label="My people" style={{ zIndex: 200 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="sheet-in" style={{ maxWidth: "42rem", display: "grid", gap: ".6rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>{who ? who : "My people"}</h2><button type="button" className="bt ghost sm" onClick={who ? () => setWho(null) : onClose} aria-label={who ? "Back to my people" : "Close"}>{who ? "← All" : "✕"}</button></div>
      {err && <p className="err" role="alert">{err}</p>}{msg && <p role="status" className="muted">{msg}</p>}
      {!who && <>
        <p className="muted" style={{ margin: 0 }}>Keep each person or customer&apos;s letterhead, logo, signature and stamp under their name. Pick a name and use them all in one tap.</p>
        {people.length === 0 && <p className="muted" style={{ margin: 0 }}>Nobody saved yet.</p>}
        {people.map((p) => <button key={p} type="button" className="qs-item" style={{ textAlign: "left" }} aria-label={`Open ${p}`} onClick={() => open(p)}><span className="ico">👤</span><span style={{ flex: 1 }}><b>{p}</b><br /><span className="muted">{all.filter((x) => x.label === p).map((x) => KEEP_NAME[x.kind]).join(", ")}</span></span></button>)}
        <h3 style={{ margin: 0, fontSize: "1rem" }}>Save what I am using now</h3>
        <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>{current.length ? `This will save: ${current.map((c) => KEEP_NAME[c.kind]).join(", ")}.` : "Nothing is in use on this page yet."}</p>
        <input aria-label="Name of the person or customer" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Mr Okoro" maxLength={40} style={{ margin: 0 }} />
        <button type="button" className="bt" onClick={() => void saveCurrent()}>Save under this name</button>
      </>}
      {who && <>
        {mine.map((x) => <label key={x.id} className="qs-item" style={{ display: "flex", gap: ".6rem", alignItems: "center", textAlign: "left" }}><input type="checkbox" style={{ width: 22, height: 22 }} checked={!!ticked[x.id]} onChange={(e) => setTicked({ ...ticked, [x.id]: e.target.checked })} aria-label={`Use the ${KEEP_NAME[x.kind]}`} /><img src={x.src} alt="" style={{ height: x.kind === "letterhead" ? 52 : 40, maxWidth: 110, objectFit: x.kind === "letterhead" ? "cover" : "contain", background: "#fff", borderRadius: 6 }} /><b>{KEEP_NAME[x.kind]}</b></label>)}
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={() => { onApply(mine); onClose(); }}>Use all</button>
          <button type="button" className="bt" disabled={chosen.length === 0} onClick={() => { onApply(chosen); onClose(); }}>Use all except the ones I untick ({chosen.length})</button>
        </div>
        <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
          <button type="button" className="bt ghost sm" onClick={() => setTicked(Object.fromEntries(mine.map((x) => [x.id, true])))}>Tick all</button>
          <button type="button" className="bt ghost sm" onClick={() => setTicked({})}>Untick all</button>
          <button type="button" className="bt ghost sm" aria-label={`Forget ${who}`} onClick={async () => { if (!confirm(`Take everything saved under “${who}” off the shelf?`)) return; for (const x of mine) await deleteShelf(x.id); setWho(null); await load(); }}>Forget {who}</button>
        </div>
      </>}
    </div></div>;
}
