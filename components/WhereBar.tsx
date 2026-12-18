"use client";
import { useState } from "react";
import { CITIES } from "../lib/ng";
import Icon from "./Icon";
import { useWhere } from "../lib/where";

/** Always says which location is being used, in bold, and lets the person change it. */
export default function WhereBar({ w }: { w: ReturnType<typeof useWhere> }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");
  const [street, setStreet] = useState("");
  const city = CITIES.find((c) => `${c.city}|${c.state}` === pick);
  return (
    <>
      <div className="wherebar" role="status" aria-label="Location used">
        <Icon name="pin" />
        <div><b data-testid="where-label">{w.label}</b><div className="sub">Showing results near: {w.sub}{w.use === "gps" && w.base && w.apart !== null && w.apart > 5 ? ` · ${w.apart} km from your base (${w.base.city})` : ""}</div></div>
        <div className="acts">
          <button type="button" className="bt sm" onClick={() => w.locate()} disabled={w.busy}>{w.busy ? "Finding you" : w.here ? "Update my location" : "Use my current location"}</button>
          {w.base && w.use === "gps" && <button type="button" className="bt sm ghost" onClick={() => w.setUse("base")}>Use base: {w.base.city}</button>}
          <button type="button" className="bt sm ghost" onClick={() => setOpen(!open)}>{w.base ? "Change base address" : "Set base address"}</button>
        </div>
      </div>
      {w.error && <p className="err" role="alert">{w.error}</p>}
      {open && (
        <div className="panel">
          <label>City<select value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Pick your city</option>{CITIES.map((c) => <option key={c.city} value={`${c.city}|${c.state}`}>{c.city}, {c.state}</option>)}</select></label>
          <label>Street or area (optional)<input value={street} maxLength={120} onChange={(e) => setStreet(e.target.value)} placeholder="Kpaduma 1, Asokoro Extension" /></label>
          <div style={{ alignSelf: "end" }}><button type="button" className="bt" disabled={!city} onClick={async () => { if (city) { await w.saveBase({ city: city.city, state: city.state, street, lat: city.lat, lng: city.lng }); setOpen(false); } }}>Save base address</button>
            <p className="muted" style={{ fontSize: ".78rem", margin: ".4rem 0 0" }}>Your base is where you live or work. Distance is measured from the centre of this city.</p></div>
        </div>)}
    </>
  );
}
