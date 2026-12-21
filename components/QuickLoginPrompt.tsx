"use client";
import { useEffect, useState } from "react";
import { ASK, rememberCurrent } from "../lib/accounts";
import { BIO_FLAG, UNLOCKED, biometricAvailable, biometricVerify, isNative } from "../lib/native";

/** Right after signing in: one question, "open Officials in one tap next time?" */
export default function QuickLoginPrompt() {
  const [show, setShow] = useState(false);
  const [native, setNative] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    let ask = false;
    try { ask = localStorage.getItem(ASK) === "1" && !!localStorage.getItem("token"); } catch { /* storage blocked */ }
    if (!ask) return;
    const t = setTimeout(async () => {
      if (isNative()) { try { setNative(await biometricAvailable()); } catch { setNative(false); } }
      setShow(true);
    }, 1200);
    return () => clearTimeout(t);
  }, []);
  function close() { try { localStorage.removeItem(ASK); } catch { /* storage blocked */ } setShow(false); }
  async function turnOn() {
    await rememberCurrent();
    if (native && (await biometricVerify("Turn on unlock with fingerprint or face"))) {
      try { localStorage.setItem(BIO_FLAG, "1"); sessionStorage.setItem(UNLOCKED, "1"); } catch { /* storage blocked */ }
    } else if (native) { setNote("Unlock was not turned on. You can do it later on your account page."); return; }
    close();
  }
  if (!show) return null;
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Quick start">
      <div className="sheet-in">
        <h2 style={{ margin: 0 }}>Quick start</h2>
        <p style={{ margin: ".5rem 0" }}>Open Officials in one tap next time{native ? ", unlocked with your fingerprint, face or screen lock" : ""}. This account will be remembered on this device only, and you can switch between accounts at any time from the top bar.</p>
        {note && <p role="alert" className="muted">{note}</p>}
        <div style={{ display: "flex", gap: ".5rem", marginTop: ".8rem" }}>
          <button type="button" className="bt" onClick={turnOn}>Turn on quick start</button>
          <button type="button" className="bt ghost" onClick={close}>Not now</button>
        </div>
      </div>
    </div>
  );
}
