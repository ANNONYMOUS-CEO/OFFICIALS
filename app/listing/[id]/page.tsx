"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "../../../lib/api";
import { timeAgo } from "../../../lib/feed";
import MessageBox from "../../../components/MessageBox";
import ReportButton from "../../../components/ReportButton";
import Stars from "../../../components/Stars";
import VerifiedBadge from "../../../components/VerifiedBadge";
import Icon from "../../../components/Icon";

const HOW: Record<string, string> = { walk_in: "You walk in", comes_to_you: "They come to you", online: "Online" };
const src = (s: string) => (s.startsWith("http") ? s : process.env.NEXT_PUBLIC_API_URL + s);
const social = (s: any) => [["Instagram", s.instagram && `https://instagram.com/${s.instagram}`], ["Facebook", s.facebook && `https://facebook.com/${s.facebook}`], ["TikTok", s.tiktok && `https://tiktok.com/@${s.tiktok}`], ["X", s.x && `https://x.com/${s.x}`], ["Website", s.website]].filter((x) => x[1]) as [string, string][];

export default function Listing() {
  const { id } = useParams() as { id: string };
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(""); const [pic, setPic] = useState(0);
  const [cm, setCm] = useState<any[]>([]); const [text, setText] = useState(""); const [more, setMore] = useState<any[]>([]); const [note, setNote] = useState(""); const [signedIn, setSignedIn] = useState(false);
  const loadC = () => api(`/listings/${id}/comments`).then((r) => setCm(Array.isArray(r) ? r : [])).catch(() => {});
  useEffect(() => {
    try { setSignedIn(!!localStorage.getItem("token")); } catch { /* blocked */ }
    api(`/listings/${id}`).then((x) => { setD(x); const s = x.seller; api(s.kind === "business" ? `/b/${s.slug}/listings` : `/u/${s.username}/listings`).then((r) => setMore((Array.isArray(r) ? r : []).filter((m: any) => m.id !== id))).catch(() => {}); }).catch((e) => setErr(e.message));
    loadC(); /* eslint-disable-next-line */
  }, [id]);
  async function toggle(path: "/feed/like" | "/saves") {
    if (!signedIn) { location.href = `/login?next=/listing/${id}`; return; }
    try { const r = await api(path, "POST", { kind: "listing", id }); setD((o: any) => (path === "/saves" ? { ...o, saved: r.saved } : { ...o, liked: r.liked, likes: r.likes })); } catch (e) { setNote((e as Error).message); }
  }
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (!signedIn) { location.href = `/login?next=/listing/${id}`; return; }
    try { await api(`/listings/${id}/comments`, "POST", { text }); setText(""); setNote(""); loadC(); setD((o: any) => ({ ...o, comments: o.comments + 1 })); } catch (x) { setNote((x as Error).message); }
  }
  async function del(c: any) { try { await api(`/listings/${id}/comments/${c.id}`, "DELETE"); loadC(); setD((o: any) => ({ ...o, comments: Math.max(0, o.comments - 1) })); } catch (x) { setNote((x as Error).message); } }
  async function share() { const url = location.href; try { if (navigator.share) await navigator.share({ title: d.title, url }); else { await navigator.clipboard.writeText(url); setNote("Link copied"); } } catch { /* cancelled */ } }
  if (err) return <div className="wide"><p className="err" role="alert">{err}</p><a href="/">Back to the feed</a></div>;
  if (!d) return <div className="wide"><div className="skel" style={{ height: 300 }} /></div>;
  const s = d.seller; const wa = s.whatsapp ? `https://wa.me/${s.whatsapp}` : ""; const back = d.type === "service" ? "service" : "business";
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><a href={`/?mode=${back}`}>← Back to {d.type === "service" ? "services" : "shops"}</a></p>
      <div className="gal" style={{ marginTop: ".6rem" }}>
        {d.photos.length > 0 ? <img className="big" src={src(d.photos[pic])} alt={d.title} /> : <div className="big" aria-hidden="true" />}
        {d.photos.length > 1 && <div className="thumbs">{d.photos.map((p: string, i: number) => <img key={p} src={src(p)} alt={`Picture ${i + 1}`} className={i === pic ? "on" : ""} onClick={() => setPic(i)} />)}</div>}
      </div>
      <div className="card" style={{ marginTop: ".8rem" }}>
        <span className="price">{d.price || (d.type === "service" ? "Ask for a quote" : "")}</span>
        <h1 style={{ margin: ".2rem 0" }}>{d.title}</h1>
        <div className="tags"><span className="tag">{d.type === "service" ? "Service" : "Product"}</span>{d.category && <span className="tag">{d.category}</span>}{(d.modes || []).map((m: string) => <span className="tag gold" key={m}>{HOW[m]}</span>)}</div>
        <div className="fmeta" style={{ marginTop: ".6rem" }}>{(d.city || d.state) && <span><Icon name="pin" />{[d.city, d.state].filter(Boolean).join(", ")}</span>}<span>{d.views} views</span><span>Posted {timeAgo(d.posted)}</span></div>
        {d.description && <p style={{ whiteSpace: "pre-wrap", marginTop: ".8rem" }}>{d.description}</p>}
        <div className="links">
          <button type="button" className={`bt ${d.liked ? "" : "ghost"}`} aria-pressed={d.liked} onClick={() => toggle("/feed/like")}><Icon name="heart" />{d.liked ? "Liked" : "Like"} {d.likes > 0 ? `(${d.likes})` : ""}</button>
          <a className="bt ghost" href="#comments"><Icon name="chat" />Comments ({d.comments})</a>
          <button type="button" className={`bt ${d.saved ? "" : "ghost"}`} aria-pressed={d.saved} onClick={() => toggle("/saves")}><Icon name="bookmark" />{d.saved ? "Saved" : "Save"}</button>
          <button type="button" className="bt ghost" onClick={share}><Icon name="share" />Share</button>
        </div>
        {note && <p role="status" className="badge">{note}</p>}
      </div>

      <div className="card" style={{ marginTop: ".8rem" }}>
        <h2 style={{ marginTop: 0 }}>{d.type === "service" ? "Offered by" : "Sold by"}</h2>
        <a className="sellerbox" href={s.page} style={{ textDecoration: "none", color: "inherit" }}>
          {s.photo ? <img src={src(s.photo)} alt="" width={64} height={64} style={{ borderRadius: s.kind === "business" ? 16 : "50%", objectFit: "cover" }} /> : null}
          <div><b style={{ fontSize: "1.1rem" }}>{s.name}</b><VerifiedBadge on={s.verified} />{s.rating != null && <div><Stars value={s.rating} count={s.rating_count} size={14} /></div>}{s.city && <div className="muted">{s.city}{s.state ? `, ${s.state}` : ""}</div>}</div>
        </a>
        <div className="links">
          {s.phone && <a className="bt gold" href={`tel:${s.phone}`}>Call {s.phone}</a>}
          {wa && <a className="bt" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          {social(s).map(([n, u]) => <a key={n} className="bt ghost sm" href={u} target="_blank" rel="noopener noreferrer nofollow">{n}</a>)}
          <a className="bt ghost" href={s.page}>View {s.kind === "business" ? "business page" : "profile"}</a>
        </div>
        {!d.mine && <MessageBox path={s.kind === "business" ? `/b/${s.slug}/message` : "/conversations"} extra={s.kind === "business" ? {} : { username: s.username }} label={d.type === "service" ? "Request this service" : "Message the seller"} />}
        <ReportButton kind={s.kind === "business" ? "b" : "u"} id={s.kind === "business" ? s.slug : s.username} label="Report" />
      </div>

      <div className="card" id="comments" style={{ marginTop: ".8rem" }}>
        <h2 style={{ marginTop: 0 }}>Comments ({d.comments})</h2>
        <form onSubmit={send}><label>Ask a question or leave a comment<textarea rows={2} maxLength={500} required value={text} onChange={(e) => setText(e.target.value)} /></label><button className="bt sm" disabled={!text.trim()}>{signedIn ? "Post comment" : "Sign in to comment"}</button></form>
        {cm.map((c) => <div className="cmt" key={c.id}><b><a href={`/u/${c.username}`}>{c.name}</a></b> <span className="muted">{timeAgo(c.at)}</span><p style={{ margin: ".2rem 0", whiteSpace: "pre-wrap" }}>{c.text}</p>{(c.mine || d.mine) && <button type="button" className="link" onClick={() => del(c)}>Delete</button>}</div>)}
      </div>

      {more.length > 0 && <><h2>More from {s.name}</h2><div className="fgrid">{more.slice(0, 6).map((m) => <article className="lc" key={m.id}><a href={`/listing/${m.id}`} style={{ color: "inherit", textDecoration: "none" }}>{m.photo ? <img className="pic" src={src(m.photo)} alt="" loading="lazy" /> : <span className="pic" aria-hidden="true" />}<span className="info"><span className="price">{m.price}</span><h3 className="ftitle">{m.title}</h3></span></a></article>)}</div></>}
    </div>
  );
}
