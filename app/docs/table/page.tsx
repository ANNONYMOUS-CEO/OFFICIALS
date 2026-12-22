"use client";
import TableBuilder from "../../../components/TableBuilder";

export default function TablePage() {
  return (
    <main className="wrap" style={{ maxWidth: 760 }}>
      <h1>Table maker</h1>
      <p className="muted">Pick what it is for, say or type the rows, and the totals add up by themselves. Then save it, download it, or put it in a document.</p>
      <TableBuilder mode="page" />
    </main>
  );
}
