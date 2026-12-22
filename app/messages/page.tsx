"use client";
import { useEffect, useState } from "react";
import VoiceBar from "../../components/VoiceBar";
import { utc } from "../../lib/time";
import { api } from "../../lib/api";

export default function Messages() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    const t = setTimeout(() => { api("/conversations" + (q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "")).then(setRows).catch(() => (location.href = "/")); }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const w = q.trim();
    if (w.length < 2) { setPeople(null); return; }
    const t = setTimeout(() => { api(`/people/search?q=${encodeURIComponent(w)}`).then(setPeople).catch(() => setPeople([])); }, 300);
    return () => clearTimeout(t);
  }, [q]);
  async function openChat(username: string) {
    setErr(""); setBusy(username);
    try { const r = await api("/conversations/open", "POST", { username }); location.href = `/messages/${r.id}`; }
    catch (e) { setErr((e as Error).message); setBusy(""); }
  }
  if (!rows) return <p>Loading messages</p>;
  return (
    <>
      <h1>Messages</h1>
      <nav><a href="/find">Find services</a><a href="/jobs">Jobs</a></nav>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name, username, business or company" aria-label="Search messages and people" />
      <VoiceBar value={q} onChange={setQ} showResult={false} />
      <p className="muted">Type anyone's name to find them on Officials, then tap Message to chat straight away. Your old chats are listed below.</p>
      {err && <p role="alert" style={{ color: "#b00020" }}>{err}</p>}
      {people && (
        <section aria-label="People on Officials">
          <h2>People on Officials</h2>
          {people.length === 0 && <p>Nobody on Officials matches "{q}". Check the spelling or try their username.</p>}
          {people.map((u) => (
            <div key={u.username} className="row" style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{u.name}</strong> {u.verified && <span className="badge">Verified</span>}<br />
                <span className="muted">@{u.username} · {u.kind === "company" ? "Company" : u.kind === "business" ? "Business" : "Person"}{u.about?.length ? " · " + u.about.join(" · ") : ""}</span>
              </div>
              <button type="button" disabled={busy === u.username} onClick={() => openChat(u.username)} aria-label={`Message ${u.name}`}>{busy === u.username ? "Opening…" : "Message"}</button>
            </div>
          ))}
        </section>
      )}
      {rows.length > 0 && <h2>My chats</h2>}
      <p><a href="/enquiries">Enquiries from visitors</a></p>
      {rows.length === 0 && q && <p>No messages match "{q}".</p>}
      {rows.length === 0 && !q && <p>You have no messages yet. Open a business or a person's page and tap Message to start a chat.</p>}
      {rows.map((c) => (
        <a key={c.id} href={`/messages/${c.id}`} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row">
            <strong>{c.title}</strong> <span className="muted" style={{ float: "right", fontSize: ".8rem" }}>{(() => { const d = utc(c.last_at); const t = new Date(); return d.toDateString() === t.toDateString() ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" }); })()}</span> {c.unread > 0 && <span className="badge">{c.unread} new</span>}<br />
            <span className="muted">{c.last_message}</span>
          </div>
        </a>
      ))}
    </>
  );
}
