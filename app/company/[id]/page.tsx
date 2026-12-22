"use client";
import { utc } from "../../../lib/time";
import VoiceBar from "../../../components/VoiceBar";
import { useParams } from "next/navigation";
import GetVerified from "../../../components/GetVerified";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../lib/api";
import { drawStamp } from "../../../lib/stamp";

const ROLE: Record<string, string> = { admin: "Admin", hr: "HR", approver: "Approver", member: "Member" };
const ROLE_HELP = "HR can post jobs, review applicants and invite people. Approvers can add the company stamp when approving letters.";
const STATUS: Record<string, string> = { pending: "Waiting", approved: "Approved", rejected: "Rejected", withdrawn: "Withdrawn" };

export default function CompanyPage() {
  const params = useParams() as { id: string };
  const id = params.id;
  const [c, setC] = useState<any>(null);
  const [box, setBox] = useState<"inbox" | "sent">("inbox");
  const [letters, setLetters] = useState<any[] | null>(null);
  const [invite, setInvite] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [centre, setCentre] = useState("");
  const [note, setNote] = useState("");
  const stamp = useRef<HTMLCanvasElement>(null);
  const load = () => api(`/companies/${id}`).then(setC).catch((e) => setNote(e.message));
  useEffect(() => { load(); }, [id]);
  useEffect(() => { setLetters(null); api(`/companies/${id}/letters?box=${box}`).then(setLetters).catch(() => setLetters([])); }, [id, box]);
  useEffect(() => { if (c?.is_admin && stamp.current) drawStamp(stamp.current, c.name, centre); }, [c, centre]);
  if (!c) return <p>{note || "Loading company"}</p>;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    try { await api(`/companies/${id}/invite`, "POST", { username: invite.trim().toLowerCase(), role: inviteRole }); setInvite(""); setInviteRole("member"); setNote("Invitation sent"); load(); }
    catch (err) { setNote((err as Error).message); }
  }
  async function remove(username: string) {
    if (!confirm(`Remove ${username}?`)) return;
    try { await api(`/companies/${id}/members/${username}`, "DELETE"); load(); } catch (err) { setNote((err as Error).message); }
  }
  async function changeRole(username: string, role: string) {
    try { await api(`/companies/${id}/members/${username}/role`, "PUT", { role }); setNote("Role saved"); load(); } catch (err) { setNote((err as Error).message); }
  }
  async function saveStamp() {
    try { await api(`/companies/${id}/stamp`, "PUT", { data: stamp.current!.toDataURL("image/png") }); setNote("Stamp saved"); load(); }
    catch (err) { setNote((err as Error).message); }
  }

  return (
    <>
      <h1>{c.name}</h1>
      <nav><a href={`/company/${id}/hub`}>Company hub</a><a href={`/company/${id}/links`}>Members and partners</a><a href={`/company/${id}/staff`}>Staff and ID cards</a><a href={`/company/${id}/profile`}>Profile and documents</a><a href="/company">All companies</a><a href="/signature">My signature</a></nav>
      <a className="btn" href={`/company/${id}/new`}>Write a letter for approval</a>
      {c.can_hire && <a className="btn" href={`/company/${id}/jobs`}>Jobs and hiring</a>}
      <p>
        <button className={box === "inbox" ? "" : "link"} onClick={() => setBox("inbox")}>Waiting for me</button>{" "}
        <button className={box === "sent" ? "" : "link"} onClick={() => setBox("sent")}>Sent by me</button>
      </p>
      {letters === null && <p>Loading letters</p>}
      {letters?.length === 0 && <p>{box === "inbox" ? "No letters have been sent to you." : "You have not sent any letters."}</p>}
      {letters?.map((l) => (
        <a key={l.id} href={`/company/${id}/letter/${l.id}`} style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row"><strong>{l.subject}</strong> <span className="badge">{STATUS[l.status]}</span><br />
            <span className="muted">{box === "inbox" ? `From ${l.from_name}` : `To ${l.to_name}`} | {utc(l.created).toLocaleDateString()}</span></div>
        </a>
      ))}

      <h2>Members</h2>
      {c.members.map((m: any) => (
        <div className="row" key={m.username}>
          {m.full_name || m.username} <span className="muted">@{m.username}</span> {m.role !== "member" && <span className="badge">{ROLE[m.role]}</span>} {m.status === "invited" && <span className="badge">Invited</span>}
          {!m.owner && c.is_admin && (
            <>
              <label style={{ display: "inline-block", margin: "0 .6rem" }}>
                <select aria-label={`Role of ${m.username}`} value={m.role} onChange={(e) => changeRole(m.username, e.target.value)} style={{ width: "auto", display: "inline-block", padding: ".3rem .6rem" }}>
                  <option value="member">Member</option><option value="hr">HR</option><option value="approver">Approver</option>
                </select>
              </label>
              <button className="link" onClick={() => remove(m.username)}>Remove</button>
            </>
          )}
        </div>
      ))}
      {c.can_hire && (
        <form onSubmit={send}>
          <label>Invite someone by username<input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="their Officials username" /></label>
          {c.is_admin && (
            <label>Their role
              <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                <option value="member">Member</option><option value="hr">HR</option><option value="approver">Approver</option>
              </select>
            </label>
          )}
          {c.is_admin && <p className="muted" style={{ fontSize: ".85rem" }}>{ROLE_HELP}</p>}
          <button>Send invitation</button>
        </form>
      )}

      {c.is_admin && (
        <>
          <h2>Company stamp</h2>
          <p className="muted">A digital stamp made from your company name. It is not a registered seal.</p>
          <canvas ref={stamp} style={{ width: 180, height: 180 }} />
          <label>Text in the middle (for example RC number or city)<textarea rows={2} value={centre} onChange={(e) => setCentre(e.target.value)} /><VoiceBar value={centre} onChange={(v) => { setCentre(v); }} showResult={false} /></label>
          <button onClick={saveStamp}>Save stamp</button>
          {c.stamp && <p>A stamp is saved. Saving again replaces it.</p>}
        </>
      )}
      {c.is_admin && <GetVerified kind="c" refId={id} verified={!!c.verified} />}
      <p role="status">{note}</p>
    </>
  );
}
