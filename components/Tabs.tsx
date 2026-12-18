"use client";
import { useState, type ReactNode } from "react";

/** Simple tabs so a long page never feels long: one section at a time. */
export default function Tabs({ tabs, start }: { tabs: { id: string; label: string; body: ReactNode; hide?: boolean }[]; start?: string }) {
  const shown = tabs.filter((t) => !t.hide);
  const [cur, setCur] = useState(start && shown.some((t) => t.id === start) ? start : shown[0]?.id);
  const t = shown.find((x) => x.id === cur) || shown[0];
  return (
    <div>
      <div className="ptabs" role="tablist">
        {shown.map((x) => <button key={x.id} type="button" role="tab" aria-selected={t?.id === x.id} className={t?.id === x.id ? "on" : ""} onClick={() => setCur(x.id)}>{x.label}</button>)}
      </div>
      <div role="tabpanel">{t?.body}</div>
    </div>
  );
}
