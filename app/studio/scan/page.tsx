"use client";
import { useEffect, useState } from "react";
import { allKinds, readKeepers, KEEP_NAME } from "../../../lib/keepers";

const CARDS: { ico: string; title: string; sub: string; href: string }[] = [
  { ico: "🧑", title: "Passport photo", sub: "Snap yourself with any phone. I remove the background and frame it like a passport photo.", href: "/studio/scan/passport" },
  { ico: "⭐", title: "My things I use often", sub: "Signature, stamp, letterhead, logo, passport photo, or a name you add. Scan once, save, and tick it anywhere you work.", href: "/studio/scan/mine" },
  { ico: "📄", title: "Scan documents", sub: "Snap many pages, clean and brighten them, put them in order, and get one PDF or pictures.", href: "/docs/pack" },
];

export default function ScanHub() {
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => { const k = readKeepers(); setSaved(allKinds().filter((x) => k[x]).map((x) => KEEP_NAME[x])); }, []);
  return (
    <main className="wrap" style={{ maxWidth: 560 }}>
      <p style={{ margin: 0 }}><a href="/studio">← Studio</a></p>
      <h1 style={{ margin: ".3rem 0" }}>Scan and pick</h1>
      <p className="muted" style={{ margin: "0 0 .7rem" }}>What do you want to scan?</p>
      <div style={{ display: "grid", gap: ".5rem" }}>
        {CARDS.map((c) => <a key={c.title} className="qs-item" href={c.href}><span className="ico" aria-hidden="true">{c.ico}</span><span style={{ flex: 1 }}><b>{c.title}</b><br /><span>{c.sub}</span></span></a>)}
      </div>
      <p className="muted" style={{ marginTop: ".8rem" }}>{saved.length ? `Saved on this phone: ${saved.join(", ")}.` : "Nothing saved yet in My things."} Everything stays on this phone. You can see it all in <a href="/files">My files</a>.</p>
    </main>
  );
}
