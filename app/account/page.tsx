"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import Icon from "../../components/Icon";
import { logout } from "../../lib/session";
import VerifyBanner from "../../components/VerifyBanner";
import { GOALS, ALL_TOOLS, type Goal } from "../../lib/goals";

type Type = "individual" | "business" | "company";
const LABEL: Record<Type, string> = { individual: "Individual", business: "Business or professional", company: "Company" };

const DEFAULT_GOAL: Record<Type, Goal> = { individual: "work", business: "sell", company: "company" };

export default function Account() {
  const [me, setMe] = useState<{ username: string; photo: string | null; account_type: Type; email_verified?: boolean; verification_required?: boolean; is_admin?: boolean; profile: { full_name?: string }; goals?: Goal[] } | null>(null);
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace("/login?next=/account"); return; } } catch { /* storage blocked */ }
    api("/me").then(setMe).catch(() => location.replace("/login?next=/account"));
  }, []);
  if (!me) return <div className="wide"><div className="skel" style={{ height: 140 }} /></div>;

  const type: Type = me.account_type || "individual";
  const name = me.profile.full_name || me.username;
  const chosen = Array.isArray(me.goals) ? me.goals : [];
  const active = chosen.length ? chosen : [DEFAULT_GOAL[type]];
  const sel = GOALS.filter((g) => active.includes(g.id));
  const mineHrefs = new Set(sel.flatMap((g) => g.tools.map((t) => t.href)));
  const mine = sel.flatMap((g) => g.tools).filter((t, i, a) => a.findIndex((u) => u.href === t.href) === i);
  const rest = ALL_TOOLS.filter((t) => !mineHrefs.has(t.href));
  const Tile = (t: (typeof ALL_TOOLS)[number]) => (
    <a className="tl" href={t.href} key={t.href}><span className="ico"><Icon name={t.icon} /></span><b>{t.title}</b><span>{t.desc}</span></a>
  );
  return (
    <div className="wide">
      <div className="card me">
        {me.photo ? <img className="big" src={me.photo} alt="" /> : <span className="big" aria-hidden="true">{name[0]?.toUpperCase()}</span>}
        <div style={{ flex: 1, minWidth: "12rem" }}>
          <h1>{name}</h1>
          <span className="badge">{LABEL[type]}</span> <span className="muted">@{me.username}</span>
        </div>
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
          <a className="bt ghost sm" href="/spaces"><Icon name="building" className="" />My accounts</a>
          <a className="bt ghost sm" href={`/u/${me.username}`}><Icon name="eye" className="" />My public page</a>
          <button type="button" className="bt ghost sm" onClick={logout}><Icon name="logout" className="" />Log out</button>
        </div>
      </div>
      <VerifyBanner me={me} />
      {chosen.length === 0 && (
        <div className="next">
          <div><b>What do you want to do here?</b><p className="muted" style={{ margin: ".2rem 0 0" }}>Tell us once and we show only what you need.</p></div>
          <a className="bt gold" href="/welcome">Choose <Icon name="arrow" className="" /></a>
        </div>
      )}
      {sel.map((g) => (
        <section className="card" key={g.id} style={{ marginTop: ".8rem" }}>
          <h2 style={{ marginTop: 0 }}>{g.title}: start here</h2>
          <ol className="steps">{g.steps.map((st) => <li key={st.title}><span><a href={st.href}>{st.title}</a><span className="muted">{st.text}</span></span></li>)}</ol>
        </section>
      ))}
      <h2>Your tools</h2>
      <div className="tiles">{mine.map(Tile)}</div>
      <details className="more"><summary>More ({rest.length})</summary><div className="tiles">{rest.map(Tile)}</div></details>
      <p><a className="link" href="/welcome">Change what I came here to do</a></p>
      {me.is_admin && <p><a className="bt ghost sm" href="/admin">Review reports (admin)</a></p>}
    </div>
  );
}
