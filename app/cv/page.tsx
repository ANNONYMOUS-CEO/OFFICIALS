"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

const blankJob = { role: "", company: "", period: "", details: "" };
const blankSchool = { school: "", qualification: "", period: "" };

export default function CVPage() {
  const [cv, setCv] = useState<any>(null);
  const [profile, setProfile] = useState<any>({});
  const [photo, setPhoto] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    api("/me/cv").then((d) => { setCv(d.cv); setProfile(d.profile); setPhoto(d.photo || ""); }).catch(() => (location.href = "/"));
  }, []);
  if (!cv) return <p>Loading your CV</p>;
  const change = (list: string, i: number, k: string, v: string) =>
    setCv({ ...cv, [list]: cv[list].map((x: any, n: number) => (n === i ? { ...x, [k]: v } : x)) });
  const add = (list: string, blank: object) => setCv({ ...cv, [list]: [...cv[list], blank] });
  const remove = (list: string, i: number) => setCv({ ...cv, [list]: cv[list].filter((_: any, n: number) => n !== i) });
  async function save() {
    try { await api("/me/cv", "PUT", cv); setNote("Saved"); }
    catch (e) { setNote((e as Error).message); }
  }
  return (
    <>
      <div className="noprint">
        <h1>Your CV</h1>
        <nav><a href="/profile">Profile</a><a href="/letters">Letters</a></nav>
        <h2>Work experience</h2>
        {cv.experience.map((j: any, i: number) => (
          <div className="row" key={i}>
            {Object.keys(blankJob).map((k) => (
              <label key={k}>{k}<input value={j[k]} onChange={(e) => change("experience", i, k, e.target.value)} /></label>
            ))}
            <button className="link" onClick={() => remove("experience", i)}>Remove this job</button>
          </div>
        ))}
        <button onClick={() => add("experience", blankJob)}>Add a job</button>
        <h2>Education</h2>
        {cv.education.map((s: any, i: number) => (
          <div className="row" key={i}>
            {Object.keys(blankSchool).map((k) => (
              <label key={k}>{k}<input value={s[k]} onChange={(e) => change("education", i, k, e.target.value)} /></label>
            ))}
            <button className="link" onClick={() => remove("education", i)}>Remove this school</button>
          </div>
        ))}
        <button onClick={() => add("education", blankSchool)}>Add a school</button>
        <p><button onClick={save}>Save CV</button> <button onClick={() => window.print()}>Print or save as PDF</button></p>
        <p role="status">{note}</p>
        <h2>Preview</h2>
      </div>
      <div className="paper" style={{ whiteSpace: "normal" }}>
        {photo && <img src={photo} alt="" width={96} height={96} style={{ borderRadius: "50%", objectFit: "cover", float: "right" }} />}
        <h1>{profile.full_name || "Your name"}</h1>
        <p>{[profile.headline, profile.phone, profile.location, profile.website].filter(Boolean).join(" | ")}</p>
        {profile.bio && <p>{profile.bio}</p>}
        {profile.skills && <p><strong>Skills:</strong> {profile.skills}</p>}
        {cv.experience.length > 0 && <h2>Work experience</h2>}
        {cv.experience.map((j: any, i: number) => (
          <p key={i}><strong>{j.role}</strong>, {j.company} ({j.period})<br />{j.details}</p>
        ))}
        {cv.education.length > 0 && <h2>Education</h2>}
        {cv.education.map((s: any, i: number) => (
          <p key={i}><strong>{s.qualification}</strong>, {s.school} ({s.period})</p>
        ))}
      </div>
    </>
  );
}
