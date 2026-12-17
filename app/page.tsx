"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function Home() {
  const [isNew, setNew] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    try { if (localStorage.getItem("token")) location.replace("/profile"); } catch { /* storage blocked */ }
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const { token } = await api(isNew ? "/register" : "/login", "POST", body);
      localStorage.setItem("token", token);
      location.href = "/profile";
    } catch (err) { setError((err as Error).message); }
  }
  return (
    <>
      <h1>Officials</h1>
      <form onSubmit={submit}>
        <label>Email<input name="email" type="email" required /></label>
        {isNew && <label>Username<input name="username" pattern="[a-z0-9_]{3,30}" title="3 to 30 small letters, numbers or _" required /></label>}
        <label>Password<input name="password" type="password" minLength={8} required /></label>
        <button>{isNew ? "Create account" : "Log in"}</button>
      </form>
      <p role="alert">{error}</p>
      <button className="link" onClick={() => setNew(!isNew)}>{isNew ? "I already have an account" : "Create a new account"}</button>
      <p><a href="/find">Find services and businesses near you</a><br /><a href="/jobs">Find jobs</a></p>
    </>
  );
}
