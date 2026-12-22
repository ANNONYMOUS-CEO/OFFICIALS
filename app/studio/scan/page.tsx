"use client";
import BackLink from "../../../components/BackLink";
import { useEffect, useState } from "react";
import { allKinds, readKeepers, KEEP_NAME } from "../../../lib/keepers";
import { useBackLayer } from "../../../lib/backlayer";
import ScanDocs from "../../../components/ScanDocs";
import ScanPack from "../../../components/ScanPack";
import ScanMine from "../../../components/ScanMine";
import ScanPassport from "../../../components/ScanPassport";
import ScanCutout from "../../../components/ScanCutout";

type Tab = "docs" | "sign" | "convert" | "mine" | "cutout" | "passport" | "pack";
const CARDS: { id: Tab; ico: string; title: string; sub: string }[] = [
  { id: "docs", ico: "📄", title: "Documents", sub: "Snap many pages, clean and brighten them, put them in order, and get one PDF, Word file or pictures." },
  { id: "sign", ico: "✍", title: "Sign a document", sub: "Attach or snap a document, sign it with your pen or your saved signature and stamp, then send, print or save it." },
  { id: "convert", ico: "🔄", title: "Convert (Word, Excel, text)", sub: "Snap or attach a page or PDF. I read the writing and give you Word, Excel, text, or open it in the typing page." },
  { id: "mine", ico: "⭐", title: "My things I use often", sub: "Signature, stamp, letterhead, logo, or a name you add. Scan once, save it, and tick it anywhere you work." },
  { id: "cutout", ico: "✂", title: "Remove background", sub: "Take the background off a logo, signature, stamp or a person. Fix the edges by painting what to keep or remove." },
  { id: "passport", ico: "🧑", title: "Passport photo", sub: "Snap yourself with any phone. I remove the background and frame it like a passport photo." },
];
/** One Scan page: say what you are scanning, then do it right here. */
export default function Scan() {
  const [tab, setTab] = useState<Tab | null>(null); const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => { const t = new URLSearchParams(location.search).get("tab"); if (t === "docs" || t === "sign" || t === "convert" || t === "mine" || t === "cutout" || t === "passport" || t === "pack") setTab(t); const k = readKeepers(); setSaved(allKinds().filter((x) => k[x]).map((x) => KEEP_NAME[x])); }, []);
  useBackLayer(tab !== null, () => setTab(null), () => undefined);
  const pick = (t: Tab | null) => { setTab(t); try { window.scrollTo(0, 0); } catch { /* fine */ } };
  return (
    <main className="wrap" style={{ maxWidth: tab === "docs" || tab === "sign" || tab === "convert" || tab === "pack" ? 1000 : 640 }}>
      <p style={{ margin: 0 }}><BackLink href="/studio">← Studio</BackLink></p>
      <h1 style={{ margin: ".3rem 0" }}>Scan</h1>
      <p className="muted" style={{ margin: "0 0 .7rem" }}>{tab ? "What are you scanning?" : "What do you want to scan?"}</p>
      <div role="tablist" aria-label="What are you scanning" style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", marginBottom: ".6rem" }}>
        {CARDS.map((c) => <button key={c.id} type="button" role="tab" aria-selected={tab === c.id} className={tab === c.id ? "bt sm" : "bt ghost sm"} onClick={() => pick(c.id)} style={{ margin: 0 }}>{c.ico} {c.title}</button>)}
      </div>
      {!tab && <div style={{ display: "grid", gap: ".5rem" }}>
        {CARDS.map((c) => <button key={c.id} type="button" className="qs-item" style={{ textAlign: "left" }} onClick={() => pick(c.id)}><span className="ico" aria-hidden="true">{c.ico}</span><span style={{ flex: 1 }}><b>{c.title}</b><br /><span>{c.sub}</span></span></button>)}
        <p className="muted" style={{ marginTop: ".4rem" }}>{saved.length ? `Saved on this device: ${saved.join(", ")}.` : "Nothing saved yet in My things."} Everything stays on this device. You can see it all in <a href="/files">My files</a>.</p>
      </div>}
      {tab === "docs" && <ScanDocs embedded />}
      {tab === "convert" && <ScanDocs embedded convert />}
      {tab === "sign" && <ScanDocs embedded signFirst />}
      {tab === "pack" && <><p style={{ margin: 0 }}><BackLink href="/studio/scan?tab=docs">← Scan documents</BackLink></p><h2 style={{ marginTop: ".3rem" }}>Document pack with a cover and contents</h2><ScanPack embedded /></>}
      {tab === "mine" && <ScanMine embedded />}
      {tab === "cutout" && <ScanCutout embedded />}
      {tab === "passport" && <ScanPassport embedded />}
    </main>
  );
}
