"use client";
import { utc } from "../../lib/time";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function Alerts() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    api("/notifications").then((r) => { setRows(r); if (r.some((n: any) => !n.read)) api("/notifications/read-all", "POST").catch(() => {}); }).catch(() => (location.href = "/"));
  }, []);
  if (!rows) return <p>Loading alerts</p>;
  return (
    <>
      <h1>Alerts</h1>
      {rows.length === 0 && <p>You have no alerts yet. Letters, applications, invitations and hires will show up here.</p>}
      {rows.map((n) => (
        <a key={n.id} href={n.link} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row" style={n.read ? undefined : { borderColor: "var(--seal)", borderWidth: 2 }}>
            {!n.read && <span className="badge">New</span>} {n.text}<br />
            <span className="muted">{utc(n.created).toLocaleString()}</span>
          </div>
        </a>
      ))}
    </>
  );
}
