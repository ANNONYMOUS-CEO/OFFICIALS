"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { api } from "../lib/api";
import Icon from "./Icon";
import QrScan from "./QrScan";
import SpaceSwitcher from "./SpaceSwitcher";
import QuickStart from "./QuickStart";
import DisplaySheet from "./DisplaySheet";
import { OPEN } from "../lib/accounts";
import { useSpace } from "./useSpace";
import { KIND_ICON, shownName } from "../lib/spaces";

const NAV = [["/", "Feed"], ["/find", "Find"], ["/jobs", "Jobs"]] as const;

export function useAuthChrome() {
  const path = usePathname() || "/";
  return { path, hidden: ["/login", "/register", "/forgot", "/reset", "/confirm-email"].includes(path) };
}

export default function TopBar() {
  const { path, hidden } = useAuthChrome();
  const [signedIn, setSignedIn] = useState(false);
  const [scan, setScan] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [quick, setQuick] = useState(false);
  const [display, setDisplay] = useState(false);
  useEffect(() => {
    const open = () => setDisplay(true);
    window.addEventListener("officials:display", open);
    return () => window.removeEventListener("officials:display", open);
  }, []);
  useEffect(() => {
    const open = () => setQuick(true);
    window.addEventListener("officials:quickstart", open);
    return () => window.removeEventListener("officials:quickstart", open);
  }, []);
  // right after signing in, the next page that opens shows Quick start (directions)
  useEffect(() => {
    try {
      if (localStorage.getItem(OPEN) === "1" && localStorage.getItem("token") && !["/welcome", "/login", "/register", "/forgot", "/reset", "/confirm-email"].includes(path)) {
        localStorage.removeItem(OPEN); setQuick(true);
      }
    } catch { /* storage blocked */ }
  }, [path]);
  function closeQuick() { setQuick(false); window.dispatchEvent(new Event("officials:qs-closed")); }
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
  }, [path]);
  const space = useSpace(signedIn);
  if (hidden) return null;
  const on = (p: string) => (p === "/" ? path === "/" || path === "/feed" : path.startsWith(p));
  return (
    <>
    <header className="hdr noprint">
      <div className="hdr-in">
        <a className="brand" href="/" aria-label="Officials home">
          <span className="mark"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><circle cx="12" cy="12" r="7" /></svg></span>
          Officials
        </a>
        <nav className="hdr-nav" aria-label="Main" style={{ margin: "0 0 0 1rem" }}>
          {NAV.map(([href, label]) => <a key={href} href={href} className={on(href) ? "on" : ""}>{label}</a>)}
        </nav>
        <div className="hdr-end">
          {!signedIn && <button type="button" className="ib qsi" onClick={() => setQuick(true)} aria-label="Quick start" title="Quick start"><Icon name="spark" /></button>}
          <a className="ib" href="/files" aria-label="My files" title="My files"><Icon name="folder" /></a>
          <button type="button" className="ib" onClick={() => setDisplay(true)} aria-label="Screen settings" title="Dark screen and eye comfort"><Icon name="moon" /></button>
          <button type="button" className="ib show-d" onClick={() => setScan(true)} aria-label="Scan QR code"><Icon name="qr" /></button>
          {signedIn ? (
            <>
              <button type="button" className="bt ghost sm" onClick={() => setQuick(true)} aria-label="Switch account" title="Switch account"
                style={{ margin: 0, padding: ".4rem .65rem", gap: ".35rem" }}>
                <Icon name={space ? KIND_ICON[space.kind] : "user"} className="" />
                <span className="show-d" style={{ maxWidth: "10rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{space ? shownName(space) : "Switch account"}</span>
              </button>
              <a className="ib" href="/messages" aria-label="Messages"><Icon name="chat" />{!!counts?.messages && <span className="dot">{counts.messages}</span>}</a>
              <a className="ib" href="/notifications" aria-label="Alerts"><Icon name="bell" />{!!counts?.notifications && <span className="dot">{counts.notifications}</span>}</a>
              <a className="bt sm show-d" href="/account" style={{ marginLeft: ".3rem" }}><Icon name="user" className="" />My account</a>
            </>
          ) : (
            <>
              <a className="bt ghost sm" href="/login">Sign in</a>
              <a className="bt sm show-d" href="/register">Join free</a>
            </>
          )}
        </div>
      </div>
    </header>
    {scan && <QrScan onClose={() => setScan(false)} />}
    {quick && <QuickStart signedIn={signedIn} onClose={closeQuick} onSwitch={() => setSwitching(true)} />}
    {display && <DisplaySheet onClose={() => setDisplay(false)} />}
    {switching && <SpaceSwitcher onClose={() => setSwitching(false)} />}
    </>
  );
}
