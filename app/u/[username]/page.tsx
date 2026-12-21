"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "../../../lib/api";
import ReportButton from "../../../components/ReportButton";
import MessageBox from "../../../components/MessageBox";
import PortfolioGrid from "../../../components/PortfolioGrid";
import SellerListings from "../../../components/SellerListings";
import ProfileHead from "../../../components/ProfileHead";
import Tabs from "../../../components/Tabs";
import DocStrip from "../../../components/DocStrip";

export default function PublicPage() {
  const params = useParams() as { username: string };
  const [d, setD] = useState<any>(null);
  const [works, setWorks] = useState<any[]>([]);
  const [count, setCount] = useState(0);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api(`/u/${params.username}`).then(setD).catch((e) => setError(e.message));
    api(`/u/${params.username}/portfolio`).then((r) => setWorks(Array.isArray(r) ? r : [])).catch(() => setWorks([]));
    api(`/u/${params.username}/listings`).then((r) => setCount(Array.isArray(r) ? r.length : 0)).catch(() => {});
    QRCode.toDataURL(location.href, { width: 240 }).then(setQr);
  }, [params.username]);
  if (error) return <div className="wide"><p>{error}</p></div>;
  if (!d) return <div className="wide"><div className="skel" style={{ height: 160 }} /></div>;
  const p = d.profile || {};
  const name = p.full_name || params.username;
  const skills = String(p.skills || "").split(",").map((s: string) => s.trim()).filter(Boolean);
  return (
    <div className="wide">
      <ProfileHead name={name} image={d.photo} round verified={d.verified} headline={p.headline} place={p.location || d.base_city} phone={p.phone} whatsapp={p.whatsapp}
        website={p.website} social={p} onMessage={() => document.getElementById("msgbox")?.scrollIntoView({ behavior: "smooth" })} />
      <DocStrip username={params.username} />
      {d.cv_on && <p><a className="bt gold sm" href={`/cv/${params.username}`}>View full CV</a></p>}
      <Tabs start={count ? "listings" : "about"} tabs={[
        { id: "listings", label: `Products and services${count ? ` (${count})` : ""}`, hide: !count, body: <SellerListings path={`/u/${params.username}/listings`} title="" /> },
        { id: "about", label: "About", body: (
          <div className="card">
            {p.bio ? <p style={{ whiteSpace: "pre-wrap" }}>{p.bio}</p> : <p className="muted">No description yet.</p>}
            {skills.length > 0 && <div className="tags">{skills.map((s: string) => <span className="tag" key={s}>{s}</span>)}</div>}
          </div>) },
        { id: "work", label: `Portfolio${works.length ? ` (${works.length})` : ""}`, hide: works.length === 0, body: <PortfolioGrid items={works} /> },
        { id: "share", label: "QR code", body: <div className="card">{qr && <img className="qr" src={qr} alt="QR code for this page" />}<p className="muted">Scan to open this page.</p></div> },
      ]} />
      <div id="msgbox" style={{ marginTop: ".8rem" }}><MessageBox path="/conversations" extra={{ username: params.username }} label="Send a message" /></div>
      <ReportButton kind="u" id={params.username} label="Report this person" />
    </div>
  );
}
