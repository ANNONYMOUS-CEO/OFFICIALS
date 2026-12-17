"use client";
import { useEffect, useState } from "react";
import { activeSpaceId, loadSpaces, type Space } from "../lib/spaces";

/** The account the person is currently acting in (null while loading or signed out). */
export function useSpace(signedIn: boolean) {
  const [active, setActive] = useState<Space | null>(null);
  useEffect(() => {
    if (!signedIn) { setActive(null); return; }
    let live = true;
    async function pick() {
      try {
        const list = await loadSpaces();
        const id = activeSpaceId();
        if (live) setActive(list.find((s) => s.id === id) || list[0] || null);
      } catch { if (live) setActive(null); }
    }
    pick();
    window.addEventListener("officials:space", pick);
    return () => { live = false; window.removeEventListener("officials:space", pick); };
  }, [signedIn]);
  return active;
}
