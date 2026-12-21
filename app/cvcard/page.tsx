"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { fileToDataUrl } from "../../lib/img";
import { useWhere } from "../../lib/where";
import WhereBar from "../../components/WhereBar";

const readPdf = (f: File) => new Promise<string>((res, rej) => { if (f.type !== "application/pdf") return rej(new Error("Choose a PDF file")); if (f.size > 1_000_000) return rej(new Error("The PDF is bigger than 1 MB. Make it smaller and try again")); const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read that file")); r.readAsDataURL(f); });

export default function CvCard() {
  const w = useWhere();
  const [c, setC] = useState<any>(null); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const load = () => api("/me/cvcard").then(setC).catch(() => (location.href = "/login?next=/cvcard"));
  useEffect(() => { try { if (!localStorage.getItem("token")) { location.replace("/login?next=/cvcard"); return; } } catch { /* blocked */ } load(); }, []);
  async function flip() { setErr(""); setOk(""); try { const r = await api("/me/cvcard", "PUT", { on: !c.on }); setC({ ...c, on: r.on }); setOk(r.on ? "Your CV is now on the feed" : "Your CV is hidden from the feed"); } catch (e) { setErr((e as Error).message); } }
  async function upload(kind: "jpg" | "pdf", f?: File) {
    if (!f) return; setErr(""); setOk("");
    try { const data = kind === "jpg" ? await fileToDataUrl(f, 1400) : await readPdf(f); const r = await api("/me/cv-files", "PUT", { [kind]: data }); setC({ ...c, ...r }); setOk(`${kind.toUpperCase()} CV saved`); }
    catch (e) { setErr((e as Error).message); }
  }
  async function drop(kind: "jpg" | "pdf") { try { const r = await api("/me/cv-files", "PUT", { [kind]: "" }); setC({ ...c, ...r }); } catch (e) { setErr((e as Error).message); } }
  if (!c) return <div className="wide"><div className="skel" style={{ height: 160 }} /></div>;
  return (
    <div className="wide">
      <h1>My CV on the feed</h1>
      <p className="muted">Employers browse CVs on the first page. Switch yours on and they can open it, download it and call you. Switch it off any time.</p>
      {err && <p className="err" role="alert">{err}</p>}{ok && <p className="badge" role="status">{ok}</p>}
      <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>{c.on ? "Your CV is ON" : "Your CV is OFF"}</h2>
        <p>{c.on ? "People can find you in “Find talent”." : "Nobody can see your CV on the feed."}</p>
        <button type="button" className={c.on ? "bt ghost" : "bt"} onClick={flip}>{c.on ? "Switch my CV off" : "Switch my CV on"}</button>
        {c.on && <> <a className="bt ghost" href="/cv/_me" onClick={async (e) => { e.preventDefault(); const me = await api("/me"); location.href = `/cv/${me.username}`; }}>See how others see it</a></>}
      </div>
      <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>1. Fill in your CV</h2>
        <p>Jobs and schools come from your CV page. Your name, headline and skills come from your profile. A simple PDF is made for you automatically.</p>
        <a className="bt ghost" href="/cv">Edit my CV</a> <a className="bt ghost" href="/profile">Edit my profile</a>
      </div>
      <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>2. CV picture and documents</h2>
        <p>Your CV as a picture is the big picture on your feed card. Add certificates and letters too. They show as slides that people can zoom.</p>
        <a className="bt" href="/documents">Add or manage my documents</a>
      </div>
      <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>Your own designed CV (optional download)</h2>
        <p>Made your CV in Studio or Word? Upload it as a PDF (up to 1 MB) and/or a picture (JPG). People can then download exactly that.</p>
        <label>PDF CV {c.has_pdf && <span className="badge">uploaded</span>}<input type="file" accept="application/pdf" onChange={(e) => upload("pdf", e.target.files?.[0])} /></label>
        {c.has_pdf && <button type="button" className="link" onClick={() => drop("pdf")}>Remove the PDF</button>}
        <label>JPG CV {c.has_jpg && <span className="badge">uploaded</span>}<input type="file" accept="image/*" onChange={(e) => upload("jpg", e.target.files?.[0])} /></label>
        {c.has_jpg && <button type="button" className="link" onClick={() => drop("jpg")}>Remove the picture</button>}
      </div>
      <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>3. Your base address</h2>
        <p>So people can see how close you are. Only your city is shown, never your street.</p>
        <WhereBar w={w} />
        {c.base && <p className="muted">Saved: {c.base.city}, {c.base.state}</p>}
      </div>
      <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>Who looked at your CV</h2>
        <p>{c.events_30d} view or download{c.events_30d === 1 ? "" : "s"} in the last 30 days. You are told each time, with the person's profile, the time and the area they were in.</p>
        <a className="bt" href="/cvviews">See who looked</a>
      </div>
    </div>
  );
}
