"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import VerifiedBadge from "./VerifiedBadge";
import Stars from "./Stars";
import Icon from "./Icon";
import { socialLinks, waLink } from "../lib/social";
import Lightbox from "./Lightbox";

/** Top of a seller page: who they are, how to reach them in one tap, and all their links in one row. */
export default function ProfileHead({ name, image, round, verified, headline, place, rating, ratingCount, extra, phone, whatsapp, email, website, map, social, onMessage }:
  { name: string; image?: string | null; round?: boolean; verified?: boolean; headline?: string; place?: string; rating?: number | null; ratingCount?: number; extra?: string;
    phone?: string; whatsapp?: string; email?: string; website?: string | null; map?: string; social: any; onMessage?: () => void }) {
  const [note, setNote] = useState("");
  const [zoom, setZoom] = useState(false);
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: name, url: location.href });
      else { await navigator.clipboard.writeText(location.href); setNote("Link copied"); setTimeout(() => setNote(""), 2000); }
    } catch { /* cancelled */ }
  }
  const wa = waLink(whatsapp);
  const links = socialLinks(social);
  return (
    <div className="phead">
      {zoom && image && <Lightbox slides={[{ src: image, label: name }]} onClose={() => setZoom(false)} />}
      <div className="top">
        {image ? <button type="button" className="pavatar" onClick={() => setZoom(true)} aria-label="Enlarge picture"><img className={round ? "av round" : "av"} src={image} alt="" referrerPolicy="no-referrer" /></button> : <span className={round ? "av round" : "av"} aria-hidden="true">{(name.trim()[0] || "?").toUpperCase()}</span>}
        <div style={{ minWidth: 0 }}>
          <h1>{name}<VerifiedBadge on={!!verified} /></h1>
          {headline && <p className="hl">{headline}</p>}
          <p className="muted" style={{ margin: ".15rem 0 0" }}>{place && <span><Icon name="pin" />{place}</span>}{extra && <span> {place ? "· " : ""}{extra}</span>}</p>
          {rating != null && <div style={{ marginTop: ".2rem" }}><Stars value={rating} count={ratingCount} size={14} /></div>}
        </div>
      </div>
      <div className="acts">
        {phone && <a className="bt gold" href={`tel:${phone}`}>Call</a>}
        {wa && <a className="bt" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        {onMessage && <button type="button" className="bt ghost" onClick={onMessage}>Message</button>}
        {email && <a className="bt ghost" href={`mailto:${email}`}>Email</a>}
        {website && <a className="bt ghost" href={website} target="_blank" rel="noopener noreferrer">Website</a>}
        {map && <a className="bt ghost" href={map} target="_blank" rel="noopener noreferrer">Directions</a>}
        <button type="button" className="bt ghost" onClick={share}><Icon name="share" className="" />Share</button>
      </div>
      {links.length > 0 && <div className="chips" aria-label="Find them online">{links.map(([n, u]) => <a key={n} className="chip" href={u} target="_blank" rel="noopener noreferrer nofollow">{n}</a>)}</div>}
      {note && <p role="status" className="muted">{note}</p>}
    </div>
  );
}
