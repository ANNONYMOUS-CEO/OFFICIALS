"use client";
import Icon from "./Icon";

// The five places people start from. Works for visitors too: nobody needs an account to look around.
const ITEMS = [
  { icon: "doc", title: "Documentation", sub: "Letters, invoices, certificates and ID cards. Free to try", href: "/studio/designs", next: "/studio/designs" },
  { icon: "palette", title: "Studio", sub: "Logos, flyers, cards and your brand kit", href: "/studio", next: "/studio" },
  { icon: "store", title: "Business or professional", sub: "A public page with your work, products and services", href: "/business", next: "/business" },
  { icon: "building", title: "Company or organisation", sub: "Team, letters for approval, jobs and hiring", href: "/company/new", next: "/company/new" },
  { icon: "user", title: "Individual or job seeker", sub: "Your profile and CV, find work and be found", href: "/account", next: "/cvcard" },
] as const;

export default function QuickStart({ signedIn, onClose }: { signedIn: boolean; onClose: () => void }) {
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Quick start" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet-in">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Quick start</h2>
          <button type="button" className="ib" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p className="muted" style={{ margin: ".3rem 0 .8rem" }}>What do you want to do? Pick one. {signedIn ? "" : "You can look around without an account."}</p>
        <div style={{ display: "grid", gap: ".5rem" }}>
          {ITEMS.map((it) => (
            <a key={it.title} className="qs-item" href={signedIn || it.title === "Studio" || it.title === "Documentation" ? it.href : `/register?next=${encodeURIComponent(it.next)}`} onClick={onClose}>
              <span className="ico"><Icon name={it.icon} /></span>
              <span style={{ flex: 1 }}><b>{it.title}</b><br /><span>{it.sub}</span></span>
              <Icon name="arrow" />
            </a>
          ))}
        </div>
        <p className="safety" role="note"><b>Stay careful.</b> Never pay before you have seen the work or met the person, never share your password or codes, and report anyone who asks for that.</p>
      </div>
    </div>
  );
}
