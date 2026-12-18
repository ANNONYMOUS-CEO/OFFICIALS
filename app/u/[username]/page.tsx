"use client";
import { useParams } from "next/navigation";
import ReportButton from "../../../components/ReportButton";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "../../../lib/api";
import MessageBox from "../../../components/MessageBox";
import PortfolioGrid from "../../../components/PortfolioGrid";
import SellerListings from "../../../components/SellerListings";
import VerifiedBadge from "../../../components/VerifiedBadge";

export default function PublicPage() {
  const params = useParams() as { username: string };
  const [p, setP] = useState<any>(null);
  const [photo, setPhoto] = useState("");
  const [verified, setVerified] = useState(false);
  const [qr, setQr] = useState("");
  const [works, setWorks] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api(`/u/${params.username}`).then((d) => { setP(d.profile); setPhoto(d.photo || ""); setVerified(!!d.verified); }).catch((e) => setError(e.message));
    api(`/u/${params.username}/portfolio`).then((r) => setWorks(Array.isArray(r) ? r : [])).catch(() => setWorks([]));
    QRCode.toDataURL(location.href, { width: 240 }).then(setQr);
  }, [params.username]);
  if (error) return <p>{error}</p>;
  if (!p) return <p>Loading page</p>;
  return (
    <div className="card">
      {photo && <img src={photo} alt={`${p.full_name || params.username}`} width={120} height={120} style={{ borderRadius: "50%", objectFit: "cover" }} />}
      <h1>{p.full_name || params.username}<VerifiedBadge on={verified} /></h1>
      <p><strong>{p.headline}</strong></p>
      <p>{p.bio}</p>
      {p.skills && <p>Skills: {p.skills}</p>}
      {p.location && <p>Location: {p.location}</p>}
      {p.phone && <p><a href={`tel:${p.phone}`}>{p.phone}</a></p>}
      {p.website && <p><a href={p.website} rel="noopener noreferrer">{p.website}</a></p>}
      <p><a className="bt sm" href={`/cv/${params.username}`}>View CV</a></p>
      <SellerListings path={`/u/${params.username}/listings`} title="Products and services" />
      <PortfolioGrid items={works} />
      <MessageBox path="/conversations" extra={{ username: params.username }} label="Send a message" />
      <ReportButton kind="u" id={params.username} label="Report this person" />
      {qr && <img className="qr" src={qr} alt="QR code for this page" />}
    </div>
  );
}
