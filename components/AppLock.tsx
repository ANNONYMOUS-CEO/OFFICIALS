"use client";
import { useEffect, useRef, useState } from "react";
import { BIO_FLAG, HIDDEN_AT, UNLOCKED, biometricEnabled, biometricVerify, isNative } from "../lib/native";
import { logout } from "../lib/session";

const RELOCK_AFTER_MS = 60_000;

/** Covers the app until the owner passes fingerprint, face or screen lock. Phone apps only. */
export default function AppLock() {
  const [locked, setLocked] = useState(false);
  const [message, setMessage] = useState("");
  const busy = useRef(false);

  async function unlock() {
    if (busy.current) return;
    busy.current = true; setMessage("");
    const ok = await biometricVerify("Unlock Officials");
    busy.current = false;
    if (ok) {
      try { sessionStorage.setItem(UNLOCKED, "1"); } catch { /* storage blocked */ }
      document.documentElement.classList.remove("locked");
      setLocked(false);
    } else setMessage("We could not confirm it is you. Try again.");
  }
  function lock() {
    try { sessionStorage.removeItem(UNLOCKED); } catch { /* storage blocked */ }
    document.documentElement.classList.add("locked");
    setLocked(true);
    unlock();
  }

  useEffect(() => {
    if (!isNative() || !biometricEnabled()) return;
    let open = false;
    try { open = sessionStorage.getItem(UNLOCKED) === "1"; } catch { /* storage blocked */ }
    if (!open) { setLocked(true); unlock(); }
    let remove: (() => void) | undefined;
    let gone = false;
    import("@capacitor/app").then(({ App }) =>
      App.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) { try { sessionStorage.setItem(HIDDEN_AT, String(Date.now())); } catch { /* storage blocked */ } return; }
        let t = 0;
        try { t = Number(sessionStorage.getItem(HIDDEN_AT) || 0); } catch { /* storage blocked */ }
        if (t && Date.now() - t > RELOCK_AFTER_MS && localStorage.getItem(BIO_FLAG) === "1") lock();
      })
    ).then((h) => { if (gone) h.remove(); else remove = () => h.remove(); }).catch(() => { /* plugin missing */ });
    return () => { gone = true; remove?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!locked) return null;
  return (
    <div className="lock-screen" role="dialog" aria-label="Officials is locked">
      <h1>Officials is locked</h1>
      <p>Use your fingerprint, face or screen lock to open it.</p>
      <button type="button" onClick={unlock}>Unlock</button>
      <p role="alert">{message}</p>
      <button type="button" className="link" style={{ color: "#fff" }} onClick={logout}>Log out instead</button>
    </div>
  );
}
