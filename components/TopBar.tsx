"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function TopBar() {
  const [signedIn, setSignedIn] = useState(false);
  const [counts, setCounts] = useState<{ notifications: number; messages: number } | null>(null);
  useEffect(() => {
    async function poll() {
      let token: string | null = null;
      try { token = localStorage.getItem("token"); } catch { /* storage blocked */ }
      setSignedIn(!!token);
      if (!token || document.hidden) return;
      try { setCounts(await api("/notifications/count")); } catch { setCounts(null); }
    }
    poll();
    const timer = setInterval(poll, 30000);
    return () => clearInterval(timer);
  }, []);
  const n = (v?: number) => (v ? ` (${v})` : "");
  return (
    <header className="topbar noprint">
      <a href={signedIn ? "/profile" : "/"}>Officials</a>
      {signedIn && (
        <span>
          <a href="/messages">Messages{n(counts?.messages)}</a>
          <a href="/notifications">Alerts{n(counts?.notifications)}</a>
        </span>
      )}
    </header>
  );
}
