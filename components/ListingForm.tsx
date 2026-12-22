"use client";
import BackLink from "./BackLink";
import VoiceBar from "./VoiceBar";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { fileToDataUrl } from "../lib/img";
import { CITIES } from "../lib/ng";

const HOW: [string, string][] = [["walk_in", "You walk in to their place"], ["comes_to_you", "They come to you"], ["online", "Online or by phone"]];
type Photo = { src: string; keep?: number };

export default function ListingForm({ id }: { id?: string }) {
  const [f, setF] = useState({ type: "product", title: "", price: "", description: "", category: "", modes: [] as string[], business: "", city: "" });
  const [photos, setPhotos] = useState<Photo[]>([]); const [biz, setBiz] = useState<any[]>([]);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [ready, setReady] = useState(!id);
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/listings"); return; } } catch { /* blocked */ }
    api("/businesses/mine").then((r) => setBiz(Array.isArray(r) ? r : [])).catch(() => {});
    if (id) api(`/listings/${id}/mine`).then((d) => { setF({ type: d.type, title: d.title, price: d.price || "", description: d.description || "", category: d.category || "", modes: d.modes || [], business: d.business || "", city: d.city ? `${d.city}|${d.state}` : "" }); setPhotos((d.photos || []).map((_: string, i: number) => ({ src: `${process.env.NEXT_PUBLIC_API_URL}/img/l/${id}/${i}`, keep: i }))); setReady(true); }).catch((e) => setErr(e.message));
  }, [id]);
  const set = (k: string, v: any) => setF((o) => ({ ...o, [k]: v }));
  async function add(files: FileList | null) {
    if (!files) return; setErr("");
    try { const out: Photo[] = []; for (const file of Array.from(files).slice(0, 5 - photos.length)) out.push({ src: await fileToDataUrl(file, 1000) }); setPhotos((p) => [...p, ...out].slice(0, 5)); } catch (e) { setErr((e as Error).message); }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const c = CITIES.find((x) => `${x.city}|${x.state}` === f.city);
    const body = { type: f.type, title: f.title.trim(), price: f.price.trim(), description: f.description.trim(), category: f.category.trim(), modes: f.type === "service" ? f.modes : [], business: f.business || null,
      photos: photos.map((p) => (p.keep !== undefined ? `keep:${p.keep}` : p.src)), city: c?.city || "", state: c?.state || "", lat: c?.lat ?? null, lng: c?.lng ?? null };
    try { const r = id ? await api(`/listings/${id}`, "PUT", body).then(() => ({ id })) : await api("/listings", "POST", body); location.href = `/listing/${r.id}`; } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  if (!ready) return <div className="wide"><div className="skel" style={{ height: 200 }} /></div>;
  return (
    <form className="wide card" onSubmit={save}>
      <p style={{ margin: 0 }}><BackLink href="/listings">← My listings</BackLink></p>
      <h1>{id ? "Edit listing" : "Add a listing"}</h1>
      <div className="seg" style={{ gridTemplateColumns: "1fr 1fr" }} role="tablist" aria-label="What are you listing?">
        <span className="pill" style={{ width: "calc((100% - 8px)/2)", transform: `translateX(${f.type === "product" ? 0 : 100}%)` }} aria-hidden="true" />
        <button type="button" role="tab" aria-selected={f.type === "product"} onClick={() => set("type", "product")}>Something to sell<small>product or item</small></button>
        <button type="button" role="tab" aria-selected={f.type === "service"} onClick={() => set("type", "service")}>A service I offer<small>work I do for people</small></button>
      </div>
      <label>Title<input required minLength={2} maxLength={100} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={f.type === "product" ? "Rice 50kg bag" : "Plumber, I come to your house"} /></label>
      <label>Price (write it as you like)<input maxLength={40} value={f.price} onChange={(e) => set("price", e.target.value)} placeholder="NGN 85,000, or from NGN 5,000" /></label>
      <label>Category<input maxLength={40} value={f.category} onChange={(e) => set("category", e.target.value)} placeholder={f.type === "product" ? "Foodstuff, Electronics…" : "Plumbing, Mechanic, Therapy…"} /></label>
      <label>Describe it<textarea rows={5} maxLength={2000} value={f.description} onChange={(e) => set("description", e.target.value)} /><VoiceBar value={f.description} onChange={(v) => { set("description", v); }} showResult={false} /></label>
      {f.type === "service" && <fieldset style={{ border: 0, padding: 0 }}><legend style={{ fontWeight: 600 }}>How do people get this service?</legend>
        {HOW.map(([k, label]) => <label key={k} style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto", margin: 0 }} checked={f.modes.includes(k)} onChange={(e) => set("modes", e.target.checked ? [...f.modes, k] : f.modes.filter((m) => m !== k))} />{label}</label>)}</fieldset>}
      <label>Where are you based?<select value={f.city} onChange={(e) => set("city", e.target.value)}><option value="">Pick a city (so people see how far you are)</option>{CITIES.map((c) => <option key={c.city} value={`${c.city}|${c.state}`}>{c.city}, {c.state}</option>)}</select></label>
      {biz.length > 0 && <label>Post it under<select value={f.business} onChange={(e) => set("business", e.target.value)}><option value="">My personal page</option>{biz.map((b) => <option key={b.slug} value={b.slug}>{b.name} (business page)</option>)}</select></label>}
      <p style={{ marginBottom: ".2rem", fontWeight: 600 }}>Pictures (up to 5)</p>
      <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
        {photos.map((p, i) => <div key={i} style={{ position: "relative" }}><img src={p.src} alt={`Picture ${i + 1}`} width={96} height={72} style={{ objectFit: "cover", borderRadius: 10 }} /><button type="button" aria-label={`Remove picture ${i + 1}`} className="ib" style={{ position: "absolute", top: -8, right: -8, background: "#fff", width: 26, height: 26 }} onClick={() => setPhotos(photos.filter((_, k) => k !== i))}>×</button></div>)}
      </div>
      {photos.length < 5 && <label>Add pictures<input type="file" accept="image/*" multiple onChange={(e) => add(e.target.files)} /></label>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="bt" disabled={busy || f.title.trim().length < 2}>{busy ? "Saving…" : id ? "Save changes" : "Publish listing"}</button>
    </form>
  );
}
