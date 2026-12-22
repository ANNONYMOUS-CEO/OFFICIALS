"use client";
import VoiceBar from "../../../components/VoiceBar";
import { useParams } from "next/navigation";
import BusinessRequests from "../../../components/BusinessRequests";
import AnnounceComposer from "../../../components/AnnounceComposer";
import GetVerified from "../../../components/GetVerified";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { resizeJpeg, squarePhoto } from "../../../lib/photo";

const TEXT: [string, string][] = [
  ["name", "Business name"], ["category", "What you do (for example Mechanic, Car dealer)"],
  ["city", "City or town"], ["state", "State"], ["address", "Address"],
  ["phone", "Phone number"], ["whatsapp", "WhatsApp number"], ["email", "Email"], ["website", "Website"],
  ["instagram", "Instagram username"], ["facebook", "Facebook username"], ["tiktok", "TikTok username"], ["x", "X username"],
];

export default function EditBusiness() {
  const params = useParams() as { slug: string };
  const [b, setB] = useState<any>(null);
  const [note, setNote] = useState("");
  useEffect(() => { api(`/b/${params.slug}`).then(setB).catch((e) => setNote(e.message)); }, [params.slug]);
  if (!b) return <p>{note || "Loading your page"}</p>;
  const set = (k: string, v: unknown) => setB({ ...b, [k]: v });
  const setItem = (i: number, k: string, v: unknown) =>
    set("items", b.items.map((x: any, n: number) => (n === i ? { ...x, [k]: v } : x)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    let whatsapp = (b.whatsapp || "").replace(/\D/g, "");
    if (/^0\d{10}$/.test(whatsapp)) whatsapp = "234" + whatsapp.slice(1);
    try {
      await api(`/businesses/${params.slug}`, "PUT", {
        ...b, whatsapp, email: b.email || null, website: b.website || null,
        items: b.items.filter((x: any) => x.title.trim()),
      });
      setNote("Saved");
    } catch (err) { setNote((err as Error).message); }
  }
  async function remove() {
    if (!confirm("Delete this page for good?")) return;
    await api(`/businesses/${params.slug}`, "DELETE");
    location.href = "/business";
  }
  function useLocation() {
    navigator.geolocation.getCurrentPosition(
      (pos) => { setB({ ...b, lat: pos.coords.latitude, lng: pos.coords.longitude }); setNote("Location added. Save the page to publish it."); },
      () => setNote("We could not get your location. Allow location access and try again."));
  }

  return (
    <>
    <form onSubmit={save}>
      <h1>Edit {b.name}</h1>
      <nav><a href="/business">All pages</a><a href={`/business/${params.slug}/docs`}>Quotes and invoices</a><a href={`/b/${params.slug}`}>View public page</a></nav>
      <p className="muted">Everything on this page is public.</p>
      {b.logo && <img className="logo" src={b.logo} alt="Your logo" />}
      <label>Logo<input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set("logo", await squarePhoto(f, 200)); }} /></label>
      {TEXT.map(([k, label]) => (
        <label key={k}>{label}<input value={b[k] || ""} onChange={(e) => set(k, e.target.value)} list={k === "category" ? "cats" : undefined} /></label>
      ))}
      <datalist id="cats">
        {["Car dealer", "Mechanic", "Plumber", "Carpenter", "Electrician", "Cleaner", "Event organiser", "Caterer", "Tailor", "Barber or salon", "Real estate", "IT services"].map((c) => <option key={c} value={c} />)}
      </datalist>
      <fieldset style={{ border: 0, padding: 0 }}><legend style={{ fontWeight: 600 }}>What does this page do?</legend>
        <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="radio" style={{ width: "auto", margin: 0 }} name="offer" checked={(b.offer || "products") === "products"} onChange={() => set("offer", "products")} />We sell things (shows under “Shop and buy”)</label>
        <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="radio" style={{ width: "auto", margin: 0 }} name="offer" checked={b.offer === "services"} onChange={() => set("offer", "services")} />We do work for people (shows under “Hire a service”)</label></fieldset>
      {b.offer === "services" && <fieldset style={{ border: 0, padding: 0 }}><legend style={{ fontWeight: 600 }}>How do people get the service?</legend>
        {[["walk_in", "They walk in to our place"], ["comes_to_you", "We go to them"], ["online", "Online or by phone"]].map(([k, label]) => <label key={k} style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto", margin: 0 }} checked={(b.service_modes || []).includes(k)} onChange={(e) => set("service_modes", e.target.checked ? [...(b.service_modes || []), k] : (b.service_modes || []).filter((m: string) => m !== k))} />{label}</label>)}</fieldset>}
      <label>About your business<textarea rows={5} value={b.description || ""} onChange={(e) => set("description", e.target.value)} /><VoiceBar value={b.description || ""} onChange={(v) => { set("description", v); }} showResult={false} /></label>
      <p className="muted">WhatsApp: type your number, for example 08012345678.</p>

      <h2>Location on the map</h2>
      <p>{b.lat != null ? "Your location is set. People near you can find this page." : "Add your location so people nearby can find you."}</p>
      <button type="button" onClick={useLocation}>Use my current location</button>
      {b.lat != null && <button type="button" className="link" onClick={() => setB({ ...b, lat: null, lng: null })}>Remove location</button>}

      <h2>Products and services</h2>
      {b.items.map((it: any, i: number) => (
        <div className="row" key={i}>
          <label>Name<input value={it.title} onChange={(e) => setItem(i, "title", e.target.value)} /></label>
          <label>Price<input value={it.price} onChange={(e) => setItem(i, "price", e.target.value)} /></label>
          <label>Details<textarea rows={2} value={it.description} onChange={(e) => setItem(i, "description", e.target.value)} /><VoiceBar value={it.description} onChange={(v) => { setItem(i, "description", v); }} showResult={false} /></label>
          {it.photo && <img className="thumb" style={{ maxWidth: 160 }} src={it.photo} alt="" />}
          <label>Photo<input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setItem(i, "photo", await resizeJpeg(f)); }} /></label>
          <button type="button" className="link" onClick={() => set("items", b.items.filter((_: any, n: number) => n !== i))}>Remove this item</button>
        </div>
      ))}
      {b.items.length < 12 && <button type="button" onClick={() => set("items", [...b.items, { title: "", price: "", description: "", photo: null }])}>Add a product or service</button>}

      <p><button>Save page</button></p>
      <p role="status">{note}</p>
      <button type="button" className="link" onClick={remove}>Delete this page</button>
    </form>
    <BusinessRequests slug={params.slug} />
    <AnnounceComposer slug={params.slug} />
    <GetVerified kind="b" refId={params.slug} verified={!!b.verified} />
    </>
  );
}
