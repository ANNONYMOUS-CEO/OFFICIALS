"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { resolveScan } from "../lib/feed";

export default function QrScan({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [camera, setCamera] = useState<"starting" | "on" | "off">("starting");

  function go(value: string) {
    const path = resolveScan(value, location.origin);
    if (path) location.href = path;
    else setMsg("That is not an Officials page. Check the code or the address.");
  }

  useEffect(() => {
    let stream: MediaStream | undefined, stopped = false, timer: ReturnType<typeof setInterval> | undefined;
    (async () => {
      const Detector = (window as unknown as { BarcodeDetector?: new (o: object) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
      if (!Detector || !navigator.mediaDevices?.getUserMedia) { setCamera("off"); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream; await v.play(); setCamera("on");
        const detector = new Detector({ formats: ["qr_code"] });
        timer = setInterval(async () => {
          try {
            const found = await detector.detect(v);
            if (found[0]) go(found[0].rawValue);
          } catch { /* frame not ready */ }
        }, 400);
      } catch { setCamera("off"); }
    })();
    return () => { stopped = true; if (timer) clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="sheet" onClick={onClose} role="dialog" aria-label="Scan a QR code">
      <div className="sheet-in" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>Scan a QR code</h2>
          <button type="button" className="ib" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p className="muted">Point your camera at a business card, flyer or stamp to open that page.</p>
        <div className="view">
          <video ref={video} playsInline muted />
          <i /><i /><i /><i />
          {camera !== "on" && <span style={{ position: "relative", zIndex: 1 }}>
            {camera === "starting" ? "Opening camera" : "Camera scanning is not available here. Type the address below."}</span>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); go(text); }} style={{ display: "flex", gap: ".5rem", marginTop: "1rem" }}>
          <input aria-label="Page address or username" placeholder="Page address or username" value={text}
                 onChange={(e) => { setText(e.target.value); setMsg(""); }} style={{ margin: 0 }} />
          <button className="bt" style={{ flex: "none" }}>Open</button>
        </form>
        <p role="alert" style={{ minHeight: "1.4em" }}>{msg}</p>
      </div>
    </div>
  );
}
