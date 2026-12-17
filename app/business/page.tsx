"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export default function Businesses() {
  const [list, setList] = useState<any[] | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api("/businesses/mine").then(setList).catch(() => (location.href = "/")); }, []);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/businesses", "POST", { name, slug });
      location.href = `/business/${slug}`;
    } catch (err) { setError((err as Error).message); }
  }
  if (!list) return <p>Loading your pages</p>;
  return (
    <>
      <h1>My business pages</h1>
      <nav><a href="/profile">Profile</a><a href="/find">Find services</a></nav>
      {list.length === 0 && <p>You have no business pages yet. Create your first one below.</p>}
      {list.map((b) => (
        <div className="row" key={b.slug}>
          <strong>{b.name}</strong><br />
          <a href={`/business/${b.slug}`}>Edit</a> | <a href={`/b/${b.slug}`}>View public page</a>
        </div>
      ))}
      <h2>Create a business page</h2>
      <form onSubmit={create}>
        <label>Business name<input value={name} required minLength={2} onChange={(e) => { setName(e.target.value); setSlug(slugify(e.target.value)); }} /></label>
        <label>Page address<input value={slug} required pattern="[a-z0-9\-]{3,40}" title="3 to 40 small letters, numbers or -" onChange={(e) => setSlug(e.target.value)} /></label>
        <p className="muted">Your page will be at /b/{slug || "your-address"}</p>
        <button>Create page</button>
      </form>
      <p role="alert">{error}</p>
    </>
  );
}
