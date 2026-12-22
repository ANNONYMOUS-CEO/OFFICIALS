"use client";
import VoiceBar from "./VoiceBar";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

/** The owner posts news; everyone who follows the page is notified. */
export default function AnnounceComposer({ slug }: { slug: string }) {
  const [text, setText] = useState(""); const [list, setList] = useState<any[]>([]); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const load = () => api(`/b/${slug}/announcements`).then((r) => setList(Array.isArray(r) ? r : [])).catch(() => setList([]));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug]);
  async function post() {
    setErr(""); setMsg("");
    try { const r = await api(`/businesses/${slug}/announcements`, "POST", { text }); setText(""); setMsg(`Posted. ${r?.told ?? 0} follower${r?.told === 1 ? "" : "s"} told.`); load(); } catch (e) { setErr((e as Error).message); }
  }
  async function del(id: string) { try { await api(`/businesses/${slug}/announcements/${id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  return (
    <section className="card" style={{ marginTop: "1rem" }} aria-label="Announcements">
      <h2 style={{ marginTop: 0 }}>News for your followers</h2>
      <label>Post an announcement<textarea rows={3} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder="An offer, new opening hours, a new item" /><VoiceBar value={text} onChange={(v) => { setText(v); }} showResult={false} /></label>
      {err && <p className="err" role="alert">{err}</p>}{msg && <p className="badge" role="status">{msg}</p>}
      <button type="button" className="bt" style={{ marginTop: ".6rem" }} disabled={text.trim().length < 3} onClick={post}>Post and notify followers</button>
      {list.map((a) => <p key={a.id} style={{ margin: ".6rem 0 0" }}>{a.text} <button type="button" className="link" onClick={() => del(a.id)}>Delete</button></p>)}
    </section>
  );
}
