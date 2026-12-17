"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import DocCard, { downloadDoc } from "./DocCard";

/** Quotes and invoices a business sent for one of my requests. */
export default function RequestDocs({ rid }: { rid: string }) {
  const [docs, setDocs] = useState<any[]>([]); const [err, setErr] = useState("");
  const load = () => api(`/requests/${rid}/docs`).then((r) => setDocs(Array.isArray(r) ? r : [])).catch(() => setDocs([]));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [rid]);
  async function answer(id: string, accept: boolean) { try { await api(`/docs/${id}/respond`, "POST", { accept }); load(); } catch (e) { setErr((e as Error).message); } }
  if (!docs.length) return null;
  return (
    <div>
      {err && <p className="err" role="alert">{err}</p>}
      {docs.map((d) => (
        <DocCard key={d.id} d={d}>
          {d.kind === "quote" && d.status === "sent" && <><button type="button" className="bt sm" onClick={() => answer(d.id, true)}>Accept quote</button><button type="button" className="bt ghost sm" onClick={() => answer(d.id, false)}>Decline</button></>}
        </DocCard>
      ))}
    </div>
  );
}
