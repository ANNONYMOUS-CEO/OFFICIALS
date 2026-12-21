"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function Messages() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => { api("/conversations" + (q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "")).then(setRows).catch(() => (location.href = "/")); }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);
  if (!rows) return <p>Loading messages</p>;
  return (
    <>
      <h1>Messages</h1>
      <nav><a href="/find">Find services</a><a href="/jobs">Jobs</a></nav>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search messages and names" aria-label="Search messages" />
      <p><a href="/enquiries">Enquiries from visitors</a></p>
      {rows.length === 0 && q && <p>No messages match "{q}".</p>}
      {rows.length === 0 && !q && <p>You have no messages yet. Open a business or a person's page and tap Message to start a chat.</p>}
      {rows.map((c) => (
        <a key={c.id} href={`/messages/${c.id}`} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row">
            <strong>{c.title}</strong> {c.unread > 0 && <span className="badge">{c.unread} new</span>}<br />
            <span className="muted">{c.last_message}</span>
          </div>
        </a>
      ))}
    </>
  );
}
