"use client";
import VerifiedBadge from "../../components/VerifiedBadge";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import Icon from "../../components/Icon";
import { KIND_LABEL, pathFor, type FeedItem } from "../../lib/feed";

export default function Saved() {
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/saved"); return; } } catch { /* storage blocked */ }
    api("/saves").then(setItems).catch(() => location.replace("/login?next=/saved"));
  }, []);
  async function remove(it: FeedItem) {
    const before = items;
    setItems((all) => (all || []).filter((x) => !(x.kind === it.kind && x.id === it.id)));
    try { await api("/saves", "POST", { kind: it.kind, id: it.id }); }
    catch { setItems(before); setError("Could not remove it. Try again."); }
  }
  if (!items) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  const img = (s: string) => (s.startsWith("http") ? s : process.env.NEXT_PUBLIC_API_URL + s);
  return (
    <div className="wide">
      <h1>Saved</h1>
      <p role="alert">{error}</p>
      {!items.length && (
        <div className="card">
          <p><strong>Nothing saved yet.</strong></p>
          <p className="muted">Tap the bookmark on a business, person or job to keep it here.</p>
          <a className="btn" href="/">Browse the feed</a>
        </div>
      )}
      <div className="fgrid">
        {items.map((it) => (
          <article className="fcard" key={it.kind + it.id}>
            <a className="fmain" href={pathFor(it)}>
              <div className="ftop">
                {it.image
                  ? <img className={`tile ${it.kind}`} src={img(it.image)} alt="" loading="lazy" />
                  : <span className={`tile ${it.kind}`} aria-hidden="true">{(it.title.trim()[0] || "?").toUpperCase()}</span>}
                <div style={{ minWidth: 0 }}>
                  <span className={`kind ${it.kind}`}>{KIND_LABEL[it.kind]}</span>
                  <h3 className="ftitle">{it.title}<VerifiedBadge on={it.verified} /></h3>
                </div>
              </div>
              {it.subtitle && <p className="fsub">{it.subtitle}</p>}
              <div className="fmeta">{it.place && <span><Icon name="pin" />{it.place}</span>}</div>
            </a>
            <div className="ffoot">
              <button type="button" className="fact saved" onClick={() => remove(it)} aria-label="Remove from saved"><Icon name="bookmark" /> Remove</button>
              <a className="fgo" href={pathFor(it)}>Open <Icon name="arrow" /></a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
