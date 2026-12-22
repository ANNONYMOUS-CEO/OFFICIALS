"use client";
import { useEffect } from "react";
import { isNative } from "../lib/native";
import { registerPush } from "../lib/push";

/** Runs only inside the phone apps: hides the splash screen and turns on push alerts. */
export default function NativeInit() {
  useEffect(() => {
    if (!isNative()) return;
    (async () => { // Android's own Back button: go to exactly the last place; leave the app only when there is none
      try { const { App } = await import("@capacitor/app"); await App.addListener("backButton", ({ canGoBack }) => { if (canGoBack || history.length > 1) history.back(); else void App.exitApp(); }); } catch { /* not in the app */ }
      try { const { SplashScreen } = await import("@capacitor/splash-screen"); await SplashScreen.hide(); } catch { /* already hidden */ }
      let token: string | null = null;
      try { token = localStorage.getItem("token"); } catch { /* storage blocked */ }
      if (!token) return;
      try { await registerPush(); } catch (e) { console.warn("Push setup failed", e); }
    })();
  }, []);
  return null;
}
