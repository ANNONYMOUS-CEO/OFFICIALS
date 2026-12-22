"use client";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
const KEY = "officials_steps";
/** Counts the screens opened in this visit, so a Back link knows whether there is a last place to return to. */
export function NavTrack() {
  const path = usePathname();
  useEffect(() => { try { sessionStorage.setItem(KEY, String(Number(sessionStorage.getItem(KEY) || "0") + 1)); } catch { /* fine */ } }, [path]);
  return null;
}
/** "← Somewhere": goes back to exactly the place you came from. If you opened this screen directly (no last place), it goes to the fallback address. */
export default function BackLink({ href, children, style }: { href: string; children: ReactNode; style?: React.CSSProperties }) {
  return <a href={href} style={style} onClick={(e) => { let n = 0; try { n = Number(sessionStorage.getItem(KEY) || "0"); } catch { /* fine */ } if (n > 1 && history.length > 1 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); history.back(); } }}>{children}</a>;
}
