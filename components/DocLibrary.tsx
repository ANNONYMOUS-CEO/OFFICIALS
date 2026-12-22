"use client";
import VoiceBar from "./VoiceBar";
import { useBackLayer } from "../lib/backlayer";
import { useEffect, useState } from "react";
import { GROUPS, TEMPLATES, customTpl, type Section, type Tpl } from "../lib/doctemplates";
import { deleteMine, listMine, planFor, saveMine, type MyTpl } from "../lib/mytemplates";

type Props = {
  hasDraft: boolean;
  onBlank: () => void; onContinue: () => void; onBack?: () => void;
  onPick: (tpl: Tpl, aiFinish: boolean) => void;   // a ready-made or saved template, or a guide the helper made
};
const Row = ({ ico, title, sub, onClick, href }: { ico: string; title: string; sub: string; onClick?: () => void; href?: string }) => {
  const inner = <><span className="ico">{ico}</span><span style={{ flex: 1 }}><b>{title}</b><br /><span>{sub}</span></span></>;
  return href ? <a className="qs-item" href={href} style={{ textAlign: "left" }}>{inner}</a> : <button type="button" className="qs-item" onClick={onClick} style={{ textAlign: "left" }}>{inner}</button>;
};

/** "Type a document" first screen: ready-made documents, my own saved templates, make my own, or ask for a guide. */
export default function DocLibrary({ hasDraft, onBlank, onContinue, onBack, onPick }: Props) {
  const [view, setView] = useState<"list" | "build" | "askguide">("list"); const [mine, setMine] = useState<MyTpl[]>([]);
  useBackLayer(view !== "list", () => setView("list"));
  const [name, setName] = useState(""); const [secs, setSecs] = useState<Section[]>([{ label: "", hint: "" }]); const [fromGuide, setFromGuide] = useState(false);
  const [want, setWant] = useState(""); const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  useEffect(() => { listMine().then(setMine); }, []);

  const setSec = (i: number, p: Partial<Section>) => setSecs((l) => l.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const move = (i: number, d: number) => setSecs((l) => { const j = i + d; if (j < 0 || j >= l.length) return l; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const clean = () => secs.filter((s) => s.label.trim());
  const newTemplate = () => { setName(""); setSecs([{ label: "", hint: "" }]); setFromGuide(false); setErr(""); setOk(""); setView("build"); };
  const editMine = (t: MyTpl) => { setName(t.name); setSecs(t.sections.map((s) => ({ ...s }))); setFromGuide(false); setErr(""); setOk(""); setView("build"); };
  async function suggest(text: string) {
    if (busy) return;
    setErr(""); setBusy("Asking the guide what this document needs…");
    try { const p = await planFor(text); setName(p.title); setSecs(p.sections); setFromGuide(true); setView("build"); } catch (e) { setErr((e as Error).message || "The guide could not help just now"); } finally { setBusy(""); }
  }
  async function save(thenUse: boolean) {
    setErr(""); setBusy("Saving…");
    try { const t = await saveMine(name, clean()); setMine(await listMine()); setOk(`Saved “${t.name}”. It is in your list now.`); if (thenUse) onPick(customTpl(t.name, t.sections), true); else setView("list"); }
    catch (e) { setErr((e as Error).message || "Could not save"); } finally { setBusy(""); }
  }
  async function remove(t: MyTpl) { if (!confirm(`Delete your template “${t.name}”?`)) return; try { await deleteMine(t.id); setMine(await listMine()); } catch (e) { setErr((e as Error).message || "Could not delete"); } }

  return (
    <div>
      <style>{`.dl-g{margin:1rem 0 .3rem;font-size:.85rem;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#6b7f78)}.dl-list{display:grid;gap:.5rem}`}</style>
      {view === "list" && <>
        {onBack && <button type="button" className="bt ghost sm" onClick={onBack}>← Back to my page</button>}
        <h1 style={{ margin: ".4rem 0 .2rem" }}>Type a document</h1>
        <p className="muted" style={{ margin: 0 }}>Choose what you want to write. Each one asks you a few simple questions and builds it for you.</p>
        {ok && <p role="status" style={{ marginBottom: 0 }}>{ok}</p>}
        <div className="dl-list" style={{ marginTop: ".8rem" }}>
          <Row ico="📝" title="Blank page" sub="Just start typing" onClick={onBlank} />
          {hasDraft && <Row ico="↩️" title="Continue my last draft" sub="Pick up where you stopped" onClick={onContinue} />}
        </div>
        {GROUPS.map((g) => <div key={g.title}><h2 className="dl-g">{g.title}</h2><div className="dl-list">{g.ids.map((id) => <Row key={id} ico="▤" title={TEMPLATES[id].label} sub={TEMPLATES[id].about} onClick={() => onPick(TEMPLATES[id], false)} />)}</div></div>)}
        <h2 className="dl-g">My templates</h2>
        <div className="dl-list">
          {mine.map((t) => <div key={t.id} style={{ display: "flex", gap: ".4rem", alignItems: "stretch" }}><div style={{ flex: 1, display: "flex" }}><Row ico="⭐" title={t.name} sub={`${t.sections.length} section${t.sections.length === 1 ? "" : "s"} · mine`} onClick={() => onPick(customTpl(t.name, t.sections), true)} /></div>
            <button type="button" className="bt ghost sm" aria-label={`Edit ${t.name}`} onClick={() => editMine(t)}>✎</button><button type="button" className="bt ghost sm" aria-label={`Delete ${t.name}`} onClick={() => remove(t)}>🗑</button></div>)}
          <Row ico="＋" title="Create your own template" sub="Name it and add its sections one by one. It stays in this list" onClick={newTemplate} />
          <Row ico="🧭" title="Ask for a guide" sub="Tell us what you want to write. We list what it needs and ask you for the details" onClick={() => { setErr(""); setWant(""); setView("askguide"); }} />
        </div>
      </>}

      {view === "askguide" && <div style={{ display: "grid", gap: ".6rem" }}>
        <div><button type="button" className="bt ghost sm" onClick={() => setView("list")}>← Back</button></div>
        <h1 style={{ margin: 0 }}>Ask for a guide</h1>
        <p className="muted" style={{ margin: 0 }}>What do you want to write? For example: a quit notice, a recommendation letter, a school fees reminder, a sales agreement.</p>
        <textarea aria-label="What do you want to write?" rows={3} value={want} maxLength={300} onChange={(e) => setWant(e.target.value)} placeholder="I want to write a quit notice to my tenant" />
        <VoiceBar value={want} onChange={(v) => setWant(v.slice(0, 300))} label="what I want to write" />
        {err && <p className="err" role="alert">{err}</p>}{busy && <p role="status">{busy}</p>}
        <button type="button" className="bt" onClick={() => (want.trim().length < 3 ? setErr("Say or type what you want to write first. A few words is enough.") : suggest(want))} aria-disabled={!!busy}>Show me what it needs</button>
      </div>}

      {view === "build" && <div style={{ display: "grid", gap: ".6rem" }}>
        <div><button type="button" className="bt ghost sm" onClick={() => setView("list")}>← Back</button></div>
        <h1 style={{ margin: 0 }}>{fromGuide ? "What this document needs" : "Your template"}</h1>
        <p className="muted" style={{ margin: 0 }}>{fromGuide ? "Change anything: rename a section, delete the ones you do not want, add your own. Then I will ask you for each detail." : "Give it a name and list its sections in order: section 1, section 2, and so on."}</p>
        <label>Name of the document<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="For example: Site visit report" /></label>
        <VoiceBar value={name} onChange={(v) => setName(v.slice(0, 60))} showResult={false} label="the name of the document" />
        {secs.map((s, i) => <div key={i} className="card" style={{ padding: ".6rem", display: "grid", gap: ".35rem" }}>
          <div style={{ display: "flex", gap: ".3rem", alignItems: "center" }}><b style={{ minWidth: 22 }}>{i + 1}</b><input aria-label={`Section ${i + 1} name`} value={s.label} maxLength={80} placeholder="Name of this section or detail" onChange={(e) => setSec(i, { label: e.target.value })} style={{ margin: 0, flex: 1 }} />
            <button type="button" className="bt ghost sm" aria-label={`Move section ${i + 1} up`} onClick={() => move(i, -1)} disabled={i === 0}>↑</button><button type="button" className="bt ghost sm" aria-label={`Move section ${i + 1} down`} onClick={() => move(i, 1)} disabled={i === secs.length - 1}>↓</button>
            <button type="button" className="bt ghost sm" aria-label={`Delete section ${i + 1}`} onClick={() => setSecs((l) => (l.length > 1 ? l.filter((_, j) => j !== i) : l))}>✕</button></div>
          <input aria-label={`Section ${i + 1} question`} value={s.hint || ""} maxLength={160} placeholder="What should I ask you for? (optional)" onChange={(e) => setSec(i, { hint: e.target.value })} style={{ margin: 0 }} />
          <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={!!s.long} onChange={(e) => setSec(i, { long: e.target.checked })} />A long answer (a paragraph)</label>
        </div>)}
        <button type="button" className="bt ghost" onClick={() => setSecs((l) => [...l, { label: "", hint: "" }])}>＋ Add a section</button>
        {!fromGuide && <button type="button" className="bt ghost" onClick={() => (name.trim().length < 3 ? setErr("Type or say the name of the document first, then I can suggest its sections.") : suggest(name))} aria-disabled={!!busy}>Suggest the sections for “{name.trim() || "my document"}”</button>}
        {err && <p className="err" role="alert">{err}</p>}{busy && <p role="status">{busy}</p>}
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
          <button type="button" className="bt" onClick={() => (!name.trim() || !clean().length ? setErr("Give the document a name and at least one section first.") : save(true))}>Save and use it now</button>
          <button type="button" className="bt ghost" onClick={() => (!name.trim() || !clean().length ? setErr("Give the document a name and at least one section first.") : save(false))}>Save for later</button>
          <button type="button" className="bt ghost" onClick={() => (!name.trim() || !clean().length ? setErr("Give the document a name and at least one section first.") : onPick(customTpl(name.trim(), clean()), true))}>Use without saving</button>
        </div>
      </div>}
    </div>
  );
}
