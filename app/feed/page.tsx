"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { FeedItem, KIND_LABEL, pathFor, timeAgo } from "../../lib/feed";
import Stars from "../../components/Stars";
import VerifiedBadge from "../../components/VerifiedBadge";
import Icon from "../../components/Icon";

const KINDS = [["all", "All", "feed"], ["business", "Businesses", "store"], ["person", "People", "user"], ["job", "Jobs", "briefcase"]] as const;
type Kind = (typeof KINDS)[number][0];
const SNAP = "officials_feed_snapshot";
const PAGE = 12;

type SpeechRec = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void };

export default function Feed() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [next, setNext] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState<Kind>("all");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [listening, setListening] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [toast, setToast] = useState("");
  const seed = useRef(Math.random().toString(36).slice(2, 10));
  const ticket = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadedKey = useRef("");
  const key = `${kind}|${q}|${coords?.lat ?? ""},${coords?.lng ?? ""}`;

  const load = useCallback(async (reset: boolean, from: number) => {
    const mine = ++ticket.current;
    setLoading(true); setFailed(false);
    const params = new URLSearchParams({ kind, q, seed: seed.current, skip: String(from), limit: String(PAGE) });
    if (coords) { params.set("lat", String(coords.lat)); params.set("lng", String(coords.lng)); }
    try {
      const data = await api(`/feed?${params}`);
      if (mine !== ticket.current) return;
      setItems((old) => (reset ? data.items : [...old, ...data.items]));
      setNext(data.next);
    } catch {
      if (mine === ticket.current) setFailed(true);
    } finally {
      if (mine === ticket.current) setLoading(false);
    }
  }, [kind, q, coords]);

  // First visit: restore the feed if the person is coming back from a page they opened.
  useEffect(() => {
    try {
      setSignedIn(!!localStorage.getItem("token"));
      const raw = sessionStorage.getItem(SNAP);
      sessionStorage.removeItem(SNAP);
      if (raw) {
        const s = JSON.parse(raw);
        if (Date.now() - s.at < 10 * 60_000) {
          loadedKey.current = `${s.kind}|${s.q}|,`;
          seed.current = s.seed; setKind(s.kind); setQ(s.q); setTyped(s.q); setItems(s.items); setNext(s.next); setLoading(false);
          setTimeout(() => window.scrollTo(0, s.y), 60);
        }
      }
    } catch { /* storage blocked */ }
    setCanSpeak(!!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition));
  }, []);

  // Reload from the top whenever the filter, the search or the location changes.
  useEffect(() => {
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    load(true, 0);
  }, [load, key]);

  // Search as the person types, after a short pause.
  useEffect(() => {
    const t = setTimeout(() => setQ(typed.trim()), 350);
    return () => clearTimeout(t);
  }, [typed]);

  // Endless scrolling.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => {
      if (e[0].isIntersecting && next !== null && !loading && !failed) load(false, next);
    }, { rootMargin: "500px" });
    io.observe(el);
    return () => io.disconnect();
  }, [next, loading, failed, load]);

  function say(text: string) { setToast(text); setTimeout(() => setToast(""), 2200); }

  function remember() {
    try { sessionStorage.setItem(SNAP, JSON.stringify({ at: Date.now(), seed: seed.current, kind, q, items, next, y: window.scrollY })); } catch { /* storage blocked */ }
  }

  async function like(i: number) {
    if (!signedIn) { location.href = "/login?next=/"; return; }
    const it = items[i];
    const flip = (liked: boolean, likes: number) => setItems((all) => all.map((x, k) => (k === i ? { ...x, liked, likes } : x)));
    flip(!it.liked, it.likes + (it.liked ? -1 : 1));
    try {
      const r = await api("/feed/like", "POST", { kind: it.kind, id: it.id });
      flip(r.liked, r.likes);
    } catch { flip(it.liked, it.likes); say("Could not save that. Try again."); }
  }

  async function save(i: number) {
    if (!signedIn) { location.href = "/login?next=/"; return; }
    const it = items[i];
    const flip = (saved: boolean) => setItems((all) => all.map((x, k) => (k === i ? { ...x, saved } : x)));
    flip(!it.saved);
    try { const r = await api("/saves", "POST", { kind: it.kind, id: it.id }); flip(r.saved); say(r.saved ? "Saved" : "Removed from saved"); }
    catch (e) { flip(!!it.saved); say((e as Error).message || "Could not save that. Try again."); }
  }

  async function share(it: FeedItem) {
    const url = location.origin + pathFor(it);
    try {
      if (navigator.share) await navigator.share({ title: it.title, url });
      else { await navigator.clipboard.writeText(url); say("Link copied"); }
    } catch { /* cancelled */ }
  }

  function listen() {
    const W = window as unknown as Record<string, new () => SpeechRec>;
    const Rec = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Rec) return;
    const r = new Rec();
    r.lang = "en-NG"; r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0][0].transcript; setTyped(t); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true); r.start();
  }

  function nearMe() {
    if (coords) { setCoords(null); return; }
    if (!navigator.geolocation) { say("Location is not available on this device"); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(false); },
      () => { setLocating(false); say("Allow location to see what is near you"); },
      { timeout: 10000 });
  }

  return (
    <div className="wide">
      <section className="hero">
        <h1>Find anyone. Hire anyone. <em>Run everything.</em></h1>
        <p>Trusted professionals, businesses and jobs near you, plus the tools to run your own profile, shop or company.</p>
        <form className="sbox" role="search" onSubmit={(e) => { e.preventDefault(); setQ(typed.trim()); }}>
          <Icon name="search" />
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Search plumber, cleaner, dealer" aria-label="Search" enterKeyHint="search" />
          {canSpeak && <button type="button" className={`ib ${listening ? "live" : ""}`} onClick={listen} aria-label="Search by voice"><Icon name="mic" /></button>}
        </form>
        <div className="hero-cta">
          {signedIn
            ? <a className="bt white" href="/account">Go to my account <Icon name="arrow" className="" /></a>
            : <><a className="bt gold" href="/register">Create free account</a><a className="bt" href="/login" style={{ background: "rgba(255,255,255,.16)" }}>Sign in</a></>}
        </div>
      </section>

      <div className="chips" role="tablist" aria-label="Show">
        {KINDS.map(([k, label, icon]) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} className={`chip ${kind === k ? "on" : ""}`} onClick={() => setKind(k)}>
            <Icon name={icon} />{label}
          </button>
        ))}
        <button type="button" className={`chip ${coords ? "on" : ""}`} onClick={nearMe} disabled={locating}>
          <Icon name="pin" />{locating ? "Finding you" : coords ? "Near me: on" : "Near me"}
        </button>
      </div>

      <div className="fgrid">
        {items.map((it, i) => (
          <article className="fcard" key={`${it.kind}:${it.id}`}>
            <a className="fmain" href={pathFor(it)} onClick={remember}>
              <div className="ftop">
                {it.image
                  ? <img className={`tile ${it.kind}`} src={it.image.startsWith("http") ? it.image : process.env.NEXT_PUBLIC_API_URL + it.image} alt="" loading="lazy" />
                  : <span className={`tile ${it.kind}`} aria-hidden="true">{(it.title.trim()[0] || "?").toUpperCase()}</span>}
                <div style={{ minWidth: 0 }}>
                  <span className={`kind ${it.kind}`}>{KIND_LABEL[it.kind]}</span>
                  <h3 className="ftitle">{it.title}<VerifiedBadge on={it.verified} /></h3>
                </div>
              </div>
              {it.subtitle && <p className="fsub">{it.subtitle}</p>}
              {it.text && <p className="ftext">{it.text}</p>}
              <div className="fmeta">
                {it.rating != null && <Stars value={it.rating} count={it.rating_count} size={14} />}
                {it.place && <span><Icon name="pin" />{it.place}</span>}
                {it.distance_km !== null && <span>{it.distance_km} km away</span>}
                <span>{timeAgo(it.posted)}</span>
              </div>
            </a>
            <div className="ffoot">
              <button type="button" className={`fact ${it.liked ? "liked" : ""}`} onClick={() => like(i)} aria-pressed={it.liked} aria-label={it.liked ? "Unlike" : "Like"}>
                <Icon name="heart" />{it.likes > 0 ? it.likes : ""}
              </button>
              <button type="button" className={`fact ${it.saved ? "liked saved" : ""}`} onClick={() => save(i)} aria-pressed={!!it.saved} aria-label={it.saved ? "Remove from saved" : "Save"}><Icon name="bookmark" /></button>
              <button type="button" className="fact" onClick={() => share(it)} aria-label="Share"><Icon name="share" /></button>
              <a className="fgo" href={pathFor(it)} onClick={remember}>{it.kind === "job" ? "View job" : "View page"} <Icon name="arrow" /></a>
            </div>
          </article>
        ))}
        {loading && Array.from({ length: items.length ? 3 : 6 }).map((_, i) => <div className="skel" key={`s${i}`} />)}
      </div>

      {failed && (
        <div className="empty"><h2>We could not load the feed</h2><p>Check your internet and try again.</p>
          <button type="button" className="bt" onClick={() => load(items.length === 0, items.length ? next ?? 0 : 0)}>Try again</button></div>
      )}
      {!loading && !failed && items.length === 0 && (
        <div className="empty">
          <h2>{q ? `Nothing found for “${q}”` : "Be the first on the feed"}</h2>
          <p>{q ? "Try a different word, or clear the filters." : "Create a business page, list yourself as a professional, or post a job. It shows up here."}</p>
          <a className="bt" href={signedIn ? "/account" : "/register"}>{signedIn ? "Open my account" : "Create free account"}</a>
        </div>
      )}
      <div ref={sentinel} className="more">
        {!loading && next !== null && !failed && <button type="button" className="bt ghost" onClick={() => load(false, next)}>Show more</button>}
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
