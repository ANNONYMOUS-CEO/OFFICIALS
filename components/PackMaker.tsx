"use client";
import { useState } from "react";
import { PACK_SECTIONS, buildPack, type PackData } from "../lib/pack";

/** Choose what goes in, add who it is for, download one branded PDF. */
export default function PackMaker({ data, title = "Company profile PDF" }: { data: PackData; title?: string }) {
  const [sec, setSec] = useState<Record<string, boolean>>(Object.fromEntries(PACK_SECTIONS.map(([k]) => [k, true])));
  const [to, setTo] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function make() {
    setBusy(true); setErr("");
    try { const doc = await buildPack(data, { sections: sec, preparedFor: to }); doc.save(`${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "company"}-profile.pdf`); }
    catch (e) { setErr((e as Error).message || "Could not make the PDF"); } finally { setBusy(false); }
  }
  return (
    <section className="card" style={{ marginTop: ".8rem" }}>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      <p className="muted">One tidy PDF with a cover page, contents, letterhead on every page and a QR code to the live page.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: ".3rem 1rem" }}>
        {PACK_SECTIONS.map(([k, n]) => <label key={k} style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: 0 }}><input type="checkbox" style={{ width: "auto" }} checked={sec[k]} onChange={(e) => setSec({ ...sec, [k]: e.target.checked })} />{n}</label>)}
      </div>
      <label>Prepared for (optional)<input value={to} onChange={(e) => setTo(e.target.value)} placeholder="For example: Ministry of Works tender" maxLength={80} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button type="button" className="bt" onClick={make} disabled={busy}>{busy ? "Making PDF..." : "Download PDF"}</button>
    </section>
  );
}
