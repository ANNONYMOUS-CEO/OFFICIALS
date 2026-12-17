"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "../../../lib/api";
import MessageBox from "../../../components/MessageBox";

export default function BusinessPage({ params }: { params: { slug: string } }) {
  const [b, setB] = useState<any>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    api(`/b/${params.slug}`).then(setB).catch((e) => setError(e.message));
    QRCode.toDataURL(location.href, { width: 240 }).then(setQr);
  }, [params.slug]);
  if (error) return <p>{error}</p>;
  if (!b) return <p>Loading page</p>;

  const place = [b.address, b.city, b.state].filter(Boolean).join(", ");
  const map = b.lat != null
    ? `https://www.google.com/maps?q=${b.lat},${b.lng}`
    : place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : "";
  const socials: [string, string][] = [
    ["Instagram", b.instagram && `https://instagram.com/${b.instagram}`],
    ["Facebook", b.facebook && `https://facebook.com/${b.facebook}`],
    ["TikTok", b.tiktok && `https://tiktok.com/@${b.tiktok}`],
    ["X", b.x && `https://x.com/${b.x}`],
  ];
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: b.name, url: location.href });
      else { await navigator.clipboard.writeText(location.href); setNote("Link copied"); }
    } catch { /* cancelled */ }
  }
  async function report(e: React.FormEvent) {
    e.preventDefault();
    try { await api(`/b/${params.slug}/report`, "POST", { reason }); setNote("Thank you. We will look into it."); setReporting(false); setReason(""); }
    catch (err) { setNote((err as Error).message); }
  }

  return (
    <div className="card">
      {b.logo && <img className="logo" src={b.logo} alt={`${b.name} logo`} />}
      <h1>{b.name}</h1>
      <p><strong>{b.category}</strong>{place && <span className="muted"> | {place}</span>}</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{b.description}</p>
      <p>
        {b.phone && <a className="btn" href={`tel:${b.phone}`}>Call</a>}
        {b.whatsapp && <a className="btn" href={`https://wa.me/${b.whatsapp}`}>WhatsApp</a>}
        {b.email && <a className="btn" href={`mailto:${b.email}`}>Email</a>}
        {b.website && <a className="btn" href={b.website} rel="noopener noreferrer">Website</a>}
        {map && <a className="btn" href={map} rel="noopener noreferrer">Directions</a>}
        <button type="button" onClick={share}>Share</button>
      </p>
      <p>{socials.filter(([, u]) => u).map(([n, u]) => <a key={n} href={u} rel="noopener noreferrer" style={{ marginRight: 12 }}>{n}</a>)}</p>
      <MessageBox path={`/b/${params.slug}/message`} label="Message this business" />
      {b.items.length > 0 && <h2>Products and services</h2>}
      <div className="grid">
        {b.items.map((it: any, i: number) => (
          <div className="row" key={i}>
            {it.photo && <img className="thumb" src={it.photo} alt={it.title} />}
            <strong>{it.title}</strong> {it.price && <span>| {it.price}</span>}
            <p style={{ whiteSpace: "pre-wrap" }}>{it.description}</p>
          </div>
        ))}
      </div>
      {qr && <img className="qr" src={qr} alt="QR code for this page" />}
      <p role="status">{note}</p>
      {reporting
        ? <form onSubmit={report}><label>What is wrong with this page?<textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></label><button>Send report</button></form>
        : <button className="link" onClick={() => setReporting(true)}>Report this page</button>}
    </div>
  );
}
