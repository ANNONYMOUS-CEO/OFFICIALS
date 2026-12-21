"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import Lightbox, { type Slide } from "./Lightbox";

type D = { id: string; kind: string; title: string; url: string; thumb: string };
const full = (s: string) => (s.startsWith("http") ? s : (process.env.NEXT_PUBLIC_API_URL || "") + s);

/** A row of someone's documents (CV, certificates, letters). Tap one to open the slides and zoom. Shows nothing when there are none. */
export default function DocStrip({ username, title = "CV and documents" }: { username: string; title?: string }) {
  const [items, setItems] = useState<D[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { api(`/people/${username}/docs`).then((r) => setItems(Array.isArray(r?.items) ? r.items : [])).catch(() => setItems([])); }, [username]);
  if (!items.length) return null;
  const slides: Slide[] = items.map((d) => ({ src: d.url, label: d.title || d.kind }));
  return (
    <div style={{ margin: ".8rem 0" }}>
      <h2 style={{ margin: "0 0 .3rem" }}>{title}</h2>
      <div className="docstrip">
        {items.map((d, n) => (
          <button type="button" key={d.id} onClick={() => setOpen(n)} aria-label={`Open ${d.title || d.kind}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={full(d.thumb)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
            <span>{d.title || d.kind}</span>
          </button>
        ))}
      </div>
      {open !== null && <Lightbox slides={slides} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
