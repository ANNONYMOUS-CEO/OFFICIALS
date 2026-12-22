"use client";
import { utc } from "../../../lib/time";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";

export default function Verify() {
  const params = useParams() as { ref: string };
  const [v, setV] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { api(`/verify/${params.ref}`).then(setV).catch((e) => setError(e.message)); }, [params.ref]);
  if (error) return <><h1>Letter check</h1><p>{error}. This letter may not be genuine.</p></>;
  if (!v) return <p>Checking</p>;
  return (
    <div className="card">
      <h1>Letter check</h1>
      <p>Reference <strong>{v.ref}</strong></p>
      <p>Company: {v.company_name}</p>
      <p>Status: <strong>{{ pending: "Waiting for approval", approved: "Approved", rejected: "Rejected", withdrawn: "Withdrawn" }[v.status as string]}</strong></p>
      {v.decided_by && <p>Decided by {v.decided_by} on {utc(v.decided_at).toLocaleString()}</p>}
      <p className="muted">Compare this with the printed letter. If the status or the name differs, the letter may have been changed.</p>
    </div>
  );
}
