"use client";
import { utc } from "../../lib/time";
import VoiceBar from "../../components/VoiceBar";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import Icon from "../../components/Icon";
import { KIND_ICON, dropSpaceCache, loadSpaces, announceSpace, shownName, youAs, type Space } from "../../lib/spaces";

type Log = { action: string; space: string; at: string };
const ACTION: Record<string, string> = { pin_set: "PIN set", pin_removed: "PIN removed", unlocked: "Opened with PIN", unlock_failed: "Wrong PIN tried", pin_policy_on: "Company PIN rule turned on", pin_policy_off: "Company PIN rule turned off" };

function Card({ s, refresh }: { s: Space; refresh: () => void }) {
  const [d, setD] = useState({ display_name: "", title: "", phone: "", email: "", bio: "", ...s.details });
  const [pin, setPin] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const set = (k: string, v: string) => setD((x) => ({ ...x, [k]: v }));
  async function run(fn: () => Promise<unknown>, done: string) {
    setMsg(""); setErr("");
    try { await fn(); setMsg(done); setPin(""); setPw(""); dropSpaceCache(); announceSpace(); refresh(); } catch (e: any) { setErr(e.message); }
  }
  const id = encodeURIComponent(s.id);
  return (
    <section className="card" style={{ marginTop: "1rem" }} aria-label={shownName(s)}>
      <div style={{ display: "flex", gap: ".7rem", alignItems: "center" }}>
        <span className="ico tl-ico" style={{ width: 42, height: 42, borderRadius: 13, background: "var(--seal-soft)", color: "var(--seal)", display: "grid", placeItems: "center" }}><Icon name={KIND_ICON[s.kind]} /></span>
        <div><h2 style={{ margin: 0 }}>{shownName(s)}</h2><span className="badge">{s.sub}</span>{youAs(s) && <span className="muted"> You appear as {youAs(s)}</span>}</div>
      </div>
      <h3>How you appear here</h3>
      <p className="muted" style={{ marginTop: 0 }}>{s.kind === "personal" ? "Shown on your own pages." : "Only people in this account see these details. Your personal profile stays unchanged."}</p>
      <div role="group" aria-label="Display details">
        <label>Name shown<input value={d.display_name} maxLength={80} onChange={(e) => set("display_name", e.target.value)} /></label>
        <label>Title or position<input value={d.title} maxLength={80} onChange={(e) => set("title", e.target.value)} /></label>
        <label>Phone<input value={d.phone} maxLength={30} onChange={(e) => set("phone", e.target.value)} /></label>
        <label>Email<input value={d.email} maxLength={120} onChange={(e) => set("email", e.target.value)} /></label>
        <label>Short bio<textarea rows={3} value={d.bio} maxLength={500} onChange={(e) => set("bio", e.target.value)} /><VoiceBar value={d.bio} onChange={(v) => { set("bio", v); }} showResult={false} /></label>
        <button type="button" className="bt" style={{ marginTop: ".8rem" }} onClick={() => run(() => api(`/spaces/${id}/details`, "PUT", d), "Saved")}>Save details</button>
      </div>
      {s.kind !== "personal" && !s.no_pin && (
        <>
          <h3>PIN</h3>
          <p className="muted" style={{ marginTop: 0 }}>
            {s.pin_required ? "Your company requires a PIN for this account." : "Ask for a 4 to 8 digit PIN when you open this account."}
            {s.has_pin ? " A PIN is set." : " No PIN is set."}
          </p>
          <div role="group" aria-label="PIN">
            <label>{s.has_pin ? "New PIN" : "PIN"}<input value={pin} type="password" inputMode="numeric" autoComplete="off" onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} /></label>
            <label>Your login password<input value={pw} type="password" autoComplete="current-password" onChange={(e) => setPw(e.target.value)} /></label>
            <div style={{ display: "flex", gap: ".5rem", marginTop: ".8rem", flexWrap: "wrap" }}>
              <button type="button" className="bt" disabled={pin.length < 4 || !pw} onClick={() => run(() => api(`/spaces/${id}/pin`, "PUT", { pin, password: pw }), "PIN saved")}>{s.has_pin ? "Change PIN" : "Set PIN"}</button>
              {s.has_pin && <button type="button" className="bt ghost" disabled={!pw} onClick={() => run(() => api(`/spaces/${id}/pin`, "DELETE", { password: pw }), "PIN removed")}>Remove PIN</button>}
            </div>
          </div>
        </>
      )}
      {s.kind === "company" && (
        <label style={{ display: "flex", alignItems: "center", marginTop: "1.2rem", textTransform: "none" }}>
          <input type="checkbox" defaultChecked={s.pin_required} onChange={(e) => run(() => api(`/companies/${s.company_id}/pin-policy`, "PUT", { require_pin: e.target.checked }), e.target.checked ? "All staff now need a PIN" : "PIN no longer required")} />
          Require a PIN from everyone in this company
        </label>
      )}
      {msg && <p className="badge" role="status" style={{ marginTop: ".8rem" }}>{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

export default function Spaces() {
  const [spaces, setSpaces] = useState<Space[] | null>(null);
  const [log, setLog] = useState<Log[]>([]);
  async function refresh() {
    try { setSpaces(await loadSpaces(true)); setLog(await api("/spaces/activity")); } catch { location.replace("/login?next=/spaces"); }
  }
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/spaces"); return; } } catch { /* storage blocked */ }
    refresh();
  }, []);
  if (!spaces) return <div className="wide"><div className="skel" style={{ height: 140 }} /></div>;
  return (
    <div className="wide">
      <h1>My accounts</h1>
      <p className="muted">One login opens all of these. Use <b>Switch account</b> at the top to move between them. Companies you join appear here automatically.</p>
      {spaces.map((s) => <Card key={s.id} s={s} refresh={refresh} />)}
      <section className="card" style={{ marginTop: "1rem" }}>
        <h2 style={{ marginTop: 0 }}>Recent security activity</h2>
        {log.length === 0 ? <p className="muted">Nothing yet.</p> : (
          <ul style={{ paddingLeft: "1.1rem" }}>{log.map((l, i) => <li key={i}>{ACTION[l.action] || l.action}, {utc(l.at).toLocaleString()}</li>)}</ul>
        )}
      </section>
    </div>
  );
}
