"use client";
import Icon from "../../components/Icon";

// Every kind of document starts here. Each card says what you get and how long it takes.
const KINDS: { icon: string; title: string; text: string; href: string; time: string }[] = [
  { icon: "doc", title: "Scan and pack", text: "Snap or pick papers, clean them, name the sections, get one numbered PDF with a cover and contents.", href: "/docs/pack", time: "2 minutes" },
  { icon: "doc", title: "Company profile", text: "Fill your company page once. Download one branded PDF with cover, contents and a QR code to your live page.", href: "/account", time: "Uses your company page" },
  { icon: "doc", title: "Letter with letterhead", text: "Your logo and address on top, signature and stamp at the bottom. Speak or type the words.", href: "/studio/editor?space=personal&tpl=letterhead", time: "3 minutes" },
  { icon: "doc", title: "Table maker", text: "Choose your columns, fill the rows, totals add up by themselves. Invoices, price lists, tabulations. PDF or Excel.", href: "/docs/table", time: "2 minutes" },
  { icon: "doc", title: "Invoice with your letterhead", text: "A designed invoice page with your logo and brand, edited like a letter.", href: "/studio/editor?space=personal&tpl=invoice", time: "3 minutes" },
  { icon: "doc", title: "Certificate", text: "Awards, training and appreciation on a framed landscape page.", href: "/studio/editor?space=personal&tpl=certificate", time: "2 minutes" },
  { icon: "doc", title: "Project documentation", text: "Facts, scope and photos before, during and after, with captions and a sign-off page. For tenders and clients.", href: "/docs/project", time: "10 minutes" },
  { icon: "doc", title: "Cover page and report", text: "A front page for a project report or tender. Add the pages behind it with Scan and pack.", href: "/studio/editor?space=personal&tpl=cover", time: "2 minutes" },
  { icon: "doc", title: "CV", text: "Your CV as a picture and PDF you can show on the feed and send to employers.", href: "/cvcard", time: "5 minutes" },
  { icon: "doc", title: "Blank page", text: "Start from nothing: type, speak, add pictures, boxes and a QR code and move everything.", href: "/studio/editor?space=personal&tpl=blank", time: "Your pace" },
];

export default function DocsHub() {
  return (
    <main className="wrap" style={{ maxWidth: 880 }}>
      <h1>Documentation</h1>
      <p className="muted">Pick what you want to make. Everything here is free and works on your phone. You can try it without an account.</p>
      <div style={{ display: "grid", gap: ".6rem", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
        {KINDS.map((k) => (
          <a key={k.title} className="tl" href={k.href} style={{ display: "block" }}>
            <b><Icon name={k.icon} className="" /> {k.title}</b>
            <span style={{ display: "block", margin: ".25rem 0" }}>{k.text}</span>
            <span className="muted" style={{ fontSize: ".8rem" }}>{k.time}</span>
          </a>
        ))}
      </div>
      <p className="muted" style={{ marginTop: "1rem" }}>Want ready-made designs with your brand colours? <a href="/studio/designs">See all templates</a>.</p>
    </main>
  );
}
