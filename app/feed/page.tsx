"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { FeedItem, pathFor, timeAgo } from "../../lib/feed";
import { useWhere } from "../../lib/where";
import WhereBar from "../../components/WhereBar";
import Stars from "../../components/Stars";
import VerifiedBadge from "../../components/VerifiedBadge";
import Icon from "../../components/Icon";
import { openQuickStart } from "../../lib/accounts";
import Lightbox, { type Slide } from "../../components/Lightbox";

const MODES = [
  ["cv", "Find talent", "People's CVs", "user", "Browse CVs. Open one, download it, call the person."],
  ["business", "Shop and buy", "Shops and products", "store", "Food, equipment, gadgets and more from businesses near you."],
  ["service", "Hire a service", "Plumber, mechanic…", "briefcase", "People and businesses who do the work: they come to you, you walk in, or it is online."],
  ["company", "Companies", "Organisations", "building", "Companies and organisations: see what they do and how to reach them."],
] as const;
type Mode = (typeof MODES)[number][0];
const HOW: Record<string, string> = { walk_in: "Walk in", comes_to_you: "Comes to you", online: "Online" };
const PAGE = 12;
const SK = "officials_mode";
const SNAP = "officials_feed_snapshot";

type SpeechRec = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void };
const imgSrc = (s: string | null) => (s ? (s.startsWith("http") ? s : process.env.NEXT_PUBLIC_API_URL + s) : null);

/** The full-size version of a picture shown small in a list (drops the resize part of the address). */
const big = (s: string) => s.replace(/\?w=\d+/, "").replace(/\/image\/upload\/[^/]*(?:w_|h_)[^/]*\//, "/image/upload/");
const hide = (e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; };

export default function Feed() {
  const w = useWhere();
  const [mode, setMode] = useState<Mode>("cv");
  const [items, setItems] = useState<FeedItem[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [next, setNext] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [typed, setTyped] = useState(""); const [q, setQ] = useState("");
  const [f, setF] = useState({ category: "", city: "", skill: "", how: "", verified: false, radius: "", sort: "smart" });
  const [showF, setShowF] = useState(false);
  const [listening, setListening] = useState(false); const [canSpeak, setCanSpeak] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [toast, setToast] = useState("");
  const [slow, setSlow] = useState(false);
  const seed = useRef(Math.random().toString(36).slice(2, 10));
  const skipFirst = useRef(false);
  const ticket = useRef(0); const sentinel = useRef<HTMLDivElement>(null); const loadedKey = useRef("");
  const pt = w.point; const radius = f.radius && pt ? f.radius : "";
  const key = JSON.stringify([mode, q, f, pt?.lat, pt?.lng, w.ready]);

  useEffect(() => {
    try {
      setSignedIn(!!localStorage.getItem("token"));
      const raw = sessionStorage.getItem(SNAP); sessionStorage.removeItem(SNAP);
      if (raw) { const s = JSON.parse(raw); if (Date.now() - s.at < 10 * 60_000) { skipFirst.current = true; seed.current = s.seed; setMode(s.mode); setF(s.f); setQ(s.q); setTyped(s.q); setItems(s.items); setNext(s.next); setCats(s.cats || []); setLoading(false); setTimeout(() => window.scrollTo(0, s.y), 60); return; } }
    } catch { /* storage blocked */ }
    try { const m = new URLSearchParams(location.search).get("mode") || localStorage.getItem(SK); if (m && MODES.some((x) => x[0] === m)) setMode(m as Mode); } catch { /* storage blocked */ }
    setCanSpeak(!!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition));
  }, []);
  const pickMode = (m: Mode) => { setMode(m); setF({ category: "", city: "", skill: "", how: "", verified: false, radius: "", sort: "smart" }); try { localStorage.setItem(SK, m); history.replaceState(null, "", `/?mode=${m}`); } catch { /* ignore */ } };

  const load = useCallback(async (reset: boolean, from: number) => {
    const mine = ++ticket.current; setLoading(true); setFailed(false);
    const p = new URLSearchParams({ mode, q, seed: seed.current, skip: String(from), limit: String(PAGE), sort: f.sort });
    if (f.category) p.set("category", f.category); if (f.city) p.set("city", f.city); if (f.skill) p.set("skill", f.skill);
    if (f.how) p.set("service_mode", f.how); if (f.verified) p.set("verified", "true");
    if (pt) { p.set("lat", String(pt.lat)); p.set("lng", String(pt.lng)); if (radius) p.set("radius_km", radius); }
    try {
      let d;
      try { d = await api(`/discover?${p}`); }
      catch { await new Promise((r) => setTimeout(r, 4000)); d = await api(`/discover?${p}`); }  // a sleeping server often needs a second try
      if (mine !== ticket.current) return;
      const rows: FeedItem[] = Array.isArray(d.items) ? d.items : [];
      setItems((old) => (reset ? rows : [...old, ...rows])); setNext(d.next ?? null); if (reset && Array.isArray(d.categories)) setCats(d.categories);
    } catch { if (mine === ticket.current) setFailed(true); } finally { if (mine === ticket.current) setLoading(false); }
  }, [mode, q, f, pt, radius]);

  useEffect(() => { if (!w.ready || loadedKey.current === key) return; loadedKey.current = key; if (skipFirst.current) { skipFirst.current = false; return; } load(true, 0); }, [load, key, w.ready]);
  useEffect(() => { if (!loading) { setSlow(false); return; } const t = setTimeout(() => setSlow(true), 3500); return () => clearTimeout(t); }, [loading]);
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 350); return () => clearTimeout(t); }, [typed]);
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && next !== null && !loading && !failed) load(false, next); }, { rootMargin: "500px" });
    io.observe(el); return () => io.disconnect();
  }, [next, loading, failed, load]);

  const remember = () => { try { sessionStorage.setItem(SNAP, JSON.stringify({ at: Date.now(), seed: seed.current, mode, f, q, items, next, cats, y: window.scrollY })); } catch { /* storage blocked */ } };
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2200); };
  const kindOf = (it: FeedItem) => it.like_kind || (it.kind === "cv" ? "person" : it.kind);
  async function toggle(i: number, path: "/feed/like" | "/saves") {
    if (!signedIn) { location.href = "/login?next=/"; return; }
    const it = items[i]; const field = path === "/saves" ? "saved" : "liked";
    const flip = (on: boolean, likes?: number) => setItems((all) => all.map((x, k) => (k === i ? { ...x, [field]: on, ...(likes !== undefined ? { likes } : {}) } : x)));
    flip(!it[field], path === "/saves" ? undefined : it.likes + (it.liked ? -1 : 1));
    try { const r = await api(path, "POST", { kind: kindOf(it), id: it.id }); flip(path === "/saves" ? r.saved : r.liked, path === "/saves" ? undefined : r.likes); if (path === "/saves") say(r.saved ? "Saved" : "Removed from saved"); }
    catch (e) { flip(!!it[field], it.likes); say((e as Error).message || "Could not save that"); }
  }
  async function share(it: FeedItem) {
    const url = location.origin + pathFor(it);
    try { if (navigator.share) await navigator.share({ title: it.title, url }); else { await navigator.clipboard.writeText(url); say("Link copied"); } } catch { /* cancelled */ }
  }
  function listen() {
    const W = window as unknown as Record<string, new () => SpeechRec>; const Rec = W.SpeechRecognition || W.webkitSpeechRecognition; if (!Rec) return;
    const r = new Rec(); r.lang = "en-NG"; r.interimResults = false;
    r.onresult = (e) => setTyped(e.results[0][0].transcript); r.onend = () => setListening(false); r.onerror = () => setListening(false);
    setListening(true); r.start();
  }
  const [lb, setLb] = useState<{ slides: Slide[]; start: number } | null>(null);
  /** Tap the big picture: the slides of that card (a CV and its documents, a shop's photos, a listing's photos, a company's cover and logo). */
  async function openDocs(it: FeedItem) {
    const first: Slide[] = it.image ? [{ src: big(it.image), label: it.title }] : [];
    if (first.length) setLb({ slides: first, start: 0 });
    try {
      let list: Slide[] = [];
      if (it.kind === "cv") {
        const r = await api(`/people/${it.id}/docs`);
        list = (r.items || []).map((d: { url: string; title: string; kind: string }) => ({ src: d.url, label: `${it.title}: ${d.title || d.kind}` }));
      } else if (it.kind === "listing") {
        const r = await api(`/listings/${it.id}`);
        list = (r.photos || []).map((u: string, n: number) => ({ src: u, label: `${it.title} ${n + 1}` }));
      } else {
        const r = await api(`${it.kind === "company" ? "/c" : "/b"}/${it.id}/gallery`);
        list = (r.items || []).map((d: { url: string; title: string }) => ({ src: d.url, label: d.title ? `${it.title}: ${d.title}` : it.title }));
      }
      if (list.length) setLb({ slides: list, start: 0 });
    } catch { /* the first picture stays */ }
  }
  // an older server does not send "avatar" yet: then the card picture is still the profile photo
  const faceOf = (it: FeedItem) => it.avatar ?? (it.has_cover === undefined ? it.image : null) ?? null;
  const openFace = (it: FeedItem) => { const f = faceOf(it); if (f) setLb({ slides: [{ src: big(f), label: it.title }], start: 0 }); };
  const idx = MODES.findIndex((m) => m[0] === mode);
  const set = (k: string, v: string | boolean) => setF((o) => ({ ...o, [k]: v }));
  const nf = [f.category, f.city, f.skill, f.how, f.verified, f.radius].filter(Boolean).length;

  return (
    <div className="wide">
      <section className="hero compact">
        <h1>Find anyone. Hire anyone. <em>Run everything.</em></h1>
        <p>Trusted professionals, businesses and jobs near you, plus the tools to run your own profile, shop or company.</p>
        <form className="sbox" role="search" onSubmit={(e) => { e.preventDefault(); setQ(typed.trim()); }}>
          <Icon name="search" />
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={mode === "cv" ? "Search CVs and skills" : mode === "business" ? "Search shops and products" : mode === "company" ? "Search companies" : "Search services"} aria-label="Search" enterKeyHint="search" />
          {canSpeak && <button type="button" className={`ib ${listening ? "live" : ""}`} onClick={listen} aria-label="Search by voice"><Icon name="mic" /></button>}
        </form>
        <div className="hero-cta">
                    {signedIn
            ? <a className="bt white" href="/account">Go to my account <Icon name="arrow" className="" /></a>
            : <><a className="bt gold" href="/register">Create free account</a><a className="bt" href="/login" style={{ background: "rgba(255,255,255,.16)" }}>Sign in</a></>}
        </div>
      </section>

      {lb && <Lightbox slides={lb.slides} start={lb.start} onClose={() => setLb(null)} />}
      <button type="button" className="qcard" onClick={openQuickStart}>
        <span className="qi"><Icon name="spark" /></span>
        <span style={{ flex: 1, textAlign: "left" }}><b>Quick start</b><small>Tell us what you need: your profile, a shop, a company, letters, logos and more.</small></span>
        <Icon name="arrow" />
      </button>
      <div className="seg" role="tablist" aria-label="What are you looking for?">
        <span className="pill" style={{ transform: `translateX(${idx * 100}%)` }} aria-hidden="true" />
        {MODES.map(([k, label, sub, icon]) => (
          <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => pickMode(k)}><Icon name={icon} />{label}<small>{sub}</small></button>
        ))}
      </div>
      <p className="modehelp">{MODES[idx][4]}</p>

      <WhereBar w={w} />

      <div className="bar">
        <button type="button" className="bt ghost sm" aria-expanded={showF} onClick={() => setShowF(!showF)}>Filters{nf ? ` (${nf})` : ""}</button>
      </div>

      {showF && (
        <div className="panel" aria-label="Filters">
          {mode === "cv" && <label>Skill<input value={f.skill} onChange={(e) => set("skill", e.target.value)} placeholder="Photoshop, Excel…" /></label>}
          {mode !== "cv" && <label>Category<input value={f.category} onChange={(e) => set("category", e.target.value)} placeholder={mode === "service" ? "Plumbing" : mode === "company" ? "Logistics" : "Foodstuff"} /></label>}
          <label>City or state<input value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="Abuja" /></label>
          {mode === "service" && <label>How it is done<select value={f.how} onChange={(e) => set("how", e.target.value)}><option value="">Any</option>{Object.entries(HOW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
          <label>Within<select value={f.radius} onChange={(e) => set("radius", e.target.value)} disabled={!pt}><option value="">Anywhere</option>{[5, 10, 25, 50, 100].map((r) => <option key={r} value={r}>{r} km</option>)}</select></label>
          <label>Sort by<select value={f.sort} onChange={(e) => set("sort", e.target.value)}><option value="smart">Best match</option><option value="near">Nearest first</option><option value="new">Newest</option><option value="top">Top rated</option></select></label>
          <label style={{ display: "flex", gap: ".5rem", alignItems: "center", alignSelf: "end" }}><input type="checkbox" style={{ width: "auto", margin: 0 }} checked={f.verified} onChange={(e) => set("verified", e.target.checked)} />Verified only</label>
          <div style={{ alignSelf: "end" }}><button type="button" className="bt ghost sm" onClick={() => setF({ category: "", city: "", skill: "", how: "", verified: false, radius: "", sort: "smart" })}>Clear filters</button></div>
        </div>)}

      {mode !== "cv" && cats.length > 0 && (
        <div className="chips" aria-label="Categories">
          <button type="button" className={`chip ${!f.category ? "on" : ""}`} onClick={() => set("category", "")}>All</button>
          {cats.map((c) => <button key={c} type="button" className={`chip ${f.category === c ? "on" : ""}`} onClick={() => set("category", f.category === c ? "" : c)}>{c}</button>)}
        </div>)}

      <div className={`fgrid ${mode === "cv" ? "cvgrid" : "onecol"}`}>
        {items.map((it, i) => {
          const dist = it.distance_km !== null && it.distance_km !== undefined ? <span><Icon name="pin" />{it.distance_km} km away</span> : null;
          const foot = (
            <div className="ffoot">
              {it.kind !== "company" && <button type="button" className={`fact ${it.liked ? "liked" : ""}`} onClick={() => toggle(i, "/feed/like")} aria-pressed={it.liked} aria-label={it.liked ? "Unlike" : "Like"}><Icon name="heart" />{it.likes > 0 ? it.likes : ""}</button>}
              {it.kind === "listing" && <a className="fact" href={`${pathFor(it)}#comments`} aria-label="Comments"><Icon name="chat" />{it.comments ? it.comments : ""}</a>}
              {it.kind !== "company" && <button type="button" className={`fact ${it.saved ? "liked saved" : ""}`} onClick={() => toggle(i, "/saves")} aria-pressed={!!it.saved} aria-label={it.saved ? "Remove from saved" : "Save"}><Icon name="bookmark" /></button>}
              <button type="button" className="fact" onClick={() => share(it)} aria-label="Share"><Icon name="share" /></button>
              <a className="fgo" href={pathFor(it)} onClick={remember}>{it.kind === "cv" ? "View CV" : it.kind === "listing" ? "View details" : it.kind === "company" ? "View company" : "View page"} <Icon name="arrow" /></a>
            </div>);
          if (it.kind === "cv" || it.kind === "business" || it.kind === "company") return (
            <article className={`cvc ${it.kind}`} key={`${it.kind}:${it.id}`}>
              <button type="button" className="cvcover" onClick={() => openDocs(it)} aria-label={`View pictures of ${it.title}`}>
                {(it.has_cover ?? false) && it.image
                  ? <img src={imgSrc(it.image)!} alt={it.title} loading="lazy" referrerPolicy="no-referrer" onError={hide} />
                  : <span className="ph"><b>{(it.title.trim()[0] || "?").toUpperCase()}</b><span>{it.kind === "cv" ? "CV picture not added yet" : "No photos yet"}</span></span>}
                {it.kind !== "cv" && <span className="kindchip">{it.kind === "company" ? "Company" : mode === "service" ? "Service" : "Shop"}</span>}
                {!!it.docs_n && it.docs_n > 1 && <span className="pages"><Icon name={it.kind === "cv" ? "doc" : "camera"} />{it.docs_n}</span>}
              </button>
              <div className="cvhead">
                <button type="button" className="cvav" onClick={() => openFace(it)} aria-label={`Enlarge ${it.title}'s profile picture`}>
                  <span className="ltr" aria-hidden="true">{(it.title.trim()[0] || "?").toUpperCase()}</span>
                  {faceOf(it) && <img src={imgSrc(faceOf(it))!} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide} />}
                </button>
                <a className="cvwho" href={pathFor(it)} onClick={remember}>
                  <h3 className="ftitle">{it.title}<VerifiedBadge on={it.verified} /></h3>
                  <p>{it.subtitle}</p>
                </a>
              </div>
              <a href={pathFor(it)} onClick={remember} style={{ color: "inherit", textDecoration: "none", flex: 1 }}>
                <div className="body">
                  {it.kind !== "cv" && it.text && <p className="ftext" style={{ margin: "0 0 .4rem" }}>{it.text}</p>}
                  <div className="fmeta" style={{ marginTop: 0 }}>{it.rating != null && <Stars value={it.rating} count={it.rating_count} size={14} />}{it.place && <span><Icon name="pin" />{it.place}</span>}{dist}{!!it.jobs && <span>{it.jobs} job{it.jobs > 1 ? "s" : ""} listed</span>}</div>
                  {it.modes && it.modes.length > 0 && <div className="tags">{it.modes.map((m) => <span className="tag" key={m}>{HOW[m]}</span>)}</div>}
                  {it.kind === "company" && (it.size || it.founded) && <div className="tags">{it.size && <span className="tag">{it.size} people</span>}{it.founded && <span className="tag">Since {it.founded}</span>}</div>}
                  {it.skills && it.skills.length > 0 && <div className="tags">{it.skills.slice(0, 3).map((s) => <span className="tag" key={s}>{s}</span>)}</div>}
                  {it.has_pdf && <div className="tags"><span className="tag gold">PDF CV</span></div>}
                </div>
              </a>
              {foot}
            </article>);
          if (it.kind === "listing") return (
            <article className="lc" key={`l:${it.id}`}>
              <a href={pathFor(it)} onClick={remember} style={{ color: "inherit", textDecoration: "none" }}>
                <span className="picbox">
                  <span className="pic ph" aria-hidden="true"><Icon name={it.type === "service" ? "briefcase" : "store"} /><small>{it.subtitle || (it.type === "service" ? "Service" : "Product")}</small></span>
                  {it.image && <img className="pic" src={imgSrc(it.image)!} alt={it.title} loading="lazy" referrerPolicy="no-referrer" onError={hide} onClick={(e) => { e.preventDefault(); openDocs(it); }} style={{ cursor: "zoom-in" }} />}
                  {!!it.docs_n && it.docs_n > 1 && <span className="pages"><Icon name="camera" />{it.docs_n}</span>}
                </span>
                <span className="info">
                  <span className="price">{it.price || (it.type === "service" ? "Ask for a quote" : "")}</span>
                  <h3 className="ftitle">{it.title}</h3>
                  <p className="fsub" style={{ margin: ".2rem 0 0" }}>{it.subtitle}</p>
                  {it.modes && it.modes.length > 0 && <div className="tags">{it.modes.map((m) => <span className="tag" key={m}>{HOW[m]}</span>)}</div>}
                  <div className="fmeta">{it.place && <span><Icon name="pin" />{it.place}</span>}{dist}<span>{timeAgo(it.posted)}</span></div>
                </span>
              </a>
              {foot}
            </article>);
          return (
            <article className="fcard" key={`${it.kind}:${it.id}`}>
              <a className="fmain" href={pathFor(it)} onClick={remember}>
                <div className="bcover">
                  <span className="noimg" aria-hidden="true">{(it.title.trim()[0] || "?").toUpperCase()}</span>
                  {it.image && <img src={imgSrc(it.image)!} alt="" loading="lazy" onError={hide} />}
                  <span className="kind business">{it.kind === "job" ? "Job" : it.kind === "person" ? "Professional" : "Page"}</span>
                </div>
                <h3 className="ftitle">{it.title}<VerifiedBadge on={it.verified} /></h3>
                {it.subtitle && <p className="fsub">{it.subtitle}</p>}
                {it.text && <p className="ftext">{it.text}</p>}
                <div className="fmeta">{it.rating != null && <Stars value={it.rating} count={it.rating_count} size={14} />}{it.place && <span><Icon name="pin" />{it.place}</span>}{dist}</div>
              </a>
              {foot}
            </article>);
        })}
        {loading && Array.from({ length: items.length ? 3 : 6 }).map((_, i) => <div className="skel" key={`s${i}`} />)}
      </div>

      {loading && slow && <p className="muted" role="status" style={{ textAlign: "center" }}>Waking the server up. The first visit can take up to a minute. It is quick after that.</p>}
      {failed && <div className="empty"><h2>We could not load this</h2><p>Check your internet and try again.</p><button type="button" className="bt" onClick={() => load(items.length === 0, items.length ? next ?? 0 : 0)}>Try again</button></div>}
      {!loading && !failed && items.length === 0 && (
        <div className="empty">
          <h2>{q ? `Nothing found for “${q}”` : mode === "cv" ? "No CVs yet" : mode === "business" ? "No shops or products yet" : mode === "company" ? "No companies yet" : "No services yet"}</h2>
          <p>{q || nf ? "Try a different word, widen the distance, or clear the filters." : mode === "cv" ? "People appear here when they switch their CV on." : mode === "company" ? "Companies appear here when they make their public page." : "Businesses and professionals appear here when they add a listing."}</p>
          {mode === "cv" ? <a className="bt" href={signedIn ? "/cvcard" : "/register"}>{signedIn ? "Put my CV here" : "Create free account"}</a> : <a className="bt" href={mode === "company" ? (signedIn ? "/company/new" : "/register") : signedIn ? "/listings" : "/register"}>{!signedIn ? "Create free account" : mode === "company" ? "Make my company page" : "Add a listing"}</a>}
        </div>)}
      <div ref={sentinel} className="more">{!loading && next !== null && !failed && <button type="button" className="bt ghost" onClick={() => load(false, next)}>Show more</button>}</div>
      <div className="card" style={{ marginTop: ".5rem", textAlign: "center" }}>
        <b>Looking for a job instead?</b> <a href="/jobs">See open jobs</a> · <b>Want to appear here?</b> <a href={signedIn ? "/cvcard" : "/register"}>{signedIn ? "Switch my CV on" : "Create free account"}</a>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
