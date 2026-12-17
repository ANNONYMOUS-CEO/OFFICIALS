"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

/** Follow button, follower count and the latest announcements on a public business page. */
export default function FollowAnnounce({ slug }: { slug: string }) {
  const [st, setSt] = useState<{ following: boolean; count: number } | null>(null); const [ann, setAnn] = useState<any[]>([]); const [err, setErr] = useState("");
  useEffect(() => {
    api(`/b/${slug}/follow`).then((r) => setSt({ following: !!r?.following, count: Number(r?.count) || 0 })).catch(() => setSt(null));
    api(`/b/${slug}/announcements`).then((r) => setAnn(Array.isArray(r) ? r : [])).catch(() => setAnn([]));
  }, [slug]);
  async function toggle() {
    if (!st) return; setErr("");
    try {
      if (!localStorage.getItem("token")) { location.href = `/login?next=/b/${slug}`; return; }
      await api(`/b/${slug}/follow`, st.following ? "DELETE" : "POST");
      setSt({ following: !st.following, count: st.count + (st.following ? -1 : 1) });
    } catch (e) { const m = (e as Error).message; if (/log in/i.test(m)) location.href = `/login?next=/b/${slug}`; else setErr(m); }
  }
  return (
    <div style={{ margin: ".6rem 0" }}>
      {st && <p style={{ margin: 0, display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className={st.following ? "bt ghost sm" : "bt sm"} style={{ margin: 0 }} onClick={toggle}>{st.following ? "Following" : "Follow"}</button>
        <span className="muted">{st.count} follower{st.count === 1 ? "" : "s"}</span></p>}
      {err && <p className="err" role="alert">{err}</p>}
      {ann.length > 0 && <section className="card" style={{ marginTop: ".6rem" }}><h2 style={{ marginTop: 0 }}>News</h2>
        {ann.map((a) => <p key={a.id} style={{ margin: ".4rem 0", whiteSpace: "pre-wrap" }}>{a.text}<br /><span className="muted">{new Date(a.at).toLocaleDateString()}</span></p>)}</section>}
    </div>
  );
}
