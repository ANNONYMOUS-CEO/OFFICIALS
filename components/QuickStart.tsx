"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { useSpace } from "./useSpace";
import { homeOf, shownName } from "../lib/spaces";
import { logout } from "../lib/session";

// The five places people start from. Works for visitors too: nobody needs an account to look around.
const ITEMS = [
  { icon: "doc", title: "Documentation", sub: "Letters, invoices, certificates and ID cards. Free to try", href: "/studio/designs", next: "/studio/designs" },
  { icon: "palette", title: "Studio", sub: "Logos, flyers, cards and your brand kit", href: "/studio", next: "/studio" },
  { icon: "store", title: "Business or professional", sub: "A public page with your work, products and services", href: "/business", next: "/business" },
  { icon: "building", title: "Company or organisation", sub: "Team, letters for approval, jobs and hiring", href: "/company/new", next: "/company/new" },
  { icon: "user", title: "Individual or job seeker", sub: "Your profile and CV, find work and be found", href: "/account", next: "/cvcard" },
] as const;

export default function QuickStart({ signedIn, onClose, onSwitch }: { signedIn: boolean; onClose: () => void; onSwitch?: () => void }) {
  const space = useSpace(signedIn);
  const [name, setName] = useState("");
  useEffect(() => { setName(space ? shownName(space) : ""); }, [space]);
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Quick start" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet-in">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Quick start</h2>
          <button type="button" className="ib" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p className="muted" style={{ margin: ".3rem 0 .6rem" }}>What do you want to do? Pick one. {signedIn ? "" : "You can look around without an account."}</p>
        <div className="qs-bar">
          <a href="/" onClick={onClose}><Icon name="feed" />Feed</a>
          <button type="button" onClick={() => { onClose(); window.dispatchEvent(new Event("officials:display")); }}><Icon name="moon" />Screen</button>
          {signedIn ? <>
            <a href={space ? homeOf(space) : "/account"} onClick={onClose}><Icon name="user" />Dashboard</a>
            <button type="button" onClick={() => { onClose(); onSwitch?.(); }}><Icon name="swap" />Switch</button>
          </> : <>
            <a href="/login" onClick={onClose}><Icon name="user" />Sign in</a>
            <a href="/register" onClick={onClose}><Icon name="spark" />Join free</a>
          </>}
        </div>
        {signedIn && name && <p className="muted" style={{ margin: ".1rem 0 .6rem", fontSize: ".85rem" }}>You are in: <b>{name}</b></p>}
        <div style={{ display: "grid", gap: ".5rem" }}>
          {ITEMS.map((it) => (
            <a key={it.title} className="qs-item" href={signedIn || it.title === "Studio" || it.title === "Documentation" ? it.href : `/register?next=${encodeURIComponent(it.next)}`} onClick={onClose}>
              <span className="ico"><Icon name={it.icon} /></span>
              <span style={{ flex: 1 }}><b>{it.title}</b><br /><span>{it.sub}</span></span>
              <Icon name="arrow" />
            </a>
          ))}
        </div>
        {signedIn && <p style={{ margin: ".8rem 0 0" }}><button type="button" className="bt ghost sm" onClick={logout}><Icon name="logout" className="" />Log out</button></p>}
        <p className="safety" role="note"><b>Stay careful.</b> Never pay before you have seen the work or met the person, never share your password or codes, and report anyone who asks for that.</p>
      </div>
    </div>
  );
}
