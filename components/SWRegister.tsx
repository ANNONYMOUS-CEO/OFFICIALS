"use client";
import { useEffect } from "react";
import { isNative } from "../lib/native";

export default function SWRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || isNative() || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => { /* not available, the site still works */ });
  }, []);
  return null;
}
