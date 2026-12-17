"use client";
import { buildDoc, naira, type DocData } from "../lib/invoice";

export const DOC_STATUS: Record<string, string> = { draft: "Draft", sent: "Sent", accepted: "Accepted", declined: "Declined", paid: "Paid", cancelled: "Cancelled" };
export async function downloadDoc(d: DocData) { const doc = await buildDoc(d); doc.save(`${d.number}.pdf`); }
export default function DocCard({ d, children }: { d: DocData & { id: string }; children?: React.ReactNode }) {
  return (
    <div className="card" style={{ marginTop: ".7rem" }}>
      <p style={{ margin: 0 }}><b>{d.number}</b> <span className="badge">{DOC_STATUS[d.status] || d.status}</span> <span className="muted">{d.kind === "quote" ? "Quote" : "Invoice"} · {d.customer_name}</span></p>
      <p style={{ margin: ".3rem 0" }}>{naira(d.total)}{d.due && <span className="muted"> · due {d.due}</span>}</p>
      <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}><button type="button" className="bt ghost sm" onClick={() => downloadDoc(d)}>Download PDF</button>{children}</div>
    </div>
  );
}
