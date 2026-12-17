"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { rememberUnlock } from "../lib/spaces";
import Icon from "./Icon";

/** Opens by itself when the server says a PIN is needed for the account the person is working in. */
export default function PinPrompt() {
  const [ask, setAsk] = useState<{ space: string; message: string } | null>(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    const on = (e: Event) => setAsk((e as CustomEvent).detail);
    window.addEventListener("officials:pin", on);
    return () => window.removeEventListener("officials:pin", on);
  }, []);
  if (!ask) return null;
  const mustSet = /Set yours/.test(ask.message);
  async function unlock() {
    try {
      const r = await api(`/spaces/${encodeURIComponent(ask!.space)}/unlock`, "POST", { pin });
      if (r.space_token) rememberUnlock(ask!.space, r.space_token);
      location.reload();
    } catch (e: any) { setErr(e.message); setPin(""); }
  }
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="PIN needed">
      <div className="sheet-in">
        <h2 style={{ marginTop: 0 }}>{mustSet ? "Set a PIN first" : "Enter your PIN"}</h2>
        {mustSet ? (
          <>
            <p>{ask.message}</p>
            <a className="bt" href="/spaces">Set my PIN</a>
          </>
        ) : (
          <>
            <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" type="password"
              autoComplete="off" autoFocus placeholder="PIN" aria-label="PIN" onKeyDown={(e) => e.key === "Enter" && pin.length >= 4 && unlock()} />
            {err && <p className="err" role="alert">{err}</p>}
            <div style={{ display: "flex", gap: ".5rem", marginTop: ".8rem" }}>
              <button type="button" className="bt" disabled={pin.length < 4} onClick={unlock}>Open</button>
              <button type="button" className="bt ghost" onClick={() => setAsk(null)}><Icon name="close" className="" />Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
