"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function Companies() {
  const [data, setData] = useState<any>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const load = () => api("/companies/mine").then(setData).catch(() => (location.href = "/"));
  useEffect(() => { load(); }, []);
  async function create(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try { const { id } = await api("/companies", "POST", { name }); location.href = `/company/${id}`; }
    catch (err) { setError((err as Error).message); }
  }
  async function respond(id: string, accept: boolean) { await api(`/companies/${id}/respond`, "POST", { accept }); load(); }
  if (!data) return <p>Loading your companies</p>;
  return (
    <>
      <h1>Company</h1>
      <nav><a href="/profile">Profile</a><a href="/signature">My signature</a></nav>
      {data.invitations.map((c: any) => (
        <div className="row" key={c.id}>
          <p>You are invited to join <strong>{c.name}</strong></p>
          <button onClick={() => respond(c.id, true)}>Accept</button> <button className="link" onClick={() => respond(c.id, false)}>Decline</button>
        </div>
      ))}
      {data.companies.length === 0 && <p>You are not in a company yet. Create one, or ask your admin to invite your username.</p>}
      {data.companies.map((c: any) => (
        <div className="row" key={c.id}><a href={`/company/${c.id}`}><strong>{c.name}</strong></a> {c.role && c.role !== "member" && <span className="badge">{({ admin: "Admin", hr: "HR", approver: "Approver" } as Record<string, string>)[c.role]}</span>}</div>
      ))}
      <h2>Create a company</h2>
      <form onSubmit={create}>
        <label>Company name<input value={name} required minLength={2} onChange={(e) => setName(e.target.value)} /></label>
        <button>Create company</button>
      </form>
      <p role="alert">{error}</p>
    </>
  );
}
