"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import Icon from "../../components/Icon";
import { logout } from "../../lib/session";
import VerifyBanner from "../../components/VerifyBanner";

type Type = "individual" | "business" | "company";
const LABEL: Record<Type, string> = { individual: "Individual", business: "Business or professional", company: "Company" };

const TOOLS: { href: string; icon: string; title: string; desc: string; first: Type[] }[] = [
  { href: "/profile", icon: "user", title: "My profile", desc: "Photo, headline, contact and feed listing", first: ["individual"] },
  { href: "/cv", icon: "doc", title: "My CV", desc: "Build it once, print or send it", first: ["individual"] },
  { href: "/cvcard", icon: "eye", title: "My CV on the feed", desc: "Switch it on or off, see who looked", first: ["individual"] },
  { href: "/business", icon: "store", title: "Business pages", desc: "Your public page, items and QR code", first: ["business"] },
  { href: "/portfolio", icon: "palette", title: "My portfolio", desc: "Show your best work on your public page", first: ["individual"] },
  { href: "/vault", icon: "doc", title: "My vault", desc: "Certificates and papers, private to you", first: ["individual"] },
  { href: "/letters", icon: "mail", title: "Letters", desc: "Application, resignation and more", first: ["individual"] },
  { href: "/listings", icon: "store", title: "My listings", desc: "Things you sell and services you offer", first: ["business", "individual"] },
  { href: "/studio", icon: "palette", title: "Studio", desc: "Letters, invoices, ID cards, cards, flyers and logos", first: ["business", "company"] },
  { href: "/company", icon: "building", title: "Company", desc: "Team, letters for approval, jobs", first: ["company"] },
  { href: "/signature", icon: "pen", title: "Signature", desc: "Scan or draw once, sign anywhere", first: ["company"] },
  { href: "/photo", icon: "camera", title: "Photo studio", desc: "Passport and profile photos", first: ["individual"] },
  { href: "/jobs", icon: "briefcase", title: "Find jobs", desc: "Search and apply with your profile", first: ["individual"] },
  { href: "/applications", icon: "check", title: "My applications", desc: "Track jobs you applied for", first: ["individual"] },
  { href: "/links", icon: "check", title: "Invitations", desc: "Memberships and partnerships with companies", first: [] },
  { href: "/requests", icon: "check", title: "My requests", desc: "Work you asked businesses to do", first: [] },
  { href: "/saved", icon: "bookmark", title: "Saved", desc: "Businesses, people and jobs you bookmarked", first: [] },
  { href: "/find", icon: "search", title: "Find services", desc: "Plumbers, cleaners, dealers near you", first: [] },
  { href: "/messages", icon: "chat", title: "Messages", desc: "Chats with customers and teams", first: ["business"] },
  { href: "/notifications", icon: "bell", title: "Alerts", desc: "Approvals, invites and applicants", first: ["company"] },
];

const NEXT: Record<Type, { title: string; text: string; href: string; cta: string }> = {
  individual: { title: "Complete your profile", text: "Add a photo and headline, then tick “Show me in the feed” so people can find you.", href: "/profile", cta: "Open profile" },
  business: { title: "Set up your business page", text: "Add your services and contacts. You get a public page and a QR code for your cards.", href: "/business", cta: "Create page" },
  company: { title: "Set up your company", text: "Add your team, your stamp and signature, then send letters for approval and post jobs.", href: "/company", cta: "Open company" },
};

export default function Account() {
  const [me, setMe] = useState<{ username: string; photo: string | null; account_type: Type; email_verified?: boolean; verification_required?: boolean; is_admin?: boolean; profile: { full_name?: string } } | null>(null);
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/account"); return; } } catch { /* storage blocked */ }
    api("/me").then(setMe).catch(() => location.replace("/login?next=/account"));
  }, []);
  if (!me) return <div className="wide"><div className="skel" style={{ height: 140 }} /></div>;

  const type: Type = me.account_type || "individual";
  const name = me.profile.full_name || me.username;
  const mine = TOOLS.filter((t) => t.first.includes(type));
  const rest = TOOLS.filter((t) => !t.first.includes(type));
  const n = NEXT[type];
  const Tile = (t: (typeof TOOLS)[number]) => (
    <a className="tl" href={t.href} key={t.href}><span className="ico"><Icon name={t.icon} /></span><b>{t.title}</b><span>{t.desc}</span></a>
  );
  return (
    <div className="wide">
      <div className="card me">
        {me.photo ? <img className="big" src={me.photo} alt="" /> : <span className="big" aria-hidden="true">{name[0]?.toUpperCase()}</span>}
        <div style={{ flex: 1, minWidth: "12rem" }}>
          <h1>{name}</h1>
          <span className="badge">{LABEL[type]}</span> <span className="muted">@{me.username}</span>
        </div>
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
          <a className="bt ghost sm" href="/spaces"><Icon name="building" className="" />My accounts</a>
          <a className="bt ghost sm" href={`/u/${me.username}`}><Icon name="eye" className="" />My public page</a>
          <button type="button" className="bt ghost sm" onClick={logout}><Icon name="logout" className="" />Log out</button>
        </div>
      </div>
      <VerifyBanner me={me} />
      <div className="next">
        <div><b>{n.title}</b><p className="muted" style={{ margin: ".2rem 0 0" }}>{n.text}</p></div>
        <a className="bt gold" href={n.href}>{n.cta} <Icon name="arrow" className="" /></a>
      </div>
      <h2>Your tools</h2>
      <div className="tiles">{mine.map(Tile)}</div>
      <h2>More</h2>
      <div className="tiles">{rest.map(Tile)}</div>
      {me.is_admin && <p><a className="bt ghost sm" href="/admin">Review reports (admin)</a></p>}
    </div>
  );
}
