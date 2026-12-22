"use client";
import { useEffect } from "react";
/** Scanning now lives on one page. The old address sends people there. */
export default function Go() {
  useEffect(() => { const q = new URLSearchParams(location.search); q.set("tab", "passport"); location.replace("/studio/scan?" + q.toString()); }, []);
  return <main className="wrap"><p className="muted" role="status">Opening Scan…</p></main>;
}
