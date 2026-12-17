"use client";
import { useEffect } from "react";
import { isNative } from "../lib/native";
import { registerPush } from "../lib/push";

/** Runs only inside the phone apps: hides the splash screen and turns on push alerts. */
export default function NativeInit() {
  useEffect(() => {
    if (!isNative()) return;
    (async () => {
      try { const { SplashScreen } = await import("@capacitor/splash-screen"); await SplashScreen.hide(); } catch { /* already hidden */ }
      let token: string | null = null;
      try { token = localStorage.getItem("token"); } catch { /* storage blocked */ }
      if (!token) return;
      try { await registerPush(); } catch (e) { console.warn("Push setup failed", e); }
    })();
  }, []);
  return null;
}
