"use client";
import { useState } from "react";
import DesignWizard from "../../components/DesignWizard";
import StudioAssets from "../../components/StudioAssets";
import { KINDS, KIND_GROUPS, type DKind } from "../../lib/studiokinds";

type Link = { ico: string; title: string; sub: string; href: string };
const MARKS: Link[] = [
  { ico: "✍️", title: "Signature", sub: "Draw it or photograph it once, use it everywhere", href: "/signature" },
  { ico: "🔰", title: "Logo", sub: "Make a simple logo from your name", href: "/studio/quick" },
  { ico: "🔖", title: "Stamp", sub: "Your company stamp is made from your company page", href: "/company" },
];
const MORE: Link[] = [
  { ico: "📷", title: "Scan", sub: "Documents into one PDF, or a signature, logo, stamp, letterhead or passport photo with the background removed", href: "/studio/scan" },
  { ico: "📣", title: "Flyer", sub: "A flyer with your details and a headline", href: "/studio/quick" },
  { ico: "📜", title: "Certificate, memo, cover page, minutes", sub: "Templates you can change on the page", href: "/studio/designs" },
  { ico: "🎨", title: "Template design", sub: "Start from a blank page and design anything", href: "/studio/editor?tpl=blank" },
  { ico: "🖼️", title: "Photo tools", sub: "Crop, draw, fill and clone", href: "/studio/photo" },
  { ico: "🗂️", title: "My saved designs and brand kit", sub: "Everything you saved", href: "/studio/designs" },
];
const Row = ({ ico, title, sub, onClick, href }: { ico: string; title: string; sub: string; onClick?: () => void; href?: string }) => {
  const inner = <><span className="ico">{ico}</span><span style={{ flex: 1 }}><b>{title}</b><br /><span>{sub}</span></span></>;
  return href ? <a className="qs-item" href={href} style={{ textAlign: "left" }}>{inner}</a> : <button type="button" className="qs-item" onClick={onClick} style={{ textAlign: "left" }}>{inner}</button>;
};

export default function Studio() {
  const [kind, setKind] = useState<DKind | null>(null);
  return (
    <main className="wrap">
      <h1>Studio</h1>
      <p className="muted">What do you want to design? Pick one and I will ask you for the details, one at a time. Then you choose a style, download it or save it.</p>
      {KIND_GROUPS.map((g) => <section key={g}><h2 className="sh-g">{g}</h2><div className="sh-list">{KINDS.filter((k) => k.group === g).map((k) => <Row key={k.id} ico={k.ico} title={k.label} sub={k.about} onClick={() => setKind(k)} />)}</div></section>)}
      <h2 className="sh-g">Signature, logo and stamp</h2><div className="sh-list">{MARKS.map((l) => <Row key={l.title} {...l} />)}</div>
      <h2 className="sh-g">More</h2><div className="sh-list">{MORE.map((l) => <Row key={l.title} {...l} />)}</div>
      <StudioAssets />
      {kind && <DesignWizard kind={kind} onClose={() => setKind(null)} />}
    </main>
  );
}
