"use client";
import BackLink from "../../../../components/BackLink";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";
import { downloadDoc } from "../../../../components/DocCard";

type Item = { desc: string; qty: number | string; price: number | string };
const blank = () => ({ kind: "quote", customer_name: "", customer_contact: "", request: "", items: [{ desc: "", qty: 1, price: 0 }] as Item[], vat: 0, notes: "", due: "" });

export default function Docs() {
  const params = useParams() as { slug: string };
  const slug = params.slug;
  const [rows, setRows] = useState<any[] | null>(null); const [reqs, setReqs] = useState<any[]>([]);
  const [form, setForm] = useState<(ReturnType<typeof blank> & { id?: string }) | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [filter, setFilter] = useState("");
  const load = () => api(`/businesses/${slug}/docs${filter ? `?kind=${filter}` : ""}`).then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => { setErr(e.message); setRows([]); });
  useEffect(() => {
    try { if (!localStorage.getItem("token")) { location.replace(`/login?next=/business/${slug}/docs`); return; } } catch { /* storage blocked */ }
    api(`/businesses/${slug}/requests`).then((r) => setReqs(Array.isArray(r) ? r : [])).catch(() => setReqs([]));
  }, [slug]);
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug, filter]);
  const act = async (fn: () => Promise<any>) => { setErr(""); try { await fn(); load(); } catch (e) { setErr((e as Error).message); } };
  async function save() {
    if (!form) return; setBusy(true); setErr("");
    const body = { kind: form.kind, customer_name: form.customer_name, customer_contact: form.customer_contact, request: form.request || null, vat: Number(form.vat) || 0, notes: form.notes, due: form.due || null,
      items: form.items.map((i) => ({ desc: i.desc, qty: Number(i.qty), price: Number(i.price) })) };
    try { if (form.id) await api(`/businesses/${slug}/docs/${form.id}`, "PUT", body); else await api(`/businesses/${slug}/docs`, "POST", body); setForm(null); load(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const setItem = (i: number, k: keyof Item, v: string) => form && setForm({ ...form, items: form.items.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const sub = form ? form.items.reduce((a, i) => a + (Number(i.qty) || 0) * (Number(i.price) || 0), 0) : 0;
  async function pdf(id: string) { try { await downloadDoc(await api(`/businesses/${slug}/docs/${id}`)); } catch (e) { setErr((e as Error).message); } }
  if (!rows) return <div className="wide"><div className="skel" style={{ height: 140 }} /></div>;
  return (
    <div className="wide">
      <p style={{ margin: 0 }}><BackLink href={`/business/${slug}`}>← Manage page</BackLink></p>
      <h1>Quotes and invoices</h1>
      <p className="muted">Make a quote or invoice in your brand, send it to a customer who asked for work, and download it as a PDF. Officials does not take payments, so mark an invoice paid yourself when you are paid.</p>
      {err && <p className="err" role="alert">{err}</p>}
      {!form && <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
        <button type="button" className="bt" onClick={() => setForm({ ...blank(), kind: "quote" })}>New quote</button><button type="button" className="bt ghost" onClick={() => setForm({ ...blank(), kind: "invoice" })}>New invoice</button>
        {[["", "All"], ["quote", "Quotes"], ["invoice", "Invoices"]].map(([k, n]) => <button key={k} type="button" className={filter === k ? "bt sm" : "bt ghost sm"} style={{ margin: 0 }} onClick={() => setFilter(k)}>{n}</button>)}</div>}
      {form && (
        <div className="card" style={{ margin: ".8rem 0" }}>
          <h2 style={{ marginTop: 0 }}>{form.id ? "Edit" : "New"} {form.kind}</h2>
          <label>Customer name<input value={form.customer_name} maxLength={100} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} /></label>
          <label>Phone or email (optional)<input value={form.customer_contact} maxLength={120} onChange={(e) => setForm({ ...form, customer_contact: e.target.value })} /></label>
          <label>For a request on Officials (optional, so the customer sees it)<select value={form.request} onChange={(e) => { const r = reqs.find((x) => x.id === e.target.value); setForm({ ...form, request: e.target.value, customer_name: form.customer_name || r?.customer || "" }); }}>
            <option value="">Not linked</option>{reqs.map((r) => <option key={r.id} value={r.id}>{r.customer}: {r.text.slice(0, 40)}</option>)}</select></label>
          {form.items.map((it, i) => (
            <div key={i} style={{ borderTop: "1px solid #e1e8e5", paddingTop: ".5rem", marginTop: ".5rem" }}>
              <label>Item {i + 1}<input value={it.desc} maxLength={200} onChange={(e) => setItem(i, "desc", e.target.value)} /></label>
              <div style={{ display: "flex", gap: ".5rem" }}><label style={{ flex: 1 }}>Quantity<input type="number" min={0} step="any" value={it.qty} onChange={(e) => setItem(i, "qty", e.target.value)} /></label>
                <label style={{ flex: 2 }}>Price each (NGN)<input type="number" min={0} step="any" value={it.price} onChange={(e) => setItem(i, "price", e.target.value)} /></label></div>
              {form.items.length > 1 && <button type="button" className="link" onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== i) })}>Remove item</button>}
            </div>))}
          <button type="button" className="bt ghost sm" style={{ marginTop: ".5rem" }} onClick={() => setForm({ ...form, items: [...form.items, { desc: "", qty: 1, price: 0 }] })} disabled={form.items.length >= 30}>Add item</button>
          <label>VAT percent (0 if none)<input type="number" min={0} max={20} step="any" value={form.vat} onChange={(e) => setForm({ ...form, vat: e.target.value as any })} /></label>
          <label>{form.kind === "invoice" ? "Payment due date" : "Valid until"} (optional)<input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></label>
          <label>Notes (bank details, terms)<textarea rows={3} maxLength={600} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <p><b>Total before VAT: NGN {sub.toLocaleString("en-NG", { minimumFractionDigits: 2 })}</b></p>
          <div style={{ display: "flex", gap: ".5rem" }}><button type="button" className="bt" disabled={busy || !form.customer_name.trim() || form.items.some((i) => !i.desc.trim())} onClick={save}>Save draft</button><button type="button" className="bt ghost" onClick={() => setForm(null)}>Cancel</button></div>
        </div>)}
      {!rows.length && !form && <p className="muted">Nothing here yet.</p>}
      {rows.map((d) => {
        return (
          <div className="card" key={d.id} style={{ marginTop: ".7rem" }}>
            <p style={{ margin: 0 }}><b>{d.number}</b> <span className="badge">{({ draft: "Draft", sent: "Sent", accepted: "Accepted", declined: "Declined", paid: "Paid", cancelled: "Cancelled" } as any)[d.status]}</span> <span className="muted">{d.kind === "quote" ? "Quote" : "Invoice"} · {d.customer_name}</span></p>
            <p style={{ margin: ".3rem 0" }}>NGN {d.total.toLocaleString("en-NG", { minimumFractionDigits: 2 })}{d.request && <span className="muted"> · linked to a request</span>}</p>
            <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
              <button type="button" className="bt ghost sm" onClick={() => pdf(d.id)}>Download PDF</button>
              {d.status === "draft" && <><button type="button" className="bt ghost sm" onClick={() => setForm({ id: d.id, kind: d.kind, customer_name: d.customer_name, customer_contact: d.customer_contact, request: d.request || "", items: d.items, vat: d.vat, notes: d.notes, due: d.due || "" })}>Edit</button>
                <button type="button" className="bt sm" onClick={() => act(() => api(`/businesses/${slug}/docs/${d.id}/status`, "PUT", { status: "sent" }))}>Mark as sent</button>
                <button type="button" className="bt ghost sm" onClick={() => confirm("Delete this draft?") && act(() => api(`/businesses/${slug}/docs/${d.id}`, "DELETE"))}>Delete</button></>}
              {d.status === "sent" && d.kind === "invoice" && <button type="button" className="bt sm" onClick={() => act(() => api(`/businesses/${slug}/docs/${d.id}/status`, "PUT", { status: "paid" }))}>Mark as paid</button>}
              {(d.status === "sent") && <button type="button" className="bt ghost sm" onClick={() => confirm("Cancel it?") && act(() => api(`/businesses/${slug}/docs/${d.id}/status`, "PUT", { status: "cancelled" }))}>Cancel</button>}
              {d.kind === "quote" && d.status === "accepted" && <button type="button" className="bt sm" onClick={() => act(() => api(`/businesses/${slug}/docs/${d.id}/invoice`, "POST"))}>Make invoice</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
