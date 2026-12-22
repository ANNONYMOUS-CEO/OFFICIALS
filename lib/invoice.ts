import { utc } from "./time";
// Quote or invoice as a branded PDF (jsPDF). Amounts are written as "NGN 1,234.50" because the standard PDF fonts have no naira sign.
export type DocData = {
  kind: "quote" | "invoice"; number: string; created: string; due?: string | null; status: string; customer_name: string; customer_contact?: string; items: { desc: string; qty: number; price: number }[];
  vat: number; subtotal: number; vat_amount: number; total: number; notes?: string; from_quote?: string | null;
  seller: { name: string; logo?: string | null; address?: string; phone?: string; email?: string; primary: string; secondary: string; font?: string };
};
const rgb = (h: string): [number, number, number] => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0x0f6b56; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const naira = (n: number) => "NGN " + n.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function picture(src?: string | null): Promise<{ url: string; w: number; h: number } | null> {
  if (!src) return null;
  return new Promise((res) => { const i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = "anonymous";
    i.onload = () => { try { const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d")!.drawImage(i, 0, 0); res({ url: c.toDataURL("image/png"), w: c.width, h: c.height }); } catch { res(null); } };
    i.onerror = () => res(null); i.src = src; });
}

export async function buildDoc(d: DocData) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" }); const W = 210, M = 18;
  const P = rgb(d.seller.primary), S = rgb(d.seller.secondary); const font = /fraunces|georgia|times/i.test(d.seller.font || "") ? "times" : "helvetica";
  const logo = await picture(d.seller.logo);
  const title = d.kind === "quote" ? "QUOTATION" : "INVOICE";
  doc.setFillColor(...P); doc.rect(0, 0, W, 12, "F"); doc.setFillColor(...S); doc.rect(0, 12, W, 1.5, "F");
  let y = 26;
  if (logo) { const k = Math.min(24 / logo.w, 24 / logo.h); doc.addImage(logo.url, "PNG", M, y - 6, logo.w * k, logo.h * k); }
  const x0 = logo ? M + 30 : M;
  doc.setFont(font, "bold"); doc.setFontSize(16); doc.setTextColor(...P); doc.text(d.seller.name, x0, y + 2);
  doc.setFont(font, "normal"); doc.setFontSize(9); doc.setTextColor(90, 107, 101);
  [d.seller.address, d.seller.phone, d.seller.email].filter(Boolean).forEach((t, i) => doc.text(String(t), x0, y + 8 + i * 4.5));
  doc.setFont(font, "bold"); doc.setFontSize(22); doc.setTextColor(...P); doc.text(title, W - M, y + 2, { align: "right" });
  doc.setFont(font, "normal"); doc.setFontSize(10); doc.setTextColor(30, 43, 38);
  doc.text(`No. ${d.number}`, W - M, y + 9, { align: "right" }); doc.text(`Date: ${utc(d.created).toLocaleDateString("en-GB")}`, W - M, y + 14, { align: "right" });
  if (d.due) doc.text(`Due: ${utc(d.due).toLocaleDateString("en-GB")}`, W - M, y + 19, { align: "right" });
  if (d.from_quote) doc.text(`From quote ${d.from_quote}`, W - M, y + (d.due ? 24 : 19), { align: "right" });
  y = 62; doc.setDrawColor(...S); doc.setLineWidth(0.6); doc.line(M, y - 6, W - M, y - 6);
  doc.setFont(font, "bold"); doc.setFontSize(9); doc.setTextColor(90, 107, 101); doc.text(d.kind === "quote" ? "PREPARED FOR" : "BILL TO", M, y);
  doc.setFont(font, "bold"); doc.setFontSize(12); doc.setTextColor(30, 43, 38); doc.text(d.customer_name, M, y + 6);
  if (d.customer_contact) { doc.setFont(font, "normal"); doc.setFontSize(10); doc.text(d.customer_contact, M, y + 11.5); }
  y = 86;
  const head = () => { doc.setFillColor(...P); doc.rect(M, y, W - 2 * M, 8, "F"); doc.setFont(font, "bold"); doc.setFontSize(9.5); doc.setTextColor(255, 255, 255);
    doc.text("Description", M + 3, y + 5.4); doc.text("Qty", 118, y + 5.4, { align: "right" }); doc.text("Unit price", 152, y + 5.4, { align: "right" }); doc.text("Amount", W - M - 3, y + 5.4, { align: "right" }); y += 8; };
  head();
  for (const it of d.items) {
    const lines = doc.splitTextToSize(it.desc, 88) as string[]; const h = Math.max(8, lines.length * 4.6 + 3.5);
    if (y + h > 255) { doc.addPage(); y = 20; head(); }
    doc.setFont(font, "normal"); doc.setFontSize(10); doc.setTextColor(30, 43, 38); doc.text(lines, M + 3, y + 5.2);
    doc.text(String(it.qty), 118, y + 5.2, { align: "right" }); doc.text(naira(it.price), 152, y + 5.2, { align: "right" }); doc.text(naira(Math.round(it.qty * it.price * 100) / 100), W - M - 3, y + 5.2, { align: "right" });
    doc.setDrawColor(214, 223, 219); doc.setLineWidth(0.2); doc.line(M, y + h, W - M, y + h); y += h;
  }
  if (y > 235) { doc.addPage(); y = 20; }
  y += 6; doc.setFont(font, "normal"); doc.setFontSize(10.5);
  doc.text("Subtotal", 140, y, { align: "right" }); doc.text(naira(d.subtotal), W - M, y, { align: "right" }); y += 6;
  if (d.vat) { doc.text(`VAT (${d.vat}%)`, 140, y, { align: "right" }); doc.text(naira(d.vat_amount), W - M, y, { align: "right" }); y += 6; }
  doc.setFont(font, "bold"); doc.setFontSize(13); doc.setTextColor(...P); doc.text("Total", 140, y + 2, { align: "right" }); doc.text(naira(d.total), W - M, y + 2, { align: "right" }); y += 14;
  if (d.notes) { doc.setFont(font, "bold"); doc.setFontSize(9); doc.setTextColor(90, 107, 101); doc.text("NOTES", M, y); doc.setFont(font, "normal"); doc.setFontSize(10); doc.setTextColor(30, 43, 38); doc.text(doc.splitTextToSize(d.notes, W - 2 * M), M, y + 5.5); }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont(font, "normal"); doc.setFontSize(8); doc.setTextColor(90, 107, 101); doc.text(`${d.seller.name} | ${d.number} | Page ${i} of ${n} | Made with Officials`, W / 2, 288, { align: "center" }); }
  return doc;
}
