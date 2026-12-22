"use client";
import { useEffect, useRef, useState } from "react";
import { LANGS, canDictate, startDictation, type Dictation } from "../lib/dictate";
import { OUT_LANGS, getOutLang, getSpeakLang, setOutLang, setSpeakLang } from "../lib/outlang";
/** A microphone for any box: pick the language you speak and the language you want the result in. */
export default function VoiceBar({ value, onChange, showResult = true, label = "this box", mic = true }: { value: string; onChange: (v: string) => void; showResult?: boolean; label?: string; mic?: boolean }) {
  const [on, setOn] = useState(false); const [sp, setSp] = useState("en-NG"); const [out, setOut] = useState("English"); const [mounted, setMounted] = useState(false); const [msg, setMsg] = useState("");
  const d = useRef<Dictation | null>(null);
  useEffect(() => { setSp(getSpeakLang()); setOut(getOutLang()); setMounted(true); return () => { d.current?.(); }; }, []);
  if (!mounted || !canDictate() || !mic) return showResult && mounted ? <div style={{ display: "flex", gap: ".4rem", alignItems: "center", flexWrap: "wrap" }}><ResultSel out={out} setOut={setOut} /></div> : null;
  function toggle() {
    if (d.current) { d.current(); d.current = null; setOn(false); return; }
    const base = value ? value.replace(/\s*$/, " ") : ""; setMsg(""); setOn(true);
    d.current = startDictation(sp, (t) => onChange(base + t), (why) => { d.current = null; setOn(false); if (why) setMsg(why); });
  }
  return <div style={{ display: "flex", gap: ".4rem", alignItems: "center", flexWrap: "wrap" }}>
    <button type="button" className={on ? "bt sm" : "bt ghost sm"} aria-label={on ? `Stop speaking into ${label}` : `Speak into ${label}`} onClick={toggle} style={{ margin: 0 }}>{on ? "■ Stop" : "🎤 Speak"}</button>
    <label style={{ margin: 0, display: "flex", gap: ".25rem", alignItems: "center", fontSize: ".85rem" }}>I speak<select aria-label="The language I speak" value={sp} onChange={(e) => { setSp(e.target.value); setSpeakLang(e.target.value); }} style={{ margin: 0, width: "auto" }}>{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
    {showResult && <ResultSel out={out} setOut={setOut} />}
    {msg && <span className="muted" role="status" style={{ fontSize: ".8rem" }}>{msg}</span>}
  </div>;
}
function ResultSel({ out, setOut }: { out: string; setOut: (v: string) => void }) {
  return <label style={{ margin: 0, display: "flex", gap: ".25rem", alignItems: "center", fontSize: ".85rem" }}>Give me the result in<select aria-label="The language of the result" value={out} onChange={(e) => { setOut(e.target.value); setOutLang(e.target.value); }} style={{ margin: 0, width: "auto" }}>{OUT_LANGS.map((l) => <option key={l} value={l}>{l}</option>)}</select></label>;
}
