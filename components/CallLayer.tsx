"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

type Phase = "idle" | "calling" | "ringing" | "connecting" | "live";
const END_WORDS: Record<string, string> = { declined: "Call declined", missed: "No answer", cancelled: "Call cancelled", ended: "Call ended" };

// Rings softly while a call comes in. Browsers may block sound until the person has touched the page; that is fine.
function startRinger() {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext; if (!Ctx) return () => {};
    const ctx = new Ctx(); const beep = () => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 440; g.gain.value = 0.08; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.5); };
    beep(); const t = setInterval(beep, 2200); return () => { clearInterval(t); try { if (ctx.state !== "closed") ctx.close().catch(() => {}); } catch { /* closed */ } };
  } catch { return () => {}; }
}

export default function CallLayer() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [info, setInfo] = useState<{ id: string; conv: string; kind: string; who: string }>({ id: "", conv: "", kind: "audio", who: "" });
  const [note, setNote] = useState(""); const [muted, setMuted] = useState(false); const [camOff, setCamOff] = useState(false); const [secs, setSecs] = useState(0);
  const pc = useRef<RTCPeerConnection | null>(null); const stream = useRef<MediaStream | null>(null);
  const callId = useRef(""); const iceIn = useRef(0); const pending = useRef<any[]>([]); const remoteSet = useRef(false); const gotAnswer = useRef(false);
  const poll = useRef<any>(null); const busy = useRef(false); const stopRing = useRef<() => void>(() => {});
  const remoteEl = useRef<HTMLVideoElement>(null); const localEl = useRef<HTMLVideoElement>(null);
  const phaseRef = useRef<Phase>("idle"); phaseRef.current = phase;

  const cleanup = useCallback((message = "") => {
    clearInterval(poll.current); poll.current = null; stopRing.current(); stopRing.current = () => {};
    try { pc.current?.close(); } catch { /* closed */ } pc.current = null;
    stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null;
    callId.current = ""; iceIn.current = 0; pending.current = []; remoteSet.current = false; gotAnswer.current = false; busy.current = false;
    setPhase("idle"); setMuted(false); setCamOff(false); setSecs(0); setNote(message);
    if (message) setTimeout(() => setNote((n) => (n === message ? "" : n)), 4000);
  }, []);

  async function makePc(kind: string) {
    const cfg = await api("/calls/config");
    const media = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === "video" });
    stream.current = media;
    const p = new RTCPeerConnection({ iceServers: Array.isArray(cfg?.ice_servers) ? cfg.ice_servers : [] });
    media.getTracks().forEach((t) => p.addTrack(t, media));
    p.ontrack = (e) => { if (remoteEl.current) { remoteEl.current.srcObject = e.streams[0]; remoteEl.current.play?.().catch(() => {}); } };
    p.onicecandidate = (e) => { if (e.candidate) { const c = e.candidate.toJSON(); if (callId.current) api(`/calls/${callId.current}/ice`, "POST", { candidate: c }).catch(() => {}); else pending.current.push(c); } };
    p.onconnectionstatechange = () => { if (p.connectionState === "connected") setPhase("live"); if (p.connectionState === "failed") { const id = callId.current; if (id) api(`/calls/${id}/end`, "POST").catch(() => {}); cleanup("The connection failed. Check your network and try again."); } };
    pc.current = p; if (localEl.current) localEl.current.srcObject = media;
    return p;
  }
  useEffect(() => { if (localEl.current && stream.current) localEl.current.srcObject = stream.current; }, [phase]);

  async function flushIce() { const id = callId.current; for (const c of pending.current.splice(0)) api(`/calls/${id}/ice`, "POST", { candidate: c }).catch(() => {}); }
  function watch() {
    clearInterval(poll.current);
    poll.current = setInterval(async () => {
      const id = callId.current; if (!id || !pc.current) return;
      try {
        const s = await api(`/calls/${id}?ice=${iceIn.current}`);
        if (!["ringing", "active"].includes(s.status)) { cleanup(END_WORDS[s.status] || "Call ended"); return; }
        if (s.caller && s.answer && !gotAnswer.current) { gotAnswer.current = true; await pc.current.setRemoteDescription({ type: "answer", sdp: s.answer }); remoteSet.current = true; setPhase((x) => (x === "calling" ? "connecting" : x)); }
        if (Array.isArray(s.ice) && remoteSet.current) { for (const c of s.ice) { try { await pc.current.addIceCandidate(c); } catch { /* late or bad candidate */ } } iceIn.current = s.ice_next; }
      } catch { /* network blip, try again next tick */ }
    }, 1500);
  }
  const fail = (e: unknown) => { const m = e instanceof Error ? e.message : "Could not start the call"; cleanup(/Permission|NotAllowed|NotFound/i.test(m) ? "Allow the microphone (and camera for video) to make calls." : m); };

  async function startCall(conv: string, kind: string, who = "") {
    if (busy.current || phaseRef.current !== "idle") return; busy.current = true; setNote("");
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") { cleanup("Calls are not supported on this device or browser."); return; }
    setInfo({ id: "", conv, kind, who }); setPhase("calling");
    try {
      const p = await makePc(kind); const offer = await p.createOffer(); await p.setLocalDescription(offer);
      const r = await api(`/conversations/${conv}/call`, "POST", { kind, sdp: offer.sdp });
      callId.current = r.id; setInfo((i) => ({ ...i, id: r.id })); await flushIce(); watch();
    } catch (e) { fail(e); }
  }
  async function accept() {
    if (phaseRef.current !== "ringing") return; stopRing.current(); setPhase("connecting");
    try {
      const id = info.id; callId.current = id; const s = await api(`/calls/${id}`);
      if (s.status !== "ringing") { cleanup("This call has ended"); return; }
      const p = await makePc(info.kind); await p.setRemoteDescription({ type: "offer", sdp: s.offer }); remoteSet.current = true;
      const ans = await p.createAnswer(); await p.setLocalDescription(ans);
      await api(`/calls/${id}/answer`, "POST", { sdp: ans.sdp }); await flushIce(); watch();
    } catch (e) { const id = callId.current; if (id) api(`/calls/${id}/decline`, "POST").catch(() => {}); fail(e); }
  }
  async function hangUp() {
    const id = callId.current || info.id; const was = phaseRef.current;
    try { if (id) await api(`/calls/${id}/${was === "ringing" ? "decline" : "end"}`, "POST"); } catch { /* already over */ }
    cleanup("");
  }

  useEffect(() => { const h = (e: any) => startCall(e.detail?.conv, e.detail?.kind || "audio", e.detail?.who || ""); window.addEventListener("officials:call", h); return () => window.removeEventListener("officials:call", h); /* eslint-disable-next-line */ }, []);
  // Look for an incoming call every few seconds while the app is open and nothing else is going on.
  useEffect(() => {
    const t = setInterval(async () => {
      try { if (document.hidden || phaseRef.current !== "idle" || busy.current || !localStorage.getItem("token")) return;
        const r = await api("/calls/incoming"); const c = r?.call; if (!c || phaseRef.current !== "idle") return;
        setInfo({ id: c.id, conv: c.conv, kind: c.kind, who: c.from }); setPhase("ringing"); stopRing.current = startRinger();
      } catch { /* offline or logged out */ }
    }, 4000);
    return () => clearInterval(t);
  }, []);
  // A ringing screen that nobody answers closes itself when the server says the call is over.
  useEffect(() => {
    if (phase !== "ringing") return; const id = info.id;
    const t = setInterval(async () => { try { const s = await api(`/calls/${id}`); if (s.status !== "ringing") cleanup(s.status === "missed" || s.status === "cancelled" ? "Missed call" : ""); } catch { /* ignore */ } }, 2500);
    return () => clearInterval(t);
  }, [phase, info.id, cleanup]);
  useEffect(() => { if (phase !== "live") return; const t = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(t); }, [phase]);
  useEffect(() => () => cleanup(), [cleanup]);

  const toggle = (kind: "audio" | "video") => { const tr = kind === "audio" ? stream.current?.getAudioTracks() : stream.current?.getVideoTracks(); if (!tr?.length) return; const on = !tr[0].enabled; tr.forEach((t) => (t.enabled = on)); kind === "audio" ? setMuted(!on) : setCamOff(!on); };
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  if (phase === "idle") return note ? <div role="status" style={{ position: "fixed", bottom: 80, left: 12, right: 12, zIndex: 90, background: "#1b2b26", color: "#fff", padding: ".7rem 1rem", borderRadius: 10, textAlign: "center" }}>{note}</div> : null;
  const video = info.kind === "video";
  const status = phase === "calling" ? "Calling…" : phase === "ringing" ? `Incoming ${video ? "video" : "voice"} call` : phase === "connecting" ? "Connecting…" : clock;
  return (
    <div role="dialog" aria-label="Call" style={{ position: "fixed", inset: 0, zIndex: 100, background: "#10201b", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "2rem 1rem" }}>
      <div style={{ textAlign: "center" }}><h2 style={{ margin: 0, color: "#fff" }}>{info.who || "Call"}</h2><p data-testid="call-status" style={{ margin: ".3rem 0", opacity: 0.8 }}>{status}</p></div>
      <div style={{ position: "relative", width: "100%", maxWidth: 520, flex: 1, margin: "1rem 0", display: video ? "block" : "none" }}>
        <video ref={remoteEl} autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12, background: "#000" }} />
        <video ref={localEl} autoPlay playsInline muted style={{ position: "absolute", right: 8, bottom: 8, width: 96, borderRadius: 8, background: "#222" }} />
      </div>
      {!video && <><audio ref={remoteEl as any} autoPlay /><video ref={localEl} muted playsInline style={{ display: "none" }} /></>}
      <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
        {phase === "ringing" ? (<>
          <button type="button" className="bt" style={{ background: "#2e9e6e" }} onClick={accept}>Answer</button>
          <button type="button" className="bt" style={{ background: "#b3392f" }} onClick={hangUp}>Decline</button></>) : (<>
          <button type="button" className="bt ghost" aria-pressed={muted} onClick={() => toggle("audio")} style={{ color: "#fff", borderColor: "#fff" }}>{muted ? "Unmute" : "Mute"}</button>
          {video && <button type="button" className="bt ghost" aria-pressed={camOff} onClick={() => toggle("video")} style={{ color: "#fff", borderColor: "#fff" }}>{camOff ? "Camera on" : "Camera off"}</button>}
          <button type="button" className="bt" style={{ background: "#b3392f" }} onClick={hangUp}>End call</button></>)}
      </div>
    </div>
  );
}
