"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { Display, getDisplay, saveDisplay } from "../lib/display";

const PRESETS: { id: string; label: string; sub: string; d: Display }[] = [
  { id: "normal", label: "Normal", sub: "Bright and clear", d: { theme: "light", eye: 0 } },
  { id: "dark", label: "Dark", sub: "Easy at night", d: { theme: "dark", eye: 0 } },
  { id: "eye", label: "Eye comfort", sub: "Warm, less blue light", d: { theme: "light", eye: 50 } },
  { id: "darkeye", label: "Dark + eye comfort", sub: "Night reading", d: { theme: "dark", eye: 50 } },
];

/** Pick how the screen looks. Applies at once and is remembered on this device. */
export default function DisplaySheet({ onClose }: { onClose: () => void }) {
  const [d, setD] = useState<Display>({ theme: "light", eye: 0 });
  useEffect(() => { setD(getDisplay()); }, []);
  function change(n: Display) { setD(n); saveDisplay(n); }
  const preset = PRESETS.find((p) => p.d.theme === d.theme && (p.d.eye === 0) === (d.eye === 0) && (d.eye === 0 || p.d.eye > 0))?.id;
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Screen settings" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet-in">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Screen</h2>
          <button type="button" className="ib" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p className="muted" style={{ margin: ".3rem 0 .7rem" }}>Choose what is comfortable for your eyes. It is remembered on this device.</p>
        <div className="disp-grid" role="radiogroup" aria-label="Screen style">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={preset === p.id} className={`disp-opt ${p.id} ${preset === p.id ? "on" : ""}`} onClick={() => change(p.d)}>
              <b>{p.label}</b><span>{p.sub}</span>
            </button>))}
        </div>
        <div className="card" style={{ marginTop: ".8rem", boxShadow: "none" }}>
          <label style={{ display: "flex", alignItems: "center", gap: ".6rem", margin: 0, textTransform: "none", fontSize: ".95rem" }}>
            <input type="checkbox" checked={d.theme === "dark"} onChange={(e) => change({ ...d, theme: e.target.checked ? "dark" : "light" })} />Dark screen</label>
          <label style={{ display: "flex", alignItems: "center", gap: ".6rem", textTransform: "none", fontSize: ".95rem" }}>
            <input type="checkbox" checked={d.eye > 0} onChange={(e) => change({ ...d, eye: e.target.checked ? 50 : 0 })} />Eye comfort (blue light filter)</label>
          {d.eye > 0 && (
            <label style={{ textTransform: "none" }}>Warmth: {d.eye}%
              <input type="range" min={10} max={100} step={5} value={d.eye} onChange={(e) => change({ ...d, eye: Number(e.target.value) })} aria-label="Eye comfort strength" /></label>)}
          <label style={{ display: "flex", alignItems: "center", gap: ".6rem", textTransform: "none", fontSize: ".95rem" }}>
            <input type="checkbox" checked={d.theme === "auto"} onChange={(e) => change({ ...d, theme: e.target.checked ? "auto" : "light" })} />Match my device's dark setting</label>
        </div>
      </div>
    </div>
  );
}
