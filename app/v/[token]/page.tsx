"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import VerifiedBadge from "../../../components/VerifiedBadge";

const WHY: Record<string, string> = { revoked: "This card has been cancelled.", expired: "This card has expired.", left: "This person is no longer staff here.", not_found: "We do not know this card." };
export default function VerifyCard() {
  const params = useParams() as { token: string };
  const [v, setV] = useState<any>(null); const [err, setErr] = useState("");
  useEffect(() => { api(`/verify/card/${params.token}`).then(setV).catch((e) => setErr(e.message)); }, [params.token]);
  if (err) return <div className="wide"><p className="err" role="alert">{err}</p></div>;
  if (!v) return <div className="wide"><div className="skel" style={{ height: 160 }} /></div>;
  return (
    <div className="wide" style={{ maxWidth: 420 }}>
      <div className="card" style={{ textAlign: "center", borderColor: v.valid ? "#0f6b56" : "#b3261e", borderWidth: 2 }}>
        <p role="status" style={{ fontSize: "1.3rem", fontWeight: 700, margin: 0, color: v.valid ? "#0f6b56" : "#b3261e" }}>{v.valid ? "Valid staff ID" : "Not valid"}</p>
        {!v.valid && <p>{WHY[v.reason] || WHY.not_found}</p>}
        {v.valid && <>
          {v.photo && <img src={v.photo} alt="" width={110} height={110} style={{ borderRadius: "50%", objectFit: "cover", margin: ".8rem 0" }} />}
          <h1 style={{ margin: ".2rem 0" }}>{v.name}</h1>
          <p style={{ margin: 0 }}>{[v.position, v.department].filter(Boolean).join(" · ")}</p>
        </>}
        {v.company && <p style={{ marginTop: ".8rem" }}><b>{v.company}</b><VerifiedBadge on={v.company_verified} /></p>}
        {v.staff_no && <p className="muted" style={{ margin: 0 }}>Staff no. {v.staff_no} · expires {v.expires}</p>}
        {v.company_page && <p><a href={`/c/${v.company_page}`}>View company page</a></p>}
      </div>
      <p className="muted" style={{ textAlign: "center" }}>Checked live by Officials. A cancelled or expired card shows as not valid.</p>
    </div>
  );
}
