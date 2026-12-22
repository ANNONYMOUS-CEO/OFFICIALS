"use client";
import { useEffect, useState } from "react";
import { BIO_FLAG, UNLOCKED, biometricAvailable, biometricEnabled, biometricVerify, isNative } from "../lib/native";
import { logout } from "../lib/session";
import { api } from "../lib/api";

export default function AccountSettings() {
  const [native, setNative] = useState(false);
  const [available, setAvailable] = useState(false);
  const [on, setOn] = useState(false);
  const [note, setNote] = useState("");
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwNote, setPwNote] = useState("");
  useEffect(() => {
    if (!isNative()) return;
    setNative(true); setOn(biometricEnabled());
    biometricAvailable().then(setAvailable).catch(() => setAvailable(false));
  }, []);

  async function toggle() {
    const ok = await biometricVerify(on ? "Turn off the unlock" : "Turn on unlock with fingerprint or face");
    if (!ok) { setNote("We could not confirm it is you."); return; }
    try {
      if (on) localStorage.removeItem(BIO_FLAG); else { localStorage.setItem(BIO_FLAG, "1"); sessionStorage.setItem(UNLOCKED, "1"); }
    } catch { setNote("This device would not save the setting."); return; }
    setOn(!on); setNote(on ? "Unlock turned off." : "Unlock turned on. Officials will ask for it when you open the app.");
  }
  const [del, setDel] = useState({ open: false, pw: "", note: "", busy: false });
  async function deleteAccount() {
    setDel((d) => ({ ...d, busy: true, note: "" }));
    try {
      await api("/me", "DELETE", { password: del.pw });
      try { localStorage.removeItem("token"); } catch { /* storage blocked */ }
      location.href = "/";
    } catch (err) { setDel((d) => ({ ...d, busy: false, note: (err as Error).message })); }
  }
  async function changePassword() {
    setPwNote("");
    try {
      const r = await api("/me/password", "PUT", { current: pw.current, password: pw.next });
      localStorage.setItem("token", r.token);
      setPw({ current: "", next: "" });
      setPwNote("Password changed. Other devices need to sign in again.");
    } catch (err) { setPwNote((err as Error).message); }
  }
  return (
    <>
      <h2>Account</h2>
      {native && (available
        ? <p><button type="button" onClick={toggle}>{on ? "Turn off unlock with fingerprint or face" : "Turn on unlock with fingerprint or face"}</button></p>
        : <p className="muted">To lock Officials, set up a fingerprint, face or screen lock in your device settings.</p>)}
      <p role="status">{note}</p>
      <h3>Change password</h3>
      <label>Current password<input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
      <label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
      <button type="button" onClick={changePassword} disabled={!pw.current || pw.next.length < 8}>Change password</button>
      <p role="status">{pwNote}</p>
      <p><button type="button" className="link" onClick={logout}>Log out</button></p>
      <h3>Delete my account</h3>
      {!del.open
        ? <p><button type="button" className="link" onClick={() => setDel({ ...del, open: true })}>Delete my account</button></p>
        : (
          <div className="card">
            <p><strong>This cannot be undone.</strong> It removes your profile, photo, business pages, any company you own with its jobs and letters, your reviews, saved items, messages and alerts.</p>
            <label>Type your password to confirm<input type="password" autoComplete="current-password" maxLength={72} value={del.pw} onChange={(e) => setDel({ ...del, pw: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} /></label>
            <button type="button" onClick={deleteAccount} disabled={!del.pw || del.busy}>{del.busy ? "Deleting" : "Delete everything"}</button>{" "}
            <button type="button" className="link" onClick={() => setDel({ open: false, pw: "", note: "", busy: false })}>Keep my account</button>
            <p role="alert">{del.note}</p>
          </div>
        )}
    </>
  );
}
