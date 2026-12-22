"use client";
import BackLink from "../../components/BackLink";
import { utc } from "../../lib/time";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import VerifiedBadge from "../../components/VerifiedBadge";

export default function CvViews() {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState("");
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace("/login?next=/cvviews"); return; } } catch { /* blocked */ } api("/me/cv-activity").then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); }); }, []);
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><BackLink href="/cvcard">← My CV on the feed</BackLink></p>
      <h1>Who looked at my CV</h1>
      <p className="muted">Every time someone opens or downloads your CV, it is recorded here with their profile, the time and the area they shared. Locations are rounded to about 1 km.</p>
      {err && <p className="err" role="alert">{err}</p>}
      {!rows.length && <p className="muted">No one has looked yet. Make sure your CV is switched on.</p>}
      {rows.map((r) => (
        <div className="card" key={r.id} style={{ marginTop: ".7rem" }}>
          <p style={{ margin: 0 }}><b>{r.viewer.username ? <a href={`/u/${r.viewer.username}`}>{r.viewer.name}</a> : r.viewer.name}</b><VerifiedBadge on={r.viewer.verified} /> <span className="badge">{r.kind === "download" ? "Downloaded" : r.kind === "call" ? "Tapped Call" : "Viewed"}</span></p>
          {r.viewer.headline && <p className="muted" style={{ margin: ".2rem 0" }}>{r.viewer.headline}{r.viewer.account_type === "company" ? " · Company" : r.viewer.account_type === "business" ? " · Business" : ""}</p>}
          <p style={{ margin: ".2rem 0" }}>{utc(r.at).toLocaleString()} · {r.place ? `From ${r.place}` : "Location not shared"}</p>
          {r.viewer.username && <a className="bt sm ghost" href={`/messages`} onClick={async (e) => { e.preventDefault(); try { const c = await api("/conversations", "POST", { username: r.viewer.username, text: "Hello, I saw you looked at my CV." }); location.href = `/messages/${c.id}`; } catch (x) { setErr((x as Error).message); } }}>Say hello</a>}
        </div>))}
    </div>
  );
}
