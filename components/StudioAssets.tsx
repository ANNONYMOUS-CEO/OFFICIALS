"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { activeSpaceId } from "../lib/spaces";

type A = { sig: string | null; logo: string | null; stamp: string | null; companyId: string | null };
/** The three pictures documents ask for. Set them once here; Documentation brings them in from its Insert menu. */
export default function StudioAssets() {
  const [a, setA] = useState<A | null>(null);
  useEffect(() => {
    (async () => {
      const space = activeSpaceId(); let sig: string | null = null, logo: string | null = null, stamp: string | null = null; const m = /^company:(.+)$/.exec(space);
      try { sig = (await api("/me/signature")).signature || null; } catch { /* none */ }
      try { logo = (await api(`/brand/${encodeURIComponent(space)}`))?.logo || null; } catch { /* none */ }
      if (m) { try { stamp = (await api(`/companies/${m[1]}`)).stamp || null; } catch { /* none */ } }
      setA({ sig, logo, stamp, companyId: m ? m[1] : null });
    })();
  }, []);
  if (!a) return null;
  const tile = (title: string, img: string | null, href: string, make: string, change: string, note: string) => (
    <div className="card" style={{ margin: 0, textAlign: "center" }} data-asset={title}>
      <b>{title}</b>
      <div style={{ height: 64, display: "grid", placeItems: "center", margin: ".4rem 0" }}>{img ? <img src={img} alt={`${title} saved`} style={{ maxWidth: "100%", maxHeight: 64 }} /> : <span className="muted">Not set yet</span>}</div>
      <a className="bt ghost sm" href={href}>{img ? change : make}</a>
      <p className="muted" style={{ fontSize: ".75rem", margin: ".3rem 0 0" }}>{note}</p>
    </div>
  );
  return (
    <section style={{ margin: ".6rem 0" }} aria-label="My signature, logo and stamp">
      <h2 style={{ margin: "0 0 .2rem" }}>My signature, logo and stamp</h2>
      <p className="muted" style={{ margin: "0 0 .5rem" }}>Make them here once. In Documentation, tap Insert and bring them into any letter or report.</p>
      <div style={{ display: "grid", gap: ".5rem", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
        {tile("Signature", a.sig, "/signature", "Draw or snap it", "Change it", "Draw with your finger or photograph it")}
        {tile("Logo", a.logo, "/studio/designs", "Add it in brand kit", "Change it", "Part of your brand kit")}
        {a.companyId ? tile("Company stamp", a.stamp, `/company/${a.companyId}`, "Make it", "See it", "Made from your company name") : null}
      </div>
    </section>
  );
}
