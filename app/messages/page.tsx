"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function Messages() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { api("/conversations").then(setRows).catch(() => (location.href = "/")); }, []);
  if (!rows) return <p>Loading messages</p>;
  return (
    <>
      <h1>Messages</h1>
      <nav><a href="/find">Find services</a><a href="/jobs">Jobs</a></nav>
      {rows.length === 0 && <p>You have no messages yet. Open a business or a person's page and tap Message to start a chat.</p>}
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
