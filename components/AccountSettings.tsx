"use client";
import { useEffect, useState } from "react";
import { BIO_FLAG, UNLOCKED, biometricAvailable, biometricEnabled, biometricVerify, isNative } from "../lib/native";
import { logout } from "../lib/session";

export default function AccountSettings() {
  const [native, setNative] = useState(false);
  const [available, setAvailable] = useState(false);
  const [on, setOn] = useState(false);
  const [note, setNote] = useState("");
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
    } catch { setNote("This phone would not save the setting."); return; }
    setOn(!on); setNote(on ? "Unlock turned off." : "Unlock turned on. Officials will ask for it when you open the app.");
  }
  return (
    <>
      <h2>Account</h2>
      {native && (available
        ? <p><button type="button" onClick={toggle}>{on ? "Turn off unlock with fingerprint or face" : "Turn on unlock with fingerprint or face"}</button></p>
        : <p className="muted">To lock Officials, set up a fingerprint, face or screen lock in your phone settings.</p>)}
      <p role="status">{note}</p>
      <p><button type="button" className="link" onClick={logout}>Log out</button></p>
    </>
  );
}
