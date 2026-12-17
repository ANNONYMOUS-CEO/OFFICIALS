"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import VerifiedBadge from "../../components/VerifiedBadge";

export default function Companies() {
  const [q, setQ] = useState(""); const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { const t = setTimeout(() => api(`/c?q=${encodeURIComponent(q)}`).then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => setRows([])), 250); return () => clearTimeout(t); }, [q]);
  return (
    <div className="wide">
      <h1>Companies</h1>
      <input aria-label="Search companies" placeholder="Search by name or industry" value={q} onChange={(e) => setQ(e.target.value)} />
      {rows && !rows.length && <p className="muted">No companies found.</p>}
      {(rows || []).map((c) => (
        <a key={c.slug} className="tl" href={`/c/${c.slug}`} style={{ display: "flex", gap: ".7rem", alignItems: "center", marginTop: ".6rem" }}>
          {c.logo && <img src={c.logo} alt="" width={40} height={40} style={{ objectFit: "contain" }} />}
          <span><b>{c.name}</b><VerifiedBadge on={c.verified} /><br /><span className="muted">{[c.industry, c.city].filter(Boolean).join(" · ") || c.tagline}</span></span>
        </a>))}
    </div>
  );
}
