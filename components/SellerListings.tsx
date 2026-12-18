"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

/** The listings of a business page or a person, as cards that open the listing. */
export default function SellerListings({ path, title = "Listings" }: { path: string; title?: string }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { api(path).then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => setRows([])); }, [path]);
  if (!rows.length) return null;
  return (
    <section style={{ marginTop: "1rem" }} aria-label={title}>
      {title && <h2>{title}</h2>}
      <div className="fgrid">
        {rows.map((m) => (
          <article className="lc" key={m.id}>
            <a href={`/listing/${m.id}`} style={{ color: "inherit", textDecoration: "none" }}>
              {m.photo ? <img className="pic" src={process.env.NEXT_PUBLIC_API_URL + m.photo} alt="" loading="lazy" /> : <span className="pic" aria-hidden="true" />}
              <span className="info"><span className="price">{m.price || (m.type === "service" ? "Ask for a quote" : "")}</span><h3 className="ftitle">{m.title}</h3><span className="muted">{m.likes} likes · {m.comments} comments</span></span>
            </a>
          </article>))}
      </div>
    </section>
  );
}
