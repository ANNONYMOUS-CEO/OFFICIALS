"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import QrScan from "./QrScan";
import { useAuthChrome } from "./TopBar";
import { useSpace } from "./useSpace";

export default function BottomNav() {
  const { path, hidden } = useAuthChrome();
  const [signedIn, setSignedIn] = useState(false);
  const [scan, setScan] = useState(false);
  useEffect(() => { try { setSignedIn(!!localStorage.getItem("token")); } catch { /* storage blocked */ } }, [path]);
  const space = useSpace(signedIn);
  if (hidden) return null;
  const cls = (p: string) => ((p === "/" ? path === "/" || path === "/feed" : path.startsWith(p)) ? "on" : "");
  return (
    <>
      <nav className="bnav noprint" aria-label="Main" style={{ margin: 0 }}>
        <a href="/" className={cls("/")}><Icon name="feed" />Feed</a>
        {space?.kind === "business" ? <a href={`/business/${space.slug}`} className={cls("/business")}><Icon name="store" />My page</a>
          : space && (space.kind === "member" || space.kind === "partner") ? <a href={`/link/${space.link_id}`} className={cls("/link")}><Icon name="building" />Home</a>
          : space && (space.kind === "company" || space.kind === "staff") ? <a href={`/company/${space.company_id}`} className={cls("/company")}><Icon name="building" />{space.kind === "staff" ? "Work" : "Company"}</a>
          : <a href="/find" className={cls("/find")}><Icon name="search" />Find</a>}
        <button type="button" className="qr" onClick={() => setScan(true)} aria-label="Scan QR code"><Icon name="qr" /></button>
        {space?.kind === "business" ? <a href="/messages" className={cls("/messages")}><Icon name="chat" />Messages</a>
          : space?.kind === "company" ? <a href={`/company/${space.company_id}/jobs`} className={cls("/company")}><Icon name="briefcase" />Hiring</a>
          : space?.kind === "staff" ? <a href="/messages" className={cls("/messages")}><Icon name="chat" />Messages</a>
          : <a href="/jobs" className={cls("/jobs")}><Icon name="briefcase" />Jobs</a>}
        {signedIn
          ? <a href="/account" className={cls("/account")}><Icon name="user" />Account</a>
          : <a href="/login" className={cls("/login")}><Icon name="user" />Sign in</a>}
      </nav>
      {scan && <QrScan onClose={() => setScan(false)} />}
    </>
  );
}
