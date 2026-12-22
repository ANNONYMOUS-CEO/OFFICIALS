"use client";
import VoiceBar from "../../components/VoiceBar";
import GetVerified from "../../components/GetVerified";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { squarePhoto } from "../../lib/photo";
import AccountSettings from "../../components/AccountSettings";
import VerifyBanner from "../../components/VerifyBanner";

const FIELDS = ["full_name", "headline", "bio", "skills", "location", "phone", "whatsapp", "website", "instagram", "facebook", "tiktok", "linkedin", "x"];
const HINT: Record<string, string> = { whatsapp: "WhatsApp number with country code, e.g. 2348012345678", instagram: "Your handle only, no @", facebook: "Your page name only", tiktok: "Your handle only, no @", linkedin: "The last part of your LinkedIn link", x: "Your handle only, no @" };

export default function ProfilePage() {
  const [me, setMe] = useState<any>(null);
  const [note, setNote] = useState("");
  useEffect(() => { api("/me").then(setMe).catch(() => (location.href = "/")); }, []);
  if (!me) return <p>Loading your profile</p>;
  const p = me.profile;
  const set = (k: string, v: unknown) => setMe({ ...me, profile: { ...p, [k]: v } });
  async function pickPhoto(file?: File) {
    if (!file) return;
    try {
      const data = await squarePhoto(file);
      await api("/me/photo", "PUT", { data });
      setMe({ ...me, photo: data });
      setNote("Photo saved");
    } catch (err) { setNote((err as Error).message); }
  }
  async function removePhoto() {
    await api("/me/photo", "DELETE");
    setMe({ ...me, photo: null });
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/me", "PUT", { ...p, website: p.website || null });
      setNote("Saved");
    } catch (err) { setNote((err as Error).message); }
  }
  return (
    <>
    <form onSubmit={save}>
      <h1>Your profile</h1>
      <VerifyBanner me={me} />
      <nav><a href="/cv">CV</a><a href="/letters">Letters</a><a href="/photo">Photo studio</a><a href="/business">My business pages</a><a href="/studio">Studio</a><a href="/company">Company</a><a href="/signature">Signature</a><a href="/jobs">Jobs</a><a href="/applications">My applications</a><a href="/find">Find services</a></nav>
      <div>
        {me.photo && <img src={me.photo} alt="Your profile photo" width={120} height={120} style={{ borderRadius: "50%", objectFit: "cover" }} />}
        <label>Choose a photo<input type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])} /></label>
        <label>Take a photo<input type="file" accept="image/*" capture="user" onChange={(e) => pickPhoto(e.target.files?.[0])} /></label>
        {me.photo && <button type="button" className="link" onClick={removePhoto}>Remove photo</button>}
      </div>
      {FIELDS.map((f) => (
        <label key={f}>{f.replace("_", " ")}{HINT[f] && <small className="muted" style={{ display: "block", fontWeight: 400 }}>{HINT[f]}</small>}
          {f === "bio"
            ? <><textarea rows={4} value={p[f] || ""} onChange={(e) => set(f, e.target.value)} /><VoiceBar value={p[f] || ""} onChange={(v) => { set(f, v); }} showResult={false} /></>
            : <input value={p[f] || ""} onChange={(e) => set(f, e.target.value)} />}
        </label>
      ))}
      {["listed", "show_phone", "show_location"].map((f) => (
        <label key={f}><input type="checkbox" checked={!!p[f]} onChange={(e) => set(f, e.target.checked)} />{({ listed: "Show me in the public feed so people can find and hire me", show_phone: "Show my phone and WhatsApp number on my public page", show_location: "Show my location on my public page" } as Record<string, string>)[f]}</label>
      ))}
      <button>Save profile</button>
      <p role="status">{note}</p>
      <a href={`/u/${me.username}`}>View my public page and QR code</a>
      <AccountSettings />
    </form>
    <GetVerified kind="u" refId="" verified={!!me.verified} />
    </>
  );
}
