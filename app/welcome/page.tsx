"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import Icon from "../../components/Icon";
import { GOALS, type Goal } from "../../lib/goals";

export default function Welcome() {
  const [picked, setPicked] = useState<Goal[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/welcome"); return; } } catch { /* storage blocked */ }
    api("/me").then((m) => { if (Array.isArray(m.goals)) setPicked(m.goals); }).catch(() => {});
  }, []);
  const toggle = (g: Goal) => setPicked((p) => (p.includes(g) ? p.filter((x) => x !== g) : [...p, g]));
  async function save(list: Goal[]) {
    setBusy(true); setError("");
    try { await api("/me/goals", "PUT", { goals: list }); const go = new URLSearchParams(location.search).get("go") || ""; location.href = go.startsWith("/") && !go.startsWith("//") ? go : "/account"; } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <div className="wide">
      <h1>What do you want to do here?</h1>
      <p className="muted">Pick one or more. We will show you the right tools first and hide the rest behind “More”. You can change this any time.</p>
      <div className="goals" role="group" aria-label="What do you want to do here?">
        {GOALS.map((g) => (
          <button type="button" key={g.id} className={"goal" + (picked.includes(g.id) ? " on" : "")} aria-pressed={picked.includes(g.id)} onClick={() => toggle(g.id)}>
            <span className="ico"><Icon name={g.icon} /></span><b>{g.title}</b><span>{g.text}</span>
            {picked.includes(g.id) && <span className="tick"><Icon name="check" className="" /></span>}
          </button>
        ))}
      </div>
      {error && <p className="err">{error}</p>}
      <div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap", marginTop: "1rem" }}>
        <button type="button" className="bt" disabled={busy || picked.length === 0} onClick={() => save(picked)}>Continue</button>
        <button type="button" className="bt ghost" disabled={busy} onClick={() => save([])}>Skip for now</button>
      </div>
    </div>
  );
}
