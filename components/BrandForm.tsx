"use client";
import { useState } from "react";
import { api } from "../lib/api";
import { fileToDataUrl } from "../lib/img";
import type { Brand } from "../lib/templates";

const FONTS = ["DM Sans", "Fraunces", "Georgia", "Arial", "Times New Roman", "Courier New"];
export const EMPTY_BRAND: Brand = { name: "", tagline: "", address: "", phone: "", email: "", website: "", reg_no: "", primary: "#0f6b56", secondary: "#c99a2e", font: "DM Sans", logo: null };

/** Name, contact lines, colours, font and logo that every template picks up. One per account. */
export default function BrandForm({ space, brand, onSaved }: { space: string; brand: Brand; onSaved: (b: Brand) => void }) {
  const [b, setB] = useState<Brand>(brand);
  const [err, setErr] = useState(""); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false);
  const set = (k: keyof Brand, v: string) => { setB({ ...b, [k]: v }); setOk(false); };
  const text = (k: keyof Brand, label: string) => <label key={k}>{label}<input value={(b[k] as string) || ""} onChange={(e) => set(k, e.target.value)} /></label>;
  async function logo(f?: File) { if (!f) return; setErr(""); try { setB({ ...b, logo: await fileToDataUrl(f, 600, true) }); setOk(false); } catch (e) { setErr((e as Error).message); } }
  async function save() {
    setBusy(true); setErr("");
    try { const r = await api(`/brand/${encodeURIComponent(space)}`, "PUT", b); const nb = { ...b, logo: r?.logo ?? b.logo }; setB(nb); setOk(true); onSaved(nb); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Brand kit</h2>
      <p className="muted">These details fill into every template, so letters, invoices and ID cards look the same.</p>
      {text("name", "Name")}{text("tagline", "Tagline")}{text("address", "Address")}{text("phone", "Phone")}{text("email", "Email")}{text("website", "Website")}{text("reg_no", "CAC number (if any)")}
      <label>Main colour<input type="color" value={b.primary} onChange={(e) => set("primary", e.target.value)} /></label>
      <label>Accent colour<input type="color" value={b.secondary} onChange={(e) => set("secondary", e.target.value)} /></label>
      <label>Font<select value={b.font} onChange={(e) => set("font", e.target.value)}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
      <label>Logo (PNG or JPEG)<input type="file" accept="image/png,image/jpeg" onChange={(e) => logo(e.target.files?.[0])} /></label>
      {b.logo && <p><img src={b.logo} alt="Logo preview" style={{ maxHeight: 64, maxWidth: 160 }} /> <button type="button" className="link" onClick={() => setB({ ...b, logo: null })}>Remove</button></p>}
      {err && <p className="err" role="alert">{err}</p>}{ok && <p className="badge" role="status">Brand kit saved</p>}
      <button type="button" className="bt" onClick={save} disabled={busy}>Save brand kit</button>
    </div>
  );
}
