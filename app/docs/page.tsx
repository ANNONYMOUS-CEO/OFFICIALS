"use client";
import Icon from "../../components/Icon";

// Documentation is for typing and arranging. Designs (letterhead, logo, signature, stamp, certificates) live in Studio and are brought in from here.
const ITEMS: { icon: string; title: string; sub: string; href: string }[] = [
  { icon: "pen", title: "Type a document", sub: "Letters, reports and any writing, with fonts, justify and lists. Speak it or type it", href: "/docs/write" },
  { icon: "doc", title: "Scan and pack", sub: "Snap or pick papers, clean them, name the sections, one numbered PDF", href: "/docs/pack" },
  { icon: "camera", title: "Scan and clean my things", sub: "Signature, logo, stamp, passport photo or your own letterhead, with the background removed", href: "/studio/scan" },
  { icon: "doc", title: "Table maker", sub: "Invoices, price lists and tabulations where the totals add up", href: "/docs/table" },
  { icon: "doc", title: "Project documentation", sub: "Facts, scope and photos before, during and after, with sign-off", href: "/docs/project" },
  { icon: "building", title: "Company or tender pack", sub: "CAC, tax and other papers arranged under a cover and contents", href: "/docs/pack?kit=company" },
  { icon: "user", title: "CV", sub: "Your CV as a picture and PDF for the feed and for employers", href: "/cvcard" },
];

export default function DocsHub() {
  return (
    <main className="wrap" style={{ maxWidth: 560 }}>
      <div className="sheet-in" style={{ position: "static", boxShadow: "none", maxWidth: "none", padding: 0 }}>
        <h1 style={{ margin: 0 }}>Documentation</h1>
        <p className="muted" style={{ margin: ".3rem 0 .6rem" }}>What do you want to do? Pick one. You can use your own details or type new ones, so it works for other people too.</p>
        <div className="qs-bar">
          <a href="/"><Icon name="feed" />Feed</a>
          <a href="/studio"><Icon name="palette" />Studio</a>
        </div>
        <div style={{ display: "grid", gap: ".5rem" }}>
          {ITEMS.map((it) => (
            <a key={it.title} className="qs-item" href={it.href}>
              <span className="ico"><Icon name={it.icon} /></span>
              <span style={{ flex: 1 }}><b>{it.title}</b><br /><span>{it.sub}</span></span>
              <Icon name="arrow" />
            </a>
          ))}
        </div>
        <p className="muted" style={{ marginTop: ".9rem" }}>Need a design first, like a letterhead, logo, signature, stamp or certificate? Make it in <a href="/studio">Studio</a>, then bring it into your document from here.</p>
      </div>
    </main>
  );
}
