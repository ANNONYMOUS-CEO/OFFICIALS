"use client";
import Stars from "../../components/Stars";
import VerifiedBadge from "../../components/VerifiedBadge";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function Find() {
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [results, setResults] = useState<any[] | null>(null);
  const [listening, setListening] = useState(false);
  const [canVoice, setCanVoice] = useState(false);
  const [note, setNote] = useState("");

  async function run(over: { q?: string; city?: string; here?: typeof here } = {}) {
    const params = new URLSearchParams();
    const query = over.q ?? q, town = over.city ?? city, spot = over.here === undefined ? here : over.here;
    if (query.trim()) params.set("q", query.trim());
    if (town.trim()) params.set("city", town.trim());
    if (spot) { params.set("lat", String(spot.lat)); params.set("lng", String(spot.lng)); }
    try { setResults(await api(`/search?${params}`)); setNote(""); }
    catch (e) { setNote((e as Error).message); }
  }
  useEffect(() => {
    setCanVoice(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition));
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function nearMe() {
    navigator.geolocation.getCurrentPosition(
      (pos) => { const spot = { lat: pos.coords.latitude, lng: pos.coords.longitude }; setHere(spot); run({ here: spot }); },
      () => setNote("We could not get your location. Allow location access and try again."));
  }
  function speak() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = "en-NG";
    rec.onresult = (e: any) => { const text = e.results[0][0].transcript; setQ(text); run({ q: text }); };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); setNote("We could not hear you. Try again or type your search."); };
    setListening(true);
    rec.start();
  }

  return (
    <>
      <h1>Find services</h1>
      <nav><a href="/">Home</a><a href="/c">Companies</a></nav>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label>What do you need?<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Plumber, car dealer, caterer" /></label>
        {canVoice && <button type="button" onClick={speak} disabled={listening}>{listening ? "Listening" : "Speak your search"}</button>}
        <label>City or state<input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Abuja" /></label>
        <button>Search</button>{" "}
        <button type="button" onClick={nearMe}>Near me</button>
        {here && <button type="button" className="link" onClick={() => { setHere(null); run({ here: null }); }}>Stop using my location</button>}
      </form>
      <p role="status">{note}</p>
      {results && results.length === 0 && <p>No businesses found. Try a different word or a wider area.</p>}
      {results?.map((r) => (
        <a key={r.slug} href={`/b/${r.slug}`} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row">
            {r.logo && <img className="logo" src={r.logo} alt="" />}
            <div><strong>{r.name}</strong><VerifiedBadge on={r.verified} /><br />
              {r.rating != null && <><Stars value={r.rating} count={r.rating_count} size={14} /><br /></>}
              {r.category} {r.city && <span className="muted">| {r.city}</span>}
              {r.distance_km != null && <span className="muted"> | {r.distance_km} km away</span>}
              <p className="muted">{r.description}</p></div>
          </div>
        </a>
      ))}
    </>
  );
}
