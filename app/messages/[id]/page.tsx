"use client";
import { utc } from "../../../lib/time";
import VoiceBar from "../../../components/VoiceBar";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../lib/api";

export default function Chat() {
  const params = useParams() as { id: string };
  const [title, setTitle] = useState("");
  const [msgs, setMsgs] = useState<any[]>([]);
  const [blocked, setBlocked] = useState({ blocked: false, i_blocked: false });
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const last = useRef("");
  const end = useRef<HTMLDivElement>(null);

  async function load(first = false) {
    try {
      const d = await api(`/conversations/${params.id}${!first && last.current ? `?after=${last.current}` : ""}`);
      setTitle(d.title); setBlocked({ blocked: d.blocked, i_blocked: d.i_blocked });
      if (d.messages.length) { last.current = d.messages[d.messages.length - 1].id; setMsgs((m) => (first ? d.messages : [...m, ...d.messages])); }
    } catch (e) { if (first) setError((e as Error).message); }
  }
  useEffect(() => {
    load(true);
    const t = setInterval(() => { if (!document.hidden) load(); }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);
  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [msgs.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const body = text.trim(); if (!body) return;
    try { await api(`/conversations/${params.id}/messages`, "POST", { text: body }); setText(""); load(); }
    catch (err) { setError((err as Error).message); }
  }
  async function toggleBlock() {
    if (!blocked.i_blocked && !confirm("Block this person? Neither of you can send messages until you unblock.")) return;
    await api(`/conversations/${params.id}/block`, "POST", { block: !blocked.i_blocked }); load(true);
  }
  if (error && !title) return <p>{error}</p>;
  return (
    <>
      <h1>{title || "Chat"}</h1>
      <nav><a href="/messages">All messages</a>
        {!blocked.blocked && <>
          <button type="button" className="link" onClick={() => window.dispatchEvent(new CustomEvent("officials:call", { detail: { conv: params.id, kind: "audio", who: title } }))}>Voice call</button>
          <button type="button" className="link" onClick={() => window.dispatchEvent(new CustomEvent("officials:call", { detail: { conv: params.id, kind: "video", who: title } }))}>Video call</button></>}
      </nav>
      <div>
        {msgs.map((m) => (
          <div key={m.id} style={{ display: "flex", justifyContent: m.mine ? "flex-end" : "flex-start", margin: "6px 0" }}>
            <div style={{ maxWidth: "80%", padding: "8px 12px", borderRadius: 12, whiteSpace: "pre-wrap", background: m.mine ? "var(--seal)" : "#fff", color: m.mine ? "#fff" : "var(--ink)", border: m.mine ? "none" : "1px solid #b8c8c2" }}>
              {m.text}<div style={{ fontSize: 11, opacity: 0.7 }}>{utc(m.created).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {blocked.blocked ? <p>{blocked.i_blocked ? "You blocked this person." : "You cannot send messages in this chat."}</p> : (
        <form onSubmit={send}>
          <label>Write a message<textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} /><VoiceBar value={text} onChange={(v) => { setText(v); }} showResult={false} /></label>
          <button>Send</button>
        </form>
      )}
      <p role="alert">{error}</p>
      <button className="link" onClick={toggleBlock}>{blocked.i_blocked ? "Unblock this person" : "Block this person"}</button>
    </>
  );
}
