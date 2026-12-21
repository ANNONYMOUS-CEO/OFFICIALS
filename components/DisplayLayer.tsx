"use client";
import { useEffect } from "react";
import { applyDisplay, getDisplay } from "../lib/display";

/** The warm eye-comfort tint (it never blocks taps) and keeping Auto in step with the phone's setting. */
export default function DisplayLayer() {
  useEffect(() => {
    applyDisplay(getDisplay());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const again = () => applyDisplay(getDisplay());
    mq.addEventListener?.("change", again);
    window.addEventListener("storage", again);
    return () => { mq.removeEventListener?.("change", again); window.removeEventListener("storage", again); };
  }, []);
  return <div id="eye-shield" aria-hidden="true" />;
}
