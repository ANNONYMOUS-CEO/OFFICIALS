"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { km, nearestCity } from "./ng";

/** Two places: where you live (base address, saved to your account) and where you are now (the phone's GPS, kept only on the device). */
export type Base = { city: string; state: string; street?: string; lat: number; lng: number };
export type Here = { lat: number; lng: number; at: number };
export type Use = "gps" | "base";
const K = { here: "officials_here", base: "officials_base", use: "officials_use" };

const read = <T,>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

export function describe(use: Use, base: Base | null, here: Here | null): { label: string; sub: string; point: { lat: number; lng: number } | null } {
  if (use === "gps" && here) {
    const c = nearestCity(here);
    const mins = Math.max(0, Math.round((Date.now() - here.at) / 60000));
    return { label: c ? `Near ${c.city}` : "Your current location", sub: `current location (GPS), ${mins < 1 ? "just now" : mins < 60 ? `${mins} min ago` : "earlier today"}`, point: here };
  }
  if (base) return { label: base.city + (base.state ? `, ${base.state}` : ""), sub: "your base address", point: base };
  return { label: "No location yet", sub: "turn on your location or set a base address", point: null };
}

export function useWhere() {
  const [base, setBaseState] = useState<Base | null>(null);
  const [here, setHere] = useState<Here | null>(null);
  const [use, setUseState] = useState<Use>("base");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const locate = useCallback((silent = false) => {
    if (!navigator.geolocation) { if (!silent) setError("Location is not available on this device"); return; }
    setBusy(true); setError("");
    navigator.geolocation.getCurrentPosition(
      (p) => { const h = { lat: p.coords.latitude, lng: p.coords.longitude, at: Date.now() }; write(K.here, h); write(K.use, "gps"); setHere(h); setUseState("gps"); setBusy(false); },
      () => { setBusy(false); if (!silent) setError("Allow location in your browser or phone settings, or pick a base address instead"); },
      { timeout: 10000, maximumAge: 60000 });
  }, []);

  useEffect(() => {
    const b = read<Base>(K.base), h = read<Here>(K.here), u = read<Use>(K.use);
    if (b) setBaseState(b); if (h) setHere(h); if (u && ((u === "gps" && h) || (u === "base" && b))) setUseState(u); else if (!b && h) setUseState("gps");
    setReady(true);
    if (localStorage.getItem("token")) api("/me/cvcard").then((c) => { if (c?.base?.city) { write(K.base, c.base); setBaseState(c.base); if (!u || u === "base") setUseState((cur) => (cur === "gps" ? cur : "base")); } }).catch(() => {});
    // If the person already allowed location, refresh it quietly. Never pop a permission box on page load.
    try { (navigator as Navigator & { permissions?: { query: (q: { name: string }) => Promise<{ state: string }> } }).permissions?.query({ name: "geolocation" }).then((s) => { if (s.state === "granted") locate(true); }).catch(() => {}); } catch { /* no permissions API */ }
  }, [locate]);

  const setUse = (u: Use) => { write(K.use, u); setUseState(u); };
  async function saveBase(b: Base) {
    write(K.base, b); setBaseState(b); setUse("base");
    if (localStorage.getItem("token")) { try { await api("/me/base", "PUT", { state: b.state, city: b.city, street: b.street || "", lat: b.lat, lng: b.lng }); } catch (e) { setError((e as Error).message); } }
  }
  const d = describe(use, base, here);
  return { base, here, use, setUse, locate, saveBase, busy, error, ready, ...d, apart: base && here ? Math.round(km(base, here)) : null };
}
