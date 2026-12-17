"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";

export default function NewCompanyLetter() {
  const params = useParams() as { id: string };
  const [members, setMembers] = useState<any[]>([]);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api(`/companies/${params.id}`), api("/me")]).then(([c, me]) => {
      const others = c.members.filter((m: any) => m.status === "active" && m.username !== me.username);
      setMembers(others); setTo(others[0]?.username || "");
    }).catch(() => (location.href = "/"));
  }, [params.id]);
  async function send(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try { const { id } = await api(`/companies/${params.id}/letters`, "POST", { to, subject, body }); location.href = `/company/${params.id}/letter/${id}`; }
    catch (err) { setError((err as Error).message); }
  }
  return (
    <>
      <h1>Letter for approval</h1>
      <nav><a href={`/company/${params.id}`}>Back to company</a></nav>
      {members.length === 0 ? <p>There is no one to send a letter to yet. Ask your admin to add more members.</p> : (
        <form onSubmit={send}>
          <label>Send to
            <select value={to} onChange={(e) => setTo(e.target.value)}>{members.map((m) => <option key={m.username} value={m.username}>{m.full_name || m.username}{m.role === "approver" ? " (Approver)" : m.role === "hr" ? " (HR)" : m.role === "admin" ? " (Admin)" : ""}</option>)}</select></label>
          <label>Subject<input value={subject} required minLength={2} onChange={(e) => setSubject(e.target.value)} /></label>
          <label>Letter<textarea rows={12} value={body} required minLength={2} onChange={(e) => setBody(e.target.value)} /></label>
          <button>Send for approval</button>
        </form>
      )}
      <p role="alert">{error}</p>
    </>
  );
}
