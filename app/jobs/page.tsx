"use client";
import VerifiedBadge from "../../components/VerifiedBadge";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { JOB_TYPES, typeLabel } from "../../lib/jobs";

export default function Jobs() {
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [type, setType] = useState("");
  const [rows, setRows] = useState<any[] | null>(null);
  const [canVoice, setCanVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState("");

  async function run(over: { q?: string } = {}) {
    const params = new URLSearchParams();
    const query = over.q ?? q;
    if (query.trim()) params.set("q", query.trim());
    if (city.trim()) params.set("city", city.trim());
    if (type) params.set("type", type);
    try { setRows(await api(`/jobs?${params}`)); setNote(""); } catch (e) { setNote((e as Error).message); }
  }
  useEffect(() => {
    setCanVoice(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition));
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function speak() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = "en-NG";
    rec.onresult = (e: any) => { const t = e.results[0][0].transcript; setQ(t); run({ q: t }); };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); setNote("We could not hear you. Try again or type your search."); };
    setListening(true); rec.start();
  }

  return (
    <>
      <h1>Find jobs</h1>
      <nav><a href="/">Home</a><a href="/applications">My applications</a></nav>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label>What job are you looking for?<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Driver, accountant, cleaner" /></label>
        {canVoice && <button type="button" onClick={speak} disabled={listening}>{listening ? "Listening" : "Speak your search"}</button>}
        <label>City or state<input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Abuja" /></label>
        <label>Type of work
          <select value={type} onChange={(e) => setType(e.target.value)}><option value="">Any</option>{JOB_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <button>Search jobs</button>
      </form>
      <p role="status">{note}</p>
      {rows?.length === 0 && <p>No open jobs match your search. Try other words or a wider area.</p>}
      {rows?.map((j) => (
        <a key={j.id} href={`/jobs/${j.id}`} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row"><strong>{j.title}</strong><br />
            {j.company_name}<VerifiedBadge on={j.company_verified} /> <span className="muted">| {[j.city, j.state].filter(Boolean).join(", ")} | {typeLabel(j.type)}{j.pay && ` | ${j.pay}`}</span>
            <p className="muted">{j.description}</p></div>
        </a>
      ))}
    </>
  );
}
