"use client";
import VoiceBar from "../../../components/VoiceBar";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../lib/api";
import StudioAssets from "../../../components/StudioAssets";
import { CARD_TEMPLATES, FLYER_TEMPLATES, THEMES, cardSheet, drawCard, drawFlyer, drawLogo, initials, type Info, type LogoOpts, type Theme } from "../../../lib/studio";

const blank: Info = { name: "Your name", subtitle: "", phone: "", email: "", website: "", address: "", url: "", logo: null, headline: "Our services", details: "" };

function loadImg(src?: string | null): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (/^https?:/.test(src)) img.crossOrigin = "anonymous"; // lets cards with a cloud photo be exported
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
const fileName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "officials";
function download(canvas: HTMLCanvasElement, name: string) {
  canvas.toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob!); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, "image/png");
}
async function pdf(canvas: HTMLCanvasElement, name: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
  doc.save(name);
}

export default function StudioQuick() {
  const [sources, setSources] = useState<{ key: string; label: string }[]>([]);
  const [source, setSource] = useState("me");
  const [info, setInfo] = useState<Info>(blank);
  const [tab, setTab] = useState<"card" | "flyer" | "logo">("card");
  const [cardT, setCardT] = useState(0);
  const [flyerT, setFlyerT] = useState(0);
  const [theme, setTheme] = useState<Theme>(THEMES["Green and gold"]);
  const [logoOpts, setLogoOpts] = useState<LogoOpts>({ text: "", shape: "circle", wordmark: false });
  const [note, setNote] = useState("");
  const [isLocal, setIsLocal] = useState(false);
  const [guest, setGuest] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const me = useRef<any>(null);

  async function pick(key: string, meData = me.current) {
    setSource(key);
    if (key === "me") {
      const p = meData.profile;
      setInfo({ ...blank, name: p.full_name || meData.username, subtitle: p.headline || "", phone: p.phone || "", website: p.website || "",
        address: p.location || "", url: `${location.origin}/u/${meData.username}`, logo: await loadImg(meData.photo),
        details: p.bio || "" });
    } else {
      const b = await api(`/b/${key}`);
      setInfo({ ...blank, name: b.name, subtitle: b.category || "", phone: b.phone || "", email: b.email || "", website: b.website || "",
        address: [b.address, b.city].filter(Boolean).join(", "), url: `${location.origin}/b/${key}`, logo: await loadImg(b.logo),
        details: b.items.length ? b.items.map((i: any) => i.title + (i.price ? " - " + i.price : "")).join("\n") : b.description || "" });
    }
  }
  useEffect(() => {
    setIsLocal(location.hostname === "localhost");
    let signedIn = false;
    try { signedIn = !!localStorage.getItem("token"); } catch { /* storage blocked */ }
    if (!signedIn) { setGuest(true); setSources([{ key: "guest", label: "Start from blank" }]); setSource("guest"); setInfo({ ...blank, url: location.origin }); return; }
    Promise.all([api("/me"), api("/businesses/mine")]).then(([m, list]) => {
      me.current = m;
      setSources([{ key: "me", label: "My personal page" }, ...list.map((b: any) => ({ key: b.slug, label: b.name }))]);
      pick("me", m);
    }).catch(() => (location.href = "/"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    if (tab === "card") drawCard(c, info, theme, cardT);
    else if (tab === "flyer") drawFlyer(c, info, theme, flyerT);
    else drawLogo(c, info.name, theme, logoOpts);
  }, [tab, info, theme, cardT, flyerT, logoOpts]);

  const text = (k: keyof Info, label: string, area = false) => (
    <label key={k}>{label}
      {area ? <><textarea rows={4} value={info[k] as string} onChange={(e) => setInfo({ ...info, [k]: e.target.value })} /><VoiceBar value={info[k] as string} onChange={(v) => { setInfo({ ...info, [k]: v }); }} showResult={false} /></>
        : <input value={info[k] as string} onChange={(e) => setInfo({ ...info, [k]: e.target.value })} />}
    </label>
  );
  const choose = (names: string[], current: number, set: (n: number) => void) => (
    <p>{names.map((n, i) => <button key={n} type="button" className="link" onClick={() => set(i)}>{i === current ? `[${n}]` : n}</button>)}</p>
  );

  async function setPageLogo() {
    const mk = document.createElement("canvas");
    drawLogo(mk, info.name, theme, { ...logoOpts, wordmark: false });
    const sq = document.createElement("canvas");
    sq.width = sq.height = 200;
    const ctx = sq.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 200, 200);
    ctx.drawImage(mk, 10, 10, 180, 180);
    const dataUrl = sq.toDataURL("image/jpeg", 0.9);
    try {
      const pub = await api(`/b/${source}`);
      await api(`/businesses/${source}`, "PUT", { ...pub, logo: dataUrl, email: pub.email || null, website: pub.website || null });
      setInfo({ ...info, logo: await loadImg(dataUrl) });
      setNote("Saved as your business logo");
    } catch (e) { setNote((e as Error).message); }
  }
  async function sheet() { await pdf(await cardSheet(info, theme, cardT), `${fileName(info.name)}-cards.pdf`); }
  async function flyerPdf() { const c = document.createElement("canvas"); await drawFlyer(c, info, theme, flyerT); await pdf(c, `${fileName(info.name)}-flyer.pdf`); }

  return (
    <>
      <h1>Studio</h1>
      {guest && <p className="safety" role="note"><b>You are trying Studio as a visitor.</b> Make cards, flyers and logos and download them free. <a href="/register?next=/studio">Create a free account</a> to fill them in from your profile and save your work.</p>}
      {!guest && <StudioAssets />}
      <nav><a href="/studio/designs">Design editor (letters, invoices, ID cards)</a><a href="/studio/photo">Photo tools (crop, draw, fill, clone)</a><a href="/profile">Profile</a><a href="/business">My business pages</a></nav>
      <label>Make it for
        <select value={source} onChange={(e) => pick(e.target.value)}>{sources.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
      </label>
      <p>{(["card", "flyer", "logo"] as const).map((t) => (
        <button key={t} type="button" className={tab === t ? "" : "link"} onClick={() => setTab(t)} style={{ marginRight: 8 }}>
          {{ card: "Business card", flyer: "Flyer", logo: "Logo" }[t]}</button>))}</p>
      {isLocal && <p className="muted">The QR code points to this computer. Print only after your app is live on its real address.</p>}
      <canvas ref={canvas} style={{ width: "100%", maxWidth: tab === "flyer" ? 320 : 460, border: "1px solid #b8c8c2", background: "#fff" }} />

      {tab === "card" && choose(CARD_TEMPLATES, cardT, setCardT)}
      {tab === "flyer" && choose(FLYER_TEMPLATES, flyerT, setFlyerT)}
      <p>{Object.entries(THEMES).map(([n, t]) => <button key={n} type="button" className="link" onClick={() => setTheme(t)}>{n}</button>)}</p>
      <label>Main colour<input type="color" value={theme.bg} onChange={(e) => setTheme({ ...theme, bg: e.target.value })} /></label>
      <label>Accent colour<input type="color" value={theme.accent} onChange={(e) => setTheme({ ...theme, accent: e.target.value })} /></label>

      {tab === "logo" ? (
        <>
          <label>Letters in the logo (up to 3)<input maxLength={3} value={logoOpts.text} placeholder={initials(info.name)} onChange={(e) => setLogoOpts({ ...logoOpts, text: e.target.value })} /></label>
          <label>Shape
            <select value={logoOpts.shape} onChange={(e) => setLogoOpts({ ...logoOpts, shape: e.target.value as LogoOpts["shape"] })}>
              <option value="circle">Circle</option><option value="rounded">Rounded square</option><option value="hexagon">Hexagon</option></select></label>
          <label><input type="checkbox" checked={logoOpts.wordmark} onChange={(e) => setLogoOpts({ ...logoOpts, wordmark: e.target.checked })} />Show the name under the logo</label>
          {text("name", "Name")}
          <p><button type="button" onClick={() => download(canvas.current!, `${fileName(info.name)}-logo.png`)}>Download logo (PNG)</button></p>
          {!guest && source !== "me" && <button type="button" onClick={setPageLogo}>Use as my business page logo</button>}
        </>
      ) : (
        <>
          {text("name", tab === "card" ? "Name" : "Business name")}
          {text("subtitle", tab === "card" ? "Job title or what you do" : "What you do")}
          {tab === "flyer" && text("headline", "Headline")}
          {tab === "flyer" && text("details", "Details (one line each)", true)}
          {text("phone", "Phone")}{text("email", "Email")}{text("website", "Website")}{text("address", "Address")}
          {tab === "card" ? (
            <p>
              <button type="button" onClick={() => download(canvas.current!, `${fileName(info.name)}-card.png`)}>Download card (PNG)</button>{" "}
              <button type="button" onClick={sheet}>Download A4 sheet of 10 cards (PDF)</button>
            </p>
          ) : (
            <p>
              <button type="button" onClick={() => download(canvas.current!, `${fileName(info.name)}-flyer.png`)}>Download flyer (PNG)</button>{" "}
              <button type="button" onClick={flyerPdf}>Download flyer (PDF)</button>
            </p>
          )}
        </>
      )}
      <p role="status">{note}</p>
    </>
  );
}
