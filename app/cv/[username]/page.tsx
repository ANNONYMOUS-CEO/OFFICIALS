"use client";
import BackLink from "../../../components/BackLink";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "../../../lib/api";
import { useWhere } from "../../../lib/where";
import { buildCv, saveDataUrl } from "../../../lib/cvpdf";
import MessageBox from "../../../components/MessageBox";
import Lightbox from "../../../components/Lightbox";
import DocStrip from "../../../components/DocStrip";
import ReportButton from "../../../components/ReportButton";
import VerifiedBadge from "../../../components/VerifiedBadge";
import Icon from "../../../components/Icon";

export default function CvView() {
  const params = useParams() as { username: string };
  const u = params.username; const w = useWhere();
  const [face, setFace] = useState(false);
  const [cv, setCv] = useState<any>(null); const [err, setErr] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null); const opened = useRef(false);
  useEffect(() => { try { setSignedIn(!!localStorage.getItem("token")); } catch { setSignedIn(false); } }, []);
  // Wait for the location to be read first, so the owner is told the right area.
  useEffect(() => {
    if (!signedIn || !w.ready || opened.current) return; opened.current = true;
    api(`/cv/${u}/open`, "POST", seen()).then(setCv).catch((e) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, w.ready, u]);
  function seen() { const p = w.point; return { place: p ? w.label.replace(/^Near /, "") : "", lat: p?.lat ?? null, lng: p?.lng ?? null }; }

  async function download(kind: "pdf" | "jpg" | "generated") {
    setBusy(true); setNote("");
    try {
      const r = await api(`/cv/${u}/download`, "POST", { kind, ...seen() });
      if (kind === "generated") { const d = await buildCv({ ...cv, email: undefined, location: cv.location || (cv.base ? `${cv.base.city}, ${cv.base.state}` : null) }); d.save(`${cv.name.replace(/[^A-Za-z0-9 ]/g, "").trim() || "CV"} - CV.pdf`); }
      else if (r.file?.startsWith("http")) window.open(r.file, "_blank", "noopener");
      else if (r.file) saveDataUrl(r.file, `${cv.name.replace(/[^A-Za-z0-9 ]/g, "").trim() || "CV"} - CV.${kind}`);
    } catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  }
  if (signedIn === false) return <div className="wide"><div className="card"><h1>Sign in to view this CV</h1><p>To protect the people on Officials, CVs can only be opened by signed-in users. The owner is told who looked.</p><a className="bt" href={`/login?next=/cv/${u}`}>Sign in</a> <a className="bt ghost" href="/register">Create free account</a></div></div>;
  if (err) return <div className="wide"><p className="err" role="alert">{err}</p><a href="/">Back to the feed</a></div>;
  if (!cv) return <div className="wide"><div className="skel" style={{ height: 240 }} /></div>;
  const place = [cv.location, cv.base && `${cv.base.city}, ${cv.base.state}`].find(Boolean);
  return (
    <div className="wide">
      {face && cv.photo && <Lightbox slides={[{ src: cv.photo.startsWith("http") ? cv.photo : (process.env.NEXT_PUBLIC_API_URL || "") + cv.photo, label: cv.name }]} onClose={() => setFace(false)} />}
      <p style={{ margin: 0 }}><BackLink href="/">← Back to the feed</BackLink></p>
      <div className="card" style={{ marginTop: ".6rem" }}>
        <div className="sellerbox">
          {cv.photo ? <button type="button" className="pavatar" onClick={() => setFace(true)} aria-label="Enlarge picture"><img src={cv.photo.startsWith("http") ? cv.photo : process.env.NEXT_PUBLIC_API_URL + cv.photo} alt="" width={84} height={84} style={{ borderRadius: "50%", objectFit: "cover" }} /></button> : null}
          <div><h1 style={{ margin: 0 }}>{cv.name}<VerifiedBadge on={cv.verified} /></h1><p style={{ margin: ".2rem 0" }}><b>{cv.headline}</b></p>{place && <p className="muted" style={{ margin: 0 }}><Icon name="pin" /> {place}</p>}</div>
        </div>
        {!cv.mine && <p className="muted" style={{ fontSize: ".85rem" }} role="note">The owner is told that you opened or downloaded this CV: your name, profile, the time and your area{seen().place ? ` (${seen().place})` : " (not shared, because your location is off)"}.</p>}
        <DocStrip username={u} />
        {cv.mine && <p className="badge">This is how others see your CV. <a href="/cvcard">Manage it</a></p>}
        <div className="links">
          <button type="button" className="bt" disabled={busy} onClick={() => download(cv.has_pdf ? "pdf" : "generated")}><Icon name="doc" />Download CV (PDF)</button>
          {cv.has_jpg && <button type="button" className="bt ghost" disabled={busy} onClick={() => download("jpg")}><Icon name="camera" />Download CV (JPG)</button>}
          {cv.phone && <a className="bt gold" href={`tel:${cv.phone}`} onClick={() => { api(`/cv/${u}/download`, "POST", { kind: "call", ...seen() }).catch(() => {}); }}><Icon name="chat" />Call {cv.phone}</a>}
        </div>
        {note && <p className="err" role="alert">{note}</p>}
      </div>

      <div className="cvpaper" style={{ marginTop: "1rem" }}>
        {cv.bio && <><h2>Profile</h2><p style={{ whiteSpace: "pre-wrap" }}>{cv.bio}</p></>}
        {cv.skills && <><h2>Skills</h2><div className="tags">{cv.skills.split(",").map((s: string) => s.trim()).filter(Boolean).map((s: string) => <span className="tag" key={s}>{s}</span>)}</div></>}
        <h2>Work experience</h2>
        {cv.experience.length === 0 && <p className="muted">No jobs listed.</p>}
        {cv.experience.map((j: any, i: number) => <div key={i} style={{ marginBottom: ".8rem" }}><b>{[j.role, j.company].filter(Boolean).join(", ")}</b><div className="muted">{j.period}</div>{j.details && <p style={{ margin: ".2rem 0" }}>{j.details}</p>}</div>)}
        <h2>Education</h2>
        {cv.education.length === 0 && <p className="muted">No schools listed.</p>}
        {cv.education.map((s: any, i: number) => <div key={i} style={{ marginBottom: ".6rem" }}><b>{[s.qualification, s.school].filter(Boolean).join(", ")}</b><div className="muted">{s.period}</div></div>)}
      </div>

      {!cv.mine && <div className="card" style={{ marginTop: "1rem" }}><h2 style={{ marginTop: 0 }}>Contact {cv.name.split(" ")[0]}</h2><MessageBox path="/conversations" extra={{ username: u }} label="Send a message" /><p><a href={`/u/${u}`}>See full profile</a></p><ReportButton kind="u" id={u} label="Report this person" /></div>}
    </div>
  );
}
