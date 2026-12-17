"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function Letters() {
  const [letters, setLetters] = useState<any[] | null>(null);
  const load = () => api("/letters").then(setLetters).catch(() => (location.href = "/"));
  useEffect(() => { load(); }, []);
  async function remove(id: string) {
    if (confirm("Delete this letter?")) { await api(`/letters/${id}`, "DELETE"); load(); }
  }
  if (!letters) return <p>Loading your letters</p>;
  return (
    <>
      <h1>Your letters</h1>
      <nav><a href="/profile">Profile</a><a href="/cv">CV</a></nav>
      <a href="/letters/new"><button>Write a new letter</button></a>
      {letters.length === 0 && <p>You have no letters yet. Write your first one.</p>}
      {letters.map((l) => (
        <div className="row" key={l.id}>
          <a href={`/letters/${l.id}`}>{l.title}</a>
          <button className="link" onClick={() => remove(l.id)}>Delete</button>
        </div>
      ))}
    </>
  );
}
