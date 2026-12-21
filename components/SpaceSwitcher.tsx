"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { KIND_ICON, clearSpaceState, activeSpaceId, announceSpace, homeOf, loadSpaces, rememberUnlock, setActiveSpaceId, shownName, spaceTokens, youAs, type Space } from "../lib/spaces";
import Icon from "./Icon";
import { forgetAccount, rememberCurrent, remembered, switchTo, type Remembered } from "../lib/accounts";

export default function SpaceSwitcher({ onClose }: { onClose: () => void }) {
  const [spaces, setSpaces] = useState<Space[] | null>(null);
  const [asking, setAsking] = useState<Space | null>(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const current = activeSpaceId();
  const [others, setOthers] = useState<Remembered[]>([]);
  const [me, setMe] = useState("");
  useEffect(() => { setOthers(remembered()); api("/me").then((m) => setMe(m.username)).catch(() => {}); }, []);
  async function swap(a: Remembered) { setErr(""); if (await switchTo(a)) { location.href = "/feed"; } else { setOthers(remembered()); setErr("That saved sign-in has run out. Sign in again."); } }
  useEffect(() => { loadSpaces(true).then(setSpaces).catch(() => setErr("Could not load your accounts. Check your connection.")); }, []);

  function enter(s: Space) {
    setActiveSpaceId(s.id);
    announceSpace();
    onClose();
    location.href = homeOf(s);
  }
  function choose(s: Space) {
    setErr("");
    if (s.pin_required && !s.has_pin) { onClose(); location.href = "/spaces"; return; }   // the company needs a PIN first
    if (s.has_pin && !spaceTokens()[s.id]) { setAsking(s); setPin(""); return; }
    enter(s);
  }
  async function unlock() {
    if (!asking) return;
    try {
      const r = await api(`/spaces/${encodeURIComponent(asking.id)}/unlock`, "POST", { pin });
      if (r.space_token) rememberUnlock(asking.id, r.space_token);
      enter(asking);
    } catch (e: any) { setErr(e.message); setPin(""); }
  }
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Switch account" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet-in">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Switch account</h2>
          <button type="button" className="ib" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p className="muted" style={{ margin: ".3rem 0 .8rem" }}>One login. Each account has its own screens, details and optional PIN.</p>
        {err && <p className="err" role="alert">{err}</p>}
        {!spaces && !err && <div className="skel" style={{ height: 120 }} />}
        {asking ? (
          <div>
            <p><b>{shownName(asking)}</b> is protected. Enter its PIN.</p>
            <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" type="password"
              autoComplete="off" autoFocus placeholder="PIN" aria-label="PIN" onKeyDown={(e) => e.key === "Enter" && pin.length >= 4 && unlock()} />
            <div style={{ display: "flex", gap: ".5rem", marginTop: ".8rem" }}>
              <button type="button" className="bt" disabled={pin.length < 4} onClick={unlock}>Open</button>
              <button type="button" className="bt ghost" onClick={() => { setAsking(null); setErr(""); }}>Back</button>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: ".5rem" }}>
            {spaces?.map((s) => (
              <button type="button" key={s.id} className="tl" style={{ textAlign: "left", flexDirection: "row", alignItems: "center", display: "flex", gap: ".8rem", border: s.id === current ? "2px solid var(--seal)" : undefined }}
                onClick={() => choose(s)} aria-current={s.id === current}>
                <span className="ico"><Icon name={KIND_ICON[s.kind]} /></span>
                <span style={{ flex: 1 }}><b>{shownName(s)}</b><br /><span>{[s.sub, youAs(s)].filter(Boolean).join(" · ")}{s.has_pin ? " · PIN" : ""}{s.pin_required && !s.has_pin ? " · set a PIN" : ""}</span></span>
                {s.id === current && <Icon name="check" />}
              </button>
            ))}
            <a className="bt ghost" href="/spaces" onClick={onClose} style={{ marginTop: ".4rem" }}>Manage my accounts</a>
            {others.filter((a) => a.u !== me).length > 0 && (<>
              <p className="muted" style={{ margin: ".8rem 0 0", fontWeight: 600 }}>Other logins on this device</p>
              {others.filter((a) => a.u !== me).map((a) => (
                <div key={a.u} style={{ display: "flex", gap: ".4rem" }}>
                  <button type="button" className="tl" style={{ flex: 1, textAlign: "left", display: "flex", gap: ".8rem", alignItems: "center" }} onClick={() => swap(a)}>
                    <span className="ico"><Icon name="user" /></span><span style={{ flex: 1 }}><b>{a.n}</b><br /><span>@{a.u}</span></span>
                  </button>
                  <button type="button" className="ib" aria-label={"Forget " + a.n} onClick={() => { forgetAccount(a.u); setOthers(remembered()); }}><Icon name="close" /></button>
                </div>))}
            </>)}
            <button type="button" className="bt ghost" style={{ margin: 0 }} onClick={async () => { await rememberCurrent(); try { localStorage.removeItem("token"); } catch { /* storage blocked */ } clearSpaceState(); location.href = "/login"; }}>Add another login</button>
          </div>
        )}
      </div>
    </div>
  );
}
