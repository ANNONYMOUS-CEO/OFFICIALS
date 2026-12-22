"use client";
import { useBackLayer } from "../lib/backlayer";
import SetsView, { type SetPic } from "./SetsView";
/** The saved sets in a pop-up (used from the preview). */
export default function PeopleSheet({ current, onApply, onClose }: { current: SetPic[]; onApply: (items: SetPic[]) => void; onClose: () => void }) {
  useBackLayer(true, onClose);
  return <div className="sheet" role="dialog" aria-modal="true" aria-label="My people" style={{ zIndex: 200 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div className="sheet-in" style={{ maxWidth: "42rem", display: "grid", gap: ".6rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>My people</h2><button type="button" className="bt ghost sm" onClick={onClose} aria-label="Close">✕</button></div>
      <SetsView current={current} onApply={(a) => { onApply(a); onClose(); }} />
    </div></div>;
}
