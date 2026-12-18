"use client";
import SellerListings from "../../../components/SellerListings";
import { useParams } from "next/navigation";
import ReportButton from "../../../components/ReportButton";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "../../../lib/api";
import Reviews from "../../../components/Reviews";
import VerifiedBadge from "../../../components/VerifiedBadge";
import RequestWork from "../../../components/RequestWork";
import Stars from "../../../components/Stars";
import FollowAnnounce from "../../../components/FollowAnnounce";
import MessageBox from "../../../components/MessageBox";
import ProfileHead from "../../../components/ProfileHead";
import Tabs from "../../../components/Tabs";

export default function BusinessPage() {
  const params = useParams() as { slug: string };
  const [b, setB] = useState<any>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [count, setCount] = useState(0);
  useEffect(() => {
    api(`/b/${params.slug}`).then(setB).catch((e) => setError(e.message));
    api(`/b/${params.slug}/listings`).then((r) => setCount(Array.isArray(r) ? r.length : 0)).catch(() => {});
    QRCode.toDataURL(location.href, { width: 240 }).then(setQr);
  }, [params.slug]);
  if (error) return <p>{error}</p>;
  if (!b) return <p>Loading page</p>;

  const place = [b.address, b.city, b.state].filter(Boolean).join(", ");
  const map = b.lat != null
    ? `https://www.google.com/maps?q=${b.lat},${b.lng}`
    : place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : "";
  return (
    <div className="wide">
      <ProfileHead name={b.name} image={b.logo} verified={b.verified} headline={b.category} place={place} rating={b.rating ?? null} ratingCount={b.rating_count}
        extra={b.jobs_done > 0 ? `${b.jobs_done} job${b.jobs_done > 1 ? "s" : ""} done through Officials` : ""}
        phone={b.phone} whatsapp={b.whatsapp} email={b.email} website={b.website} map={map} social={b}
        onMessage={() => document.getElementById("msgbox")?.scrollIntoView({ behavior: "smooth" })} />
      <Tabs start={count || b.items.length ? "listings" : "about"} tabs={[
        { id: "listings", label: `Products and services${count + b.items.length ? ` (${count + b.items.length})` : ""}`, hide: !count && b.items.length === 0, body: (
          <div>
            <SellerListings path={`/b/${params.slug}/listings`} title="" />
            {b.items.length > 0 && <div className="grid" style={{ marginTop: ".8rem" }}>
              {b.items.map((it: any, i: number) => (
                <div className="row" key={i}>
                  {it.photo && <img className="thumb" src={it.photo} alt={it.title} />}
                  <strong>{it.title}</strong> {it.price && <span>| {it.price}</span>}
                  <p style={{ whiteSpace: "pre-wrap" }}>{it.description}</p>
                </div>))}
            </div>}
          </div>) },
        { id: "about", label: "About", body: (
          <div className="card">
            <p style={{ whiteSpace: "pre-wrap" }}>{b.description || "No description yet."}</p>
            {place && <p className="muted">{place}</p>}
            <FollowAnnounce slug={params.slug} />
          </div>) },
        { id: "reviews", label: `Reviews${b.rating_count ? ` (${b.rating_count})` : ""}`, body: <Reviews slug={params.slug} onChange={() => api(`/b/${params.slug}`).then(setB).catch(() => undefined)} /> },
        { id: "share", label: "QR code", body: <div className="card">{qr && <img className="qr" src={qr} alt="QR code for this page" />}<p className="muted">Scan to open this page.</p></div> },
      ]} />
      <div id="msgbox" style={{ marginTop: ".8rem" }}>
        <RequestWork slug={params.slug} name={b.name} />
        <MessageBox path={`/b/${params.slug}/message`} label="Message this business" />
      </div>
      <ReportButton kind="b" id={params.slug} />
    </div>
  );
}
