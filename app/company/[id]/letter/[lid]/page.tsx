"use client";
import { utc } from "../../../../../lib/time";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api } from "../../../../../lib/api";

export default function LetterPage() {
  const params = useParams() as { id: string; lid: string };
  const base = `/companies/${params.id}/letters/${params.lid}`;
  const [l, setL] = useState<any>(null);
  const [qr, setQr] = useState("");
  const [comment, setComment] = useState("");
  const [sign, setSign] = useState(true);
  const [stamp, setStamp] = useState(false);
  const [note, setNote] = useState("");
  const load = () => api(base).then(setL).catch((e) => setNote(e.message));
  useEffect(() => { load(); }, [params.lid]);
  useEffect(() => { if (l?.ref) QRCode.toDataURL(`${location.origin}/verify/${l.ref}`, { width: 160, margin: 1 }).then(setQr); }, [l?.ref]);
  if (!l) return <p>{note || "Loading letter"}</p>;

  async function decide(approve: boolean) {
    try { await api(`${base}/decide`, "POST", { approve, comment, sign: approve && sign, stamp: approve && stamp }); setNote(""); load(); }
    catch (e) { setNote((e as Error).message); }
  }
  async function withdraw() { try { await api(`${base}/withdraw`, "POST"); load(); } catch (e) { setNote((e as Error).message); } }
  const approved = l.status === "approved";

  return (
    <>
      <div className="noprint">
        <nav><a href={`/company/${params.id}`}>Back to company</a></nav>
        <p>Status: <span className="badge">{{ pending: "Waiting for approval", approved: "Approved", rejected: "Rejected", withdrawn: "Withdrawn" }[l.status as string]}</span></p>
        {l.status === "rejected" && l.comment && <p>Reason given: {l.comment}</p>}
      </div>
      <div className="paper" style={{ position: "relative" }}>
        <h2 style={{ margin: 0 }}>{l.company_name}</h2>
        <p className="muted">Ref {l.ref} | {utc(l.created).toLocaleDateString()}</p>
        <p>To: {l.to_name}<br />From: {l.from_name}</p>
        <p><strong>{l.subject}</strong></p>
        <div>{l.body}</div>
        {approved && (
          <div style={{ marginTop: 40, display: "flex", alignItems: "flex-end", gap: 24, flexWrap: "wrap", whiteSpace: "normal" }}>
            <div>
              {l.signature && <img src={l.signature} alt="Signature" style={{ maxHeight: 90, maxWidth: 260, display: "block" }} />}
              <div style={{ borderTop: "1px solid #111", paddingTop: 4 }}>Approved by {l.decided_by}<br />{utc(l.decided_at).toLocaleString()}</div>
              {l.comment && <div className="muted">Note: {l.comment}</div>}
            </div>
            {l.stamp && <img src={l.stamp} alt="Company stamp" style={{ width: 150, transform: "rotate(-8deg)", opacity: 0.9 }} />}
            {qr && <div style={{ textAlign: "center" }}><img src={qr} alt="QR code to check this letter" width={110} height={110} /><div style={{ fontSize: 12 }}>Scan to check this letter</div></div>}
          </div>
        )}
      </div>
      <div className="noprint">
        {approved && <button onClick={() => window.print()}>Print or save as PDF</button>}
        {l.can_decide && (
          <div className="row">
            <h3>Your decision</h3>
            <label>Note (optional)<textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
            <label><input type="checkbox" checked={sign} onChange={(e) => setSign(e.target.checked)} />Sign with my signature</label>
            {sign && !l.has_signature && <p>You have no signature yet. <a href="/signature">Add your signature</a> first.</p>}
            {l.can_stamp && <label><input type="checkbox" checked={stamp} onChange={(e) => setStamp(e.target.checked)} />Add the company stamp</label>}
            <button onClick={() => decide(true)}>Approve</button> <button className="link" onClick={() => decide(false)}>Reject</button>
          </div>
        )}
        {l.can_withdraw && <button className="link" onClick={withdraw}>Withdraw this letter</button>}
        <p role="alert">{note}</p>
      </div>
    </>
  );
}
