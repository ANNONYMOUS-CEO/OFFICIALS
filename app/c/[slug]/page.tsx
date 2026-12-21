"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "../../../lib/api";
import { kindName, openData } from "../../../lib/vault";
import VerifiedBadge from "../../../components/VerifiedBadge";
import PackMaker from "../../../components/PackMaker";
import Lightbox from "../../../components/Lightbox";

export default function PublicCompany() {
  const [zoom, setZoom] = useState<{ src: string; label: string } | null>(null);
  const params = useParams() as { slug: string };
  const [c, setC] = useState<any>(null); const [err, setErr] = useState(""); const [qr, setQr] = useState("");
  useEffect(() => { api(`/c/${params.slug}`).then(setC).catch((e) => setErr(e.message)); QRCode.toDataURL(location.href, { width: 200 }).then(setQr).catch(() => {}); }, [params.slug]);
  async function open(id: string) { try { const r = await api(`/c/${params.slug}/docs/${id}`); if (r.file) openData(r.file); } catch (e) { setErr((e as Error).message); } }
  if (err && !c) return <div className="wide"><p className="err" role="alert">{err}</p></div>;
  if (!c) return <div className="wide"><div className="skel" style={{ height: 160 }} /></div>;
  const arr = (k: string) => (Array.isArray(c[k]) ? c[k] : []);
  const place = [c.address, c.city, c.state].filter(Boolean).join(", ");
  const Sec = ({ title, show, children }: { title: string; show: boolean; children: any }) => (show ? <section className="card" style={{ marginTop: ".8rem" }}><h2 style={{ marginTop: 0 }}>{title}</h2>{children}</section> : null);
  return (
    <div className="wide">
      {zoom && <Lightbox slides={[zoom]} onClose={() => setZoom(null)} />}
      {c.cover && <img src={c.cover} alt="" style={{ width: "100%", maxHeight: 180, objectFit: "cover", borderRadius: 14 }} />}
      <div style={{ display: "flex", gap: ".8rem", alignItems: "center", margin: ".8rem 0" }}>
        {c.logo && <img src={c.logo} alt="Logo" style={{ width: 64, height: 64, objectFit: "contain" }} />}
        <div><h1 style={{ margin: 0 }}>{c.name}<VerifiedBadge on={c.verified} /></h1><p className="muted" style={{ margin: 0 }}>{c.tagline}</p></div>
      </div>
      <p className="muted">{[c.industry, c.size && `${c.size} staff`, c.founded && `Founded ${c.founded}`, c.rc_number && `CAC ${c.rc_number}`].filter(Boolean).join(" · ")}</p>
      <Sec title="About us" show={!!c.about || !!c.mission || !!c.vision}>
        {c.about && <p style={{ whiteSpace: "pre-wrap" }}>{c.about}</p>}{c.mission && <p><b>Mission:</b> {c.mission}</p>}{c.vision && <p><b>Vision:</b> {c.vision}</p>}</Sec>
      <Sec title="Services" show={arr("services").length > 0}>{arr("services").map((s: any, i: number) => <p key={i}><b>{s.title}</b>{s.text && <><br />{s.text}</>}</p>)}</Sec>
      <Sec title="Projects done" show={arr("projects").length > 0}>{arr("projects").map((s: any, i: number) => <p key={i}>{s.photo && <button type="button" className="pavatar" style={{ display: "block", borderRadius: 12, marginBottom: ".3rem" }} onClick={() => setZoom({ src: s.photo, label: s.title })} aria-label={`Enlarge ${s.title}`}><img src={s.photo.startsWith("http") ? s.photo : (process.env.NEXT_PUBLIC_API_URL || "") + s.photo} alt={s.title} loading="lazy" style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 12 }} /></button>}<b>{s.title}</b>{(s.client || s.year) && <span className="muted"> · {[s.client, s.year].filter(Boolean).join(", ")}</span>}{s.text && <><br />{s.text}</>}</p>)}</Sec>
      <Sec title="Leadership" show={arr("leaders").length > 0}>{arr("leaders").map((s: any, i: number) => <p key={i}><b>{s.name}</b>{s.role && <span className="muted"> · {s.role}</span>}</p>)}</Sec>
      <Sec title="Awards" show={arr("awards").length > 0}>{arr("awards").map((s: any, i: number) => <p key={i}><b>{s.title}</b>{s.text && <span className="muted"> · {s.text}</span>}</p>)}</Sec>
      <Sec title="Clients" show={arr("clients").length > 0}><p>{arr("clients").join(" · ")}</p></Sec>
      <Sec title="Documents" show={arr("documents").length > 0}>{arr("documents").map((d: any) => (
        <p key={d.id}><b>{d.title}</b> <span className="muted">{kindName(d.kind)}{d.number && ` · ${d.number}`}{d.status === "expired" && " · expired"}</span> {d.has_file && <button type="button" className="link" onClick={() => open(d.id)}>View</button>}</p>))}</Sec>
      <PackMaker data={{ name: c.name, tagline: c.tagline, logo: c.logo, primary: c.look?.primary || "#0f6b56", secondary: c.look?.secondary || "#c99a2e", font: c.look?.font, founded: c.founded, industry: c.industry, size: c.size, rc: c.rc_number,
        address: place, phone: c.phone, email: c.email, website: c.website, url: typeof location !== "undefined" ? location.href : "", about: c.about, mission: c.mission, vision: c.vision, leaders: arr("leaders"), services: arr("services"),
        projects: arr("projects"), awards: arr("awards"), clients: arr("clients"), documents: arr("documents").map((d: any) => ({ title: d.title, kind: d.kind, number: d.number })) }} />
      <Sec title="Contact" show={!!(place || c.phone || c.email || c.website)}>
        {place && <p>{place}</p>}{c.phone && <p><a href={`tel:${c.phone}`}>{c.phone}</a></p>}{c.email && <p><a href={`mailto:${c.email}`}>{c.email}</a></p>}{c.website && <p>{c.website}</p>}
        {qr && <img src={qr} alt="QR code for this page" width={110} height={110} />}</Sec>
    </div>
  );
}
