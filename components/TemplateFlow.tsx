"use client";
import VoiceBar from "./VoiceBar";
import { useBackLayer } from "../lib/backlayer";
import { useEffect, useRef, useState } from "react";
import { LANGS, canDictate, startDictation, type Dictation } from "../lib/dictate";
import type { Tpl } from "../lib/doctemplates";
import { cleanAnswer } from "../lib/answers";

type Props = {
  tpl: Tpl; lang: string; aiFinish: boolean; startAt?: "how" | "ask";
  onLayout: () => void;                                   // put the empty layout in and let me type
  onFinish: (values: Record<string, string>, how: "build" | "ai") => void;
  onWrite?: (part: string, rough: string, doc: string) => Promise<string>; // the helper writes one part from what I say in my own words
  onClose: () => void;
};
/** Asks for each part of a document one after another (typing or speaking, "next section" moves on), then hands the answers back. */
export default function TemplateFlow({ tpl, lang, aiFinish, startAt = "how", onLayout, onFinish, onWrite, onClose }: Props) {
  useBackLayer(true, onClose);

  const [step, setStep] = useState<"how" | "ask" | "done">(startAt); const [i, setI] = useState(0); const [vals, setVals] = useState<Record<string, string>>({});
  useBackLayer(step === "ask" && i > 0, () => go(i - 1)); useBackLayer(step === "done", () => setStep("ask"));
  const [talk, setTalk] = useState(false); const [err, setErr] = useState(""); const stop = useRef<null | Dictation>(null); const [can, setCan] = useState(false); const valsRef = useRef(vals); valsRef.current = vals;
  useEffect(() => setCan(canDictate()), []); useEffect(() => () => { stop.current?.(); }, []);
  const n = tpl.fields.length;
  const stopTalk = () => { stop.current?.(); stop.current = null; setTalk(false); };
  function startField(idx: number) {
    stopTalk(); wStop.current?.(); wStop.current = null; setRTalk(false); const f = tpl.fields[idx]; const base = (valsRef.current[f.k] || "").trim(); let closed = false; setTalk(true); setErr("");
    const put = (t: string) => setVals((v) => ({ ...v, [f.k]: (base ? base + " " : "") + t }));
    stop.current = startDictation(lang, (t) => {
      if (closed) return; const m = /\bnext section\b[.,]?/i;
      if (m.test(t)) { closed = true; put(t.replace(m, "").replace(/\s+$/, "")); stop.current?.(); stop.current = null; setTalk(false); setTimeout(() => go(idx + 1, true), 350); return; }
      put(t);
    }, (why) => { if (!closed) { setTalk(false); if (why) setErr(why); } });
  }
  const [wr, setWr] = useState<null | { text: string; busy: boolean; err: string }>(null); const wStop = useRef<null | Dictation>(null); const [rTalk, setRTalk] = useState(false);
  const [sug, setSug] = useState<null | { k: string; raw: string; value: string; next: number; mic: boolean }>(null); const skipSug = useRef<Record<string, string>>({});
  /** A short answer that came out as a sentence ("my name is Ada Obi") gets a clean suggestion, which the person accepts or declines. */
  function suggestion(): string | null { const cur = tpl.fields[Math.min(i, n - 1)]; if (!cur || cur.long) return null; const raw = valsRef.current[cur.k] || ""; const c = cleanAnswer(cur.label, raw); if (!c.trim() || c === raw.trim() || skipSug.current[cur.k] === raw) return null; return c; }
  function go(idx: number, withMic = false, force = false) {
    if (!force && idx > i) { const sg = suggestion(); if (sg) { stopTalk(); wStop.current?.(); wStop.current = null; setRTalk(false); const cur = tpl.fields[Math.min(i, n - 1)]; setSug({ k: cur.k, raw: valsRef.current[cur.k] || "", value: sg, next: idx, mic: withMic }); return; } }
    stopTalk(); setSug(null); setWr(null); wStop.current?.(); wStop.current = null; if (idx >= n) { if (aiFinish) setStep("done"); else onFinish(valsRef.current, "build"); return; }
    setI(Math.max(0, idx)); setStep("ask"); if (withMic) setTimeout(() => startField(idx), 200);
  }
  function acceptSug() { if (!sug) return; valsRef.current = { ...valsRef.current, [sug.k]: sug.value }; setVals(valsRef.current); const s0 = sug; setSug(null); go(s0.next, s0.mic, true); }
  function keepMine() { if (!sug) return; skipSug.current[sug.k] = sug.raw; const s0 = sug; setSug(null); go(s0.next, s0.mic, true); }
  const f = tpl.fields[Math.min(i, n - 1)]; const last = i === n - 1;
  function speakRough() {
    if (wStop.current) { wStop.current(); wStop.current = null; setRTalk(false); return; }
    stopTalk(); const base = wr?.text ? wr.text.replace(/\s*$/, " ") : ""; setRTalk(true);
    wStop.current = startDictation(lang, (t) => setWr((w) => (w ? { ...w, text: base + t, err: "" } : w)), (why) => { wStop.current = null; setRTalk(false); if (why) setWr((w) => (w ? { ...w, err: why } : w)); });
  }
  async function writeIt() {
    if (!onWrite || !wr || !wr.text.trim()) return; wStop.current?.(); wStop.current = null; setRTalk(false); setWr({ ...wr, busy: true, err: "" });
    try { const out = await onWrite(f.label, wr.text, tpl.label); setVals((v) => ({ ...v, [f.k]: out })); setWr(null); }
    catch (e) { setWr({ text: wr.text, busy: false, err: (e as Error).message || "The helper could not write it just now. You can type it yourself." }); }
  }
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Templates" onClick={(e) => e.target === e.currentTarget && (stopTalk(), onClose())}>
      <div className="sheet-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".4rem" }}>
          {step === "how" ? <h2 style={{ margin: 0 }}>{tpl.label}</h2> : <button type="button" className="bt ghost sm" onClick={() => { stopTalk(); wStop.current?.(); setStep(step === "done" ? "ask" : "how"); if (step === "done") setI(n - 1); }}>← Back</button>}
          <button type="button" className="bt ghost sm" onClick={() => { stopTalk(); onClose(); }}>Close</button>
        </div>
        {step === "how" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
          <p className="muted" style={{ margin: 0 }}>{tpl.about}</p>
          <button type="button" className="qs-item" onClick={() => go(0)} style={{ textAlign: "left" }}><span className="ico">🎤</span><span style={{ flex: 1 }}><b>Ask me, one part at a time</b><br /><span>You speak or type each part. I put the document together for you</span></span></button>
          <button type="button" className="qs-item" onClick={onLayout} style={{ textAlign: "left" }}><span className="ico">⌨️</span><span style={{ flex: 1 }}><b>Put the layout in, I will type</b><br /><span>Words in [brackets] are for you to replace</span></span></button>
        </div>}
        {step === "ask" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
          <p className="muted" style={{ margin: 0 }} aria-live="polite">{tpl.label} · part {i + 1} of {n}</p>
          <div style={{ height: 6, background: "var(--line,#d6dfdb)", borderRadius: 4 }}><div style={{ width: `${((i + 1) / n) * 100}%`, height: 6, background: "var(--seal,#0f6b56)", borderRadius: 4 }} /></div>
          <h3 style={{ margin: ".2rem 0 0" }}>{f.label}</h3><p className="muted" style={{ margin: 0 }}>{f.hint}</p>
          {wr && <p className="muted" style={{ margin: 0 }}>The finished part will appear here after I write it. You can still change it.</p>}
          <textarea aria-label={f.label} rows={f.long ? 6 : 2} value={vals[f.k] || ""} onChange={(e) => setVals({ ...vals, [f.k]: e.target.value })} style={{ margin: 0 }} />
          {f.long && onWrite && !wr && <button type="button" className="bt ghost" onClick={() => { stopTalk(); setWr({ text: "", busy: false, err: "" }); }}>Write this for me</button>}
          {f.long && onWrite && wr && <div className="card" style={{ padding: ".6rem", display: "grid", gap: ".4rem" }}>
            <b>Tell me in your own words what you want to say</b><p className="muted" style={{ margin: 0 }}>For example: I want to leave work from the 8th to the 20th of October for my sister&apos;s wedding. I will be back after that.</p>
            <textarea aria-label="What you want to say" rows={4} value={wr.text} onChange={(e) => setWr({ ...wr, text: e.target.value })} style={{ margin: 0 }} />
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>{can && <button type="button" className={rTalk ? "bt" : "bt ghost"} onClick={speakRough}>{rTalk ? "■ Stop speaking" : "🎤 Speak it"}</button>}<button type="button" className="bt" disabled={wr.busy || !wr.text.trim()} onClick={writeIt}>{wr.busy ? "Writing… (up to 30 seconds)" : "Write it for me"}</button><button type="button" className="bt ghost" onClick={() => { wStop.current?.(); wStop.current = null; setWr(null); }}>Cancel</button></div>
            <VoiceBar value="" onChange={() => {}} mic={false} />
            {wr.err && <p className="err" role="alert" style={{ margin: 0 }}>{wr.err}</p>}</div>}
          {sug && <div className="card" role="group" aria-label="Suggestion" style={{ padding: ".6rem", display: "grid", gap: ".4rem", borderLeft: "5px solid #0f6b56" }}>
            <b>Use this?</b><span style={{ fontSize: "1.05rem", overflowWrap: "anywhere" }}>“{sug.value}”</span><span className="muted" style={{ fontSize: ".85rem" }}>You wrote: {sug.raw}</span>
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt" onClick={acceptSug}>✓ Accept</button><button type="button" className="bt ghost" onClick={keepMine}>No, keep mine</button></div></div>}
          {!sug && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
            {can && !wr && <button type="button" className={talk ? "bt" : "bt ghost"} onClick={() => (talk ? stopTalk() : startField(i))}>{talk ? "■ Stop speaking" : "🎤 Speak this part"}</button>}
            {i > 0 && <button type="button" className="bt ghost" onClick={() => go(i - 1)}>← Back</button>}
            <button type="button" className="bt" onClick={() => go(i + 1)}>{last ? (aiFinish ? "Next →" : "Finish and preview") : "Next →"}</button>
          </div>}
          {can && <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Tip: when you finish a part, say &ldquo;next section&rdquo; and it moves on and keeps listening. Leave a part empty to fill it in later.</p>}
          {talk && <p className="muted" role="status" style={{ margin: 0 }}>Listening…</p>}{err && <p className="err" role="alert">{err}</p>}
        </div>}
        {step === "done" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
          <h3 style={{ margin: 0 }}>That is everything</h3>
          <button type="button" className="qs-item" onClick={() => onFinish(vals, "ai")} style={{ textAlign: "left" }}><span className="ico"></span><span style={{ flex: 1 }}><b>Write it properly for me</b><br /><span>The helper sets your details out as a finished document. Free</span></span></button>
          <button type="button" className="qs-item" onClick={() => onFinish(vals, "build")} style={{ textAlign: "left" }}><span className="ico">📝</span><span style={{ flex: 1 }}><b>Put them in as I wrote them</b><br /><span>Each part under its own heading. You can edit after</span></span></button>
        </div>}
        {canDictate() && step === "how" && <p className="muted" style={{ margin: ".4rem 0 0", fontSize: ".85rem" }}>Voice language: {LANGS.find(([v]) => v === lang)?.[1] || lang} (change it in Insert)</p>}
      </div>
    </div>
  );
}
