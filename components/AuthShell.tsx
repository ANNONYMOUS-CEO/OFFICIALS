import type { ReactNode } from "react";

export default function AuthShell({ children, heading }: { children: ReactNode; heading: string }) {
  return (
    <div className="auth" style={{ position: "fixed", inset: 0, zIndex: 60, overflow: "auto", background: "var(--paper)" }}>
      <aside className="auth-side">
        <a className="brand" href="/" style={{ color: "#fff" }}>
          <span className="mark" style={{ background: "rgba(255,255,255,.14)" }}><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><circle cx="12" cy="12" r="7" /></svg></span>
          Officials
        </a>
        <div>
          <h2>{heading}</h2>
          <ul>
            <li>One profile, CV and portfolio that you control</li>
            <li>A public page and QR code for your business cards</li>
            <li>Letters with signature and stamp, sent for approval</li>
            <li>Hire, get hired and find trusted help near you</li>
          </ul>
        </div>
        <p style={{ margin: 0, fontSize: ".85rem" }}>Built by UASE Tech Studio</p>
      </aside>
      <div className="auth-main">{children}</div>
    </div>
  );
}
