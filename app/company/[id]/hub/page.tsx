"use client";
import BackLink from "../../../../components/BackLink";
import { utc } from "../../../../lib/time";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../../lib/api";
import { buildLetter, type LetterBrand } from "../../../../lib/letter";

type Tab = "news" | "chat" | "meet";
const when = (s: string) => s.replace("T", " at ");

export default function Hub() {
  const params = useParams() as { id: string };
  const id = params.id; const [tab, setTab] = useState<Tab>("news"); const [err, setErr] = useState("");
  const [me, setMe] = useState<{ manager: boolean; company: string } | null>(null); const [brand, setBrand] = useState<LetterBrand | null>(null);
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace(`/login?next=/company/${id}/hub`); return; } } catch { /* storage blocked */ }
    api(`/companies/${id}/staff`).then((r) => setMe({ manager: !!r?.can_edit, company: r?.company || "" })).catch((e) => setErr(e.message));
    Promise.all([api(`/brand/${encodeURIComponent("company:" + id)}`).catch(() => ({})), api(`/companies/${id}/profile`).catch(() => ({}))]).then(([b, p]) =>
      setBrand({ name: b?.name || p?.name || "Company", logo: b?.logo || p?.logo, primary: b?.primary || "#0f6b56", secondary: b?.secondary || "#c99a2e", font: b?.font, address: b?.address || p?.address, phone: b?.phone || p?.phone, email: b?.email || p?.email }));
  }, [id]);
  async function pdf(l: Parameters<typeof buildLetter>[1], name: string) { if (!brand) return; try { (await buildLetter(brand, l)).save(`${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document"}.pdf`); } catch (e) { setErr((e as Error).message); } }
  if (err && !me) return <div className="wide"><p className="err" role="alert">{err}</p></div>;
  if (!me) return <div className="wide"><div className="skel" style={{ height: 140 }} /></div>;
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><BackLink href={`/company/${id}`}>← {me.company}</BackLink></p>
      <h1>Company hub</h1>
      <div role="tablist" style={{ display: "flex", gap: ".4rem", margin: ".6rem 0" }}>
        {([["news", "News and memos"], ["chat", "Channels"], ["meet", "Meetings"]] as [Tab, string][]).map(([t, n]) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => setTab(t)}>{n}</button>)}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {tab === "news" && <News id={id} manager={me.manager} setErr={setErr} pdf={pdf} company={me.company} />}
      {tab === "chat" && <Chat id={id} manager={me.manager} setErr={setErr} />}
      {tab === "meet" && <Meetings id={id} setErr={setErr} pdf={pdf} />}
    </div>
  );
}

function News({ id, manager, setErr, pdf, company }: { id: string; manager: boolean; setErr: (s: string) => void; pdf: any; company: string }) {
  const [rows, setRows] = useState<any[] | null>(null); const [f, setF] = useState<any>(null);
  const load = () => api(`/companies/${id}/posts`).then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);
  async function send() { try { await api(`/companies/${id}/posts`, "POST", { kind: f.kind, title: f.title, body: f.body, department: f.department || null, requires_ack: !!f.ack, to_members: !!f.members, to_partners: !!f.partners }); setF(null); setErr(""); load(); } catch (e) { setErr((e as Error).message); } }
  async function read(p: any) { try { await api(`/companies/${id}/posts/${p.id}/read`, "POST"); load(); } catch (e) { setErr((e as Error).message); } }
  async function del(p: any) { if (confirm("Delete this post for everyone?")) try { await api(`/companies/${id}/posts/${p.id}`, "DELETE"); load(); } catch (e) { setErr((e as Error).message); } }
  if (!rows) return <div className="skel" style={{ height: 100 }} />;
  return (
    <div>
      {manager && !f && <div style={{ display: "flex", gap: ".4rem" }}><button type="button" className="bt" onClick={() => setF({ kind: "announcement", title: "", body: "", department: "", ack: false })}>New announcement</button><button type="button" className="bt ghost" onClick={() => setF({ kind: "memo", title: "", body: "", department: "", ack: true })}>New memo</button></div>}
      {f && <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>{f.kind === "memo" ? "New memo" : "New announcement"}</h2>
        <label>Title<input value={f.title} maxLength={120} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>Message<textarea rows={6} maxLength={5000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
        <label>Department (leave empty for everyone)<input value={f.department} maxLength={80} onChange={(e) => setF({ ...f, department: e.target.value })} /></label>
        <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={!!f.members} onChange={(e) => setF({ ...f, members: e.target.checked })} />Also send to our members</label>
        <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={!!f.partners} onChange={(e) => setF({ ...f, partners: e.target.checked })} />Also send to our partners</label>
        <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={f.ack} onChange={(e) => setF({ ...f, ack: e.target.checked })} />Ask staff to confirm they have read it</label>
        <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" disabled={f.title.trim().length < 3 || !f.body.trim()} onClick={send}>Send to staff</button><button type="button" className="bt ghost" onClick={() => setF(null)}>Cancel</button></div>
      </div>}
      {!rows.length && <p className="muted">Nothing posted yet.</p>}
      {rows.map((p) => (
        <div className="card" key={p.id} style={{ marginTop: ".7rem", borderLeft: !p.read ? "4px solid #c99a2e" : undefined }}>
          <p style={{ margin: 0 }}><b>{p.title}</b> <span className="badge">{p.kind === "memo" ? "Memo" : "Announcement"}</span>{p.department && <span className="badge">{p.department}</span>}</p>
          <p className="muted" style={{ margin: ".2rem 0" }}>{p.by} · {utc(p.created).toLocaleDateString()}</p>
          <p style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
            {!p.read ? <button type="button" className="bt sm" onClick={() => read(p)}>{p.requires_ack ? "I have read this" : "Mark as read"}</button> : <span className="badge">Read</span>}
            <button type="button" className="bt ghost sm" onClick={() => pdf({ heading: p.kind === "memo" ? "Memo" : "Notice", title: p.title, meta: [`From: ${p.by}`, `Date: ${utc(p.created).toLocaleDateString("en-GB")}`, p.department ? `To: ${p.department} department` : `To: All staff of ${company}`], body: p.body }, p.title)}>Download PDF</button>
            {manager && <button type="button" className="bt ghost sm" onClick={() => del(p)}>Delete</button>}
          </div>
          {manager && <p className="muted" style={{ margin: ".5rem 0 0" }}>Read by {p.read_count} of {p.audience}{p.unread_names?.length ? `. Not yet: ${p.unread_names.join(", ")}` : ""}</p>}
        </div>))}
    </div>
  );
}

function Chat({ id, manager, setErr }: { id: string; manager: boolean; setErr: (s: string) => void }) {
  const [chs, setChs] = useState<any[]>([]); const [cur, setCur] = useState(""); const [msgs, setMsgs] = useState<any[]>([]); const [text, setText] = useState(""); const [name, setName] = useState(""); const end = useRef<HTMLDivElement>(null);
  const loadCh = () => api(`/companies/${id}/channels`).then((r) => { const l = Array.isArray(r) ? r : []; setChs(l); setCur((c) => c || l[0]?.id || ""); }).catch((e) => setErr(e.message));
  const loadMsg = () => cur && api(`/companies/${id}/channels/${cur}/messages`).then((r) => setMsgs(Array.isArray(r) ? r : [])).catch(() => undefined);
  useEffect(() => { loadCh(); /* eslint-disable-next-line */ }, [id]);
  useEffect(() => { loadMsg(); const t = setInterval(loadMsg, 8000); return () => clearInterval(t); /* eslint-disable-next-line */ }, [cur]);
  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [msgs.length]);
  async function send() { const t = text.trim(); if (!t) return; setText(""); try { await api(`/companies/${id}/channels/${cur}/messages`, "POST", { text: t }); loadMsg(); } catch (e) { setErr((e as Error).message); } }
  async function del(m: any) { try { await api(`/companies/${id}/channels/${cur}/messages/${m.id}`, "DELETE"); loadMsg(); } catch (e) { setErr((e as Error).message); } }
  async function add() { try { await api(`/companies/${id}/channels`, "POST", { name }); setName(""); loadCh(); } catch (e) { setErr((e as Error).message); } }
  return (
    <div>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>{chs.map((c) => <button key={c.id} type="button" className={cur === c.id ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => setCur(c.id)}># {c.name}</button>)}</div>
      {manager && <div style={{ display: "flex", gap: ".4rem", margin: ".6rem 0" }}><input aria-label="New channel name" placeholder="New channel, like site-visits" value={name} onChange={(e) => setName(e.target.value)} style={{ margin: 0 }} /><button type="button" className="bt ghost sm" onClick={add} disabled={name.trim().length < 2}>Add channel</button></div>}
      <div className="card" style={{ marginTop: ".6rem", maxHeight: 360, overflowY: "auto" }} aria-live="polite">
        {!msgs.length && <p className="muted">No messages yet. Say hello.</p>}
        {msgs.map((m) => <p key={m.id} style={{ margin: ".4rem 0", textAlign: m.mine ? "right" : "left" }}><span className="muted">{m.mine ? "You" : m.name} · {utc(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span><br />{m.text} {(m.mine || manager) && <button type="button" className="link" onClick={() => del(m)}>Delete</button>}</p>)}
        <div ref={end} />
      </div>
      <div style={{ display: "flex", gap: ".4rem", marginTop: ".6rem" }}><input aria-label="Message" placeholder="Write a message" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} style={{ margin: 0 }} /><button type="button" className="bt sm" onClick={send} disabled={!text.trim()}>Send</button></div>
      <p className="muted">New messages show up every few seconds while this page is open. Live chat with sound comes later.</p>
    </div>
  );
}

function Meetings({ id, setErr, pdf }: { id: string; setErr: (s: string) => void; pdf: any }) {
  const [rows, setRows] = useState<any[] | null>(null); const [staff, setStaff] = useState<any[]>([]); const [f, setF] = useState<any>(null); const [mn, setMn] = useState<any>(null);
  const load = () => api(`/companies/${id}/meetings`).then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => { load(); api(`/companies/${id}/staff`).then((r) => setStaff(Array.isArray(r?.items) ? r.items : [])).catch(() => undefined); /* eslint-disable-next-line */ }, [id]);
  const run = async (fn: () => Promise<any>) => { try { await fn(); setErr(""); load(); } catch (e) { setErr((e as Error).message); } };
  const save = () => run(async () => { const body = { title: f.title, start: f.start, minutes_long: Number(f.minutes_long) || 60, place: f.place, link: f.link, agenda: f.agenda, invitees: f.everyone ? [] : f.invitees };
    if (f.id) await api(`/companies/${id}/meetings/${f.id}`, "PUT", body); else await api(`/companies/${id}/meetings`, "POST", body); setF(null); });
  if (!rows) return <div className="skel" style={{ height: 100 }} />;
  return (
    <div>
      {!f && !mn && <button type="button" className="bt" onClick={() => setF({ title: "", start: "", minutes_long: 60, place: "", link: "", agenda: "", everyone: true, invitees: [] })}>Schedule a meeting</button>}
      {f && <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>{f.id ? "Change meeting" : "New meeting"}</h2>
        <label>Title<input value={f.title} maxLength={120} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>Date and time<input type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label>
        <label>Length in minutes<input type="number" min={5} max={720} value={f.minutes_long} onChange={(e) => setF({ ...f, minutes_long: e.target.value })} /></label>
        <label>Place<input value={f.place} maxLength={200} onChange={(e) => setF({ ...f, place: e.target.value })} /></label>
        <label>Online link (https, optional)<input value={f.link} maxLength={300} onChange={(e) => setF({ ...f, link: e.target.value })} /></label>
        <label>Agenda<textarea rows={3} maxLength={2000} value={f.agenda} onChange={(e) => setF({ ...f, agenda: e.target.value })} /></label>
        <label style={{ display: "flex", gap: ".5rem", alignItems: "center" }}><input type="checkbox" style={{ width: "auto" }} checked={f.everyone} onChange={(e) => setF({ ...f, everyone: e.target.checked })} />Invite everyone</label>
        {!f.everyone && staff.map((s) => <label key={s.username} style={{ display: "flex", gap: ".5rem", alignItems: "center", margin: ".2rem 0" }}><input type="checkbox" style={{ width: "auto" }} checked={f.invitees.includes(s.username)} onChange={(e) => setF({ ...f, invitees: e.target.checked ? [...f.invitees, s.username] : f.invitees.filter((x: string) => x !== s.username) })} />{s.name}</label>)}
        <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" disabled={f.title.trim().length < 3 || !f.start} onClick={save}>Save and invite</button><button type="button" className="bt ghost" onClick={() => setF(null)}>Cancel</button></div>
      </div>}
      {mn && <div className="card" style={{ margin: ".8rem 0" }}>
        <h2 style={{ marginTop: 0 }}>Minutes: {mn.title}</h2>
        <label>What was discussed and decided<textarea rows={6} maxLength={8000} value={mn.text} onChange={(e) => setMn({ ...mn, text: e.target.value })} /></label>
        {mn.actions.map((a: any, i: number) => <div key={i} style={{ display: "flex", gap: ".4rem" }}><input aria-label={`Action ${i + 1}`} placeholder="Action" value={a.text} onChange={(e) => setMn({ ...mn, actions: mn.actions.map((x: any, j: number) => (j === i ? { ...x, text: e.target.value } : x)) })} /><input aria-label={`Owner ${i + 1}`} placeholder="Who" value={a.owner} onChange={(e) => setMn({ ...mn, actions: mn.actions.map((x: any, j: number) => (j === i ? { ...x, owner: e.target.value } : x)) })} /></div>)}
        <button type="button" className="bt ghost sm" onClick={() => setMn({ ...mn, actions: [...mn.actions, { text: "", owner: "" }] })}>Add action item</button>
        <div style={{ display: "flex", gap: ".5rem", marginTop: ".6rem" }}><button type="button" className="bt" disabled={mn.text.trim().length < 3} onClick={() => run(async () => { await api(`/companies/${id}/meetings/${mn.id}/minutes`, "PUT", { text: mn.text, actions: mn.actions.filter((a: any) => a.text.trim()) }); setMn(null); })}>Save minutes</button><button type="button" className="bt ghost" onClick={() => setMn(null)}>Cancel</button></div>
      </div>}
      {!rows.length && <p className="muted">No meetings yet.</p>}
      {rows.map((m) => (
        <div className="card" key={m.id} style={{ marginTop: ".7rem", opacity: m.status === "cancelled" ? 0.6 : 1 }}>
          <p style={{ margin: 0 }}><b>{m.title}</b> <span className="badge">{{ scheduled: "Scheduled", held: "Held", cancelled: "Cancelled" }[m.status as string]}</span></p>
          <p className="muted" style={{ margin: ".2rem 0" }}>{when(m.start)} · {m.minutes_long} min{m.place && ` · ${m.place}`} · by {m.by} · {m.everyone ? "everyone" : `${m.invitees.length} invited`}</p>
          {m.agenda && <p style={{ whiteSpace: "pre-wrap", margin: ".3rem 0" }}>{m.agenda}</p>}
          {m.link && <p style={{ margin: ".3rem 0" }}><a href={m.link} target="_blank" rel="noreferrer">Join online</a></p>}
          {m.status === "scheduled" && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
            {["yes", "maybe", "no"].map((a) => <button key={a} type="button" className={m.my_rsvp === a ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => run(() => api(`/companies/${id}/meetings/${m.id}/rsvp`, "POST", { answer: a }))}>{a === "yes" ? "I will come" : a === "no" ? "Cannot come" : "Maybe"}</button>)}
            <span className="muted">{Object.values(m.rsvp).filter((x) => x === "yes").length} coming</span></div>}
          {m.minutes && <div style={{ marginTop: ".5rem" }}><b>Minutes</b><p style={{ whiteSpace: "pre-wrap", margin: ".3rem 0" }}>{m.minutes.text}</p>{m.minutes.actions.map((a: any, i: number) => <p key={i} style={{ margin: ".1rem 0" }}>• {a.text}{a.owner && <span className="muted"> ({a.owner})</span>}</p>)}</div>}
          <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap", marginTop: ".5rem" }}>
            {m.can_edit && m.status !== "cancelled" && <button type="button" className="bt ghost sm" onClick={() => setMn({ id: m.id, title: m.title, text: m.minutes?.text || "", actions: m.minutes?.actions?.length ? m.minutes.actions : [{ text: "", owner: "" }] })}>{m.minutes ? "Edit minutes" : "Write minutes"}</button>}
            {m.minutes && <button type="button" className="bt ghost sm" onClick={() => pdf({ heading: "Minutes of meeting", title: m.title, meta: [`Date: ${when(m.start)}`, m.place && `Place: ${m.place}`, `Organiser: ${m.by}`].filter(Boolean), body: m.minutes.text, actions: m.minutes.actions }, `minutes-${m.title}`)}>Download minutes PDF</button>}
            {m.can_edit && m.status === "scheduled" && <button type="button" className="bt ghost sm" onClick={() => setF({ id: m.id, title: m.title, start: m.start, minutes_long: m.minutes_long, place: m.place, link: m.link, agenda: m.agenda, everyone: m.everyone, invitees: staff.filter((s) => m.invitees.includes(s.name)).map((s) => s.username) })}>Change</button>}
            {m.can_edit && <button type="button" className="bt ghost sm" onClick={() => confirm(m.status === "scheduled" ? "Cancel this meeting and tell everyone?" : "Delete this meeting and its minutes?") && run(() => api(`/companies/${id}/meetings/${m.id}`, "DELETE"))}>{m.status === "scheduled" ? "Cancel meeting" : "Delete"}</button>}
          </div>
        </div>))}
    </div>
  );
}
