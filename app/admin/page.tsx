"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { pathFor } from "../../lib/feed";

type Row = { kind: "b" | "u" | "jobs" | "r"; ref: string; title: string; count: number; reasons: string[]; hidden: boolean };
const WHAT = { b: "Business page", u: "Person", jobs: "Job", r: "Review" } as const;

export default function Admin() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const load = () => api("/admin/reports").then(setRows).catch((e) => setError(e.message === "Admins only" ? "This page is for moderators only." : e.message));
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/admin"); return; } } catch { /* storage blocked */ }
    load();
  }, []);
  async function decide(r: Row, action: "dismiss" | "hide" | "restore") {
    try { await api("/admin/reports/decide", "POST", { kind: r.kind, ref: r.ref, action }); load(); }
    catch (e) { setError((e as Error).message); }
  }
  if (error) return <p role="alert">{error}</p>;
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 120 }} /></div>;
  return (
    <div>
      <h1>Reports to review</h1>
      {!rows.length && <p className="muted">Nothing to review. All clear.</p>}
      {rows.map((r) => (
        <div className="card" key={r.kind + r.ref} style={{ marginBottom: ".8rem" }}>
          <p><span className="badge">{WHAT[r.kind]}</span> {r.hidden && <span className="badge">Hidden</span>}</p>
          <h2 style={{ margin: ".2rem 0" }}>{r.title}</h2>
          <p className="muted">{r.count} report{r.count > 1 ? "s" : ""}</p>
          <ul>{r.reasons.map((x, i) => <li key={i}>{x}</li>)}</ul>
          {r.kind !== "r" && <a className="bt ghost sm" href={pathFor({ kind: r.kind === "jobs" ? "job" : r.kind === "u" ? "person" : "business", id: r.ref } as never)}>Open</a>}{" "}
          {r.hidden
            ? <button type="button" onClick={() => decide(r, "restore")}>Show again</button>
            : <button type="button" onClick={() => decide(r, "hide")}>Hide it</button>}{" "}
          <button type="button" className="link" onClick={() => decide(r, "dismiss")}>Dismiss</button>
        </div>
      ))}
    </div>
  );
}
