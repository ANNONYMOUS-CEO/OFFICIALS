"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { cutOut } from "../../lib/cutout";
import { drawPassport, printSheet } from "../../lib/passport";

const SIZES: Record<string, [number, number]> = {
  "35 × 45 mm": [413, 531],
  "2 × 2 inch (51 × 51 mm)": [600, 600],
};
const BACKGROUNDS: [string, string][] = [["Original", "none"], ["White", "#ffffff"], ["Light blue", "#cfe3f5"], ["Light grey", "#e6e6e6"]];

function save(canvas: HTMLCanvasElement, name: string) {
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/jpeg", 0.95);
  a.download = name;
  a.click();
}

export default function PhotoStudio() {
  const [size, setSize] = useState("35 × 45 mm");
  const [look, setLook] = useState({ zoom: 1, x: 0, y: 0, bg: "none", brightness: 1, contrast: 1, saturation: 1 });
  const [version, setVersion] = useState(0);
  const [hasCut, setHasCut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const base = useRef<HTMLCanvasElement | null>(null);
  const cut = useRef<HTMLCanvasElement | null>(null);
  const out = useRef<HTMLCanvasElement>(null);
  const [W, H] = SIZES[size];

  useEffect(() => {
    if (!base.current || !out.current) return;
    const src = hasCut && look.bg !== "none" && cut.current ? cut.current : base.current;
    drawPassport(out.current, src, W, H, look);
  }, [look, size, version, hasCut, W, H]);

  function load(file?: File) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      base.current = c; cut.current = null;
      setHasCut(false);
      setLook({ zoom: 1, x: 0, y: 0, bg: "none", brightness: 1, contrast: 1, saturation: 1 });
      setNote("");
      setVersion((v) => v + 1);
    };
    img.onerror = () => { URL.revokeObjectURL(url); setNote("That file is not a photo"); };
    img.src = url;
  }

  async function removeBackground() {
    if (!base.current) return;
    setBusy(true);
    setNote("Removing the background. The first time can take up to a minute.");
    try {
      cut.current = await cutOut(base.current);
      setHasCut(true);
      setLook((l) => ({ ...l, bg: "#ffffff" }));
      setNote("Background removed. Pick a colour below.");
    } catch {
      setNote("The background tool could not load. Check your internet connection and try again.");
    }
    setBusy(false);
  }

  async function useAsProfile() {
    if (!out.current) return;
    const c = document.createElement("canvas");
    c.width = c.height = 400;
    const s = Math.min(W, H);
    c.getContext("2d")!.drawImage(out.current, (W - s) / 2, 0, s, s, 0, 0, 400, 400);
    try {
      await api("/me/photo", "PUT", { data: c.toDataURL("image/jpeg", 0.85) });
      setNote("Saved as your profile photo");
    } catch (e) { setNote((e as Error).message === "Log in again" ? "Log in first, then try again" : (e as Error).message); }
  }

  const slider = (label: string, key: keyof typeof look, min: number, max: number, step: number) => (
    <label>{label}
      <input type="range" min={min} max={max} step={step} value={look[key] as number}
        onChange={(e) => setLook({ ...look, [key]: Number(e.target.value) })} />
    </label>
  );

  return (
    <>
      <h1>Photo studio</h1>
      <nav><a href="/profile">Profile</a><a href="/cv">CV</a></nav>
      <label>Choose a photo<input type="file" accept="image/*" onChange={(e) => load(e.target.files?.[0])} /></label>
      <label>Take a photo<input type="file" accept="image/*" capture="user" onChange={(e) => load(e.target.files?.[0])} /></label>
      <p>Tip: face the window, keep your face straight and use a plain wall behind you.</p>
      <canvas ref={out} style={{ width: "100%", maxWidth: 300, background: "#fff", border: "1px solid #b8c8c2", display: base.current ? "block" : "none" }} />
      {base.current && (
        <>
          <label>Photo size
            <select value={size} onChange={(e) => setSize(e.target.value)}>{Object.keys(SIZES).map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          {slider("Zoom", "zoom", 1, 3, 0.01)}
          {slider("Move left or right", "x", -1, 1, 0.01)}
          {slider("Move up or down", "y", -1, 1, 0.01)}
          {slider("Brightness", "brightness", 0.6, 1.6, 0.01)}
          {slider("Contrast", "contrast", 0.6, 1.6, 0.01)}
          {slider("Colour strength", "saturation", 0, 2, 0.01)}
          <button onClick={removeBackground} disabled={busy}>{hasCut ? "Remove background again" : "Remove background"}</button>
          {hasCut && (
            <p>Background: {BACKGROUNDS.map(([name, value]) => (
              <button key={name} className="link" onClick={() => setLook({ ...look, bg: value })}>{look.bg === value ? `[${name}]` : name}</button>
            ))}</p>
          )}
          <p>
            <button onClick={() => save(out.current!, "passport-photo.jpg")}>Download photo</button>{" "}
            <button onClick={() => save(printSheet(out.current!), "passport-print-sheet.jpg")}>Download 6 × 4 inch print sheet</button>
          </p>
          <button onClick={useAsProfile}>Use as my profile photo</button>
        </>
      )}
      <p role="status">{note}</p>
      <p>Offices have their own rules for background colour, size and expression. Check the requirements before you print.</p>
    </>
  );
}
