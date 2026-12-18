"use client";
import VerifiedBadge from "../../components/VerifiedBadge";
import Icon from "../../components/Icon";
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
    <div className="wide">
      <h1>Find jobs</h1>
      <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", margin: ".3rem 0 .8rem" }}>
        <a className="bt gold sm" href="/jobs/new">Post a job</a>
        <a className="bt ghost sm" href="/jobs/mine">Jobs I posted</a>
        <a className="bt ghost sm" href="/applications">My applications</a>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); run(); }} className="card">
        <div className="sbox" style={{ maxWidth: "none", boxShadow: "none", border: "1px solid #d9d4c7" }}>
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Driver, accountant, cleaner" aria-label="What job are you looking for?" />
          {canVoice && <button type="button" className={`ib ${listening ? "live" : ""}`} onClick={speak} disabled={listening} aria-label="Search by voice"><Icon name="mic" /></button>}
        </div>
        <div className="fgrid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(10rem,1fr))", margin: ".5rem 0" }}>
          <label>City or state<input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Abuja" /></label>
          <label>Type of work
            <select value={type} onChange={(e) => setType(e.target.value)}><option value="">Any</option>{JOB_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        <button className="bt">Search jobs</button>
      </form>
      <p role="status">{note}</p>
      {rows === null && <div className="skel" style={{ height: 100 }} />}
      {rows?.length === 0 && <div className="empty"><h2>No open jobs match</h2><p>Try other words or a wider area. Or switch your CV on so employers find you.</p><a className="bt" href="/cvcard">Put my CV on the feed</a></div>}
      <div className="fgrid">
        {rows?.map((j) => (
          <article className="fcard" key={j.id}>
            <a className="fmain" href={`/jobs/${j.id}`}>
              <span className="kind job">{typeLabel(j.type)}</span>
              <h3 className="ftitle">{j.title}</h3>
              <p className="fsub">{j.company_name}<VerifiedBadge on={j.company_verified} /></p>
              <p className="ftext">{j.description}</p>
              <div className="fmeta">{[j.city, j.state].filter(Boolean).join(", ") && <span>{[j.city, j.state].filter(Boolean).join(", ")}</span>}{j.pay && <span><b>{j.pay}</b></span>}</div>
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}
