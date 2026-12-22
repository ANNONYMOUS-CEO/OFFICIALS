import { toJpeg } from "./scan";
export type Photo = { id: string; canvas: HTMLCanvasElement; caption: string; stage: "before" | "during" | "after" };
export type Project = { name: string; client: string; place: string; start: string; end: string; value: string; status: string; summary: string; scope: string; result: string; prepared: string; signer: string; role: string; accent: string; photos: Photo[] };
const rgb = (hex: string): [number, number, number] => { const n = parseInt((/^#?([0-9a-f]{6})$/i.exec(hex) || ["", "0f6b56"])[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const STAGE: Record<string, string> = { before: "Before", during: "During the work", after: "Completed" };

export async function projectPdf(p: Project): Promise<Blob> {
  const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: "a4", compress: true }); const W = 210, H = 297, M = 16, acc = rgb(p.accent);
  const order = ["before", "during", "after"]; const photos = [...p.photos].sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
  const img = (ph: Photo, x: number, y: number, bw: number, bh: number) => { const r = ph.canvas.width / ph.canvas.height; let w = bw, h = bw / r; if (h > bh) { h = bh; w = bh * r; } doc.addImage(toJpeg(ph.canvas, 1400, 0.8), "JPEG", x + (bw - w) / 2, y + (bh - h) / 2, w, h, undefined, "FAST"); };
  // cover
  doc.setFillColor(...acc); doc.rect(0, 0, W, 112, "F"); doc.setFillColor(201, 154, 46); doc.rect(0, 112, W, 2.5, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.text("PROJECT DOCUMENTATION", M, 28);
  doc.setFont("helvetica", "bold"); doc.setFontSize(27); const tl = doc.splitTextToSize(p.name || "Project", W - 2 * M) as string[]; doc.text(tl, M, 50);
  doc.setFont("helvetica", "normal"); doc.setFontSize(14); const sub = [p.client && `Client: ${p.client}`, p.place].filter(Boolean).join("  ·  "); if (sub) doc.text(doc.splitTextToSize(sub, W - 2 * M) as string[], M, 50 + tl.length * 11 + 6);
  const hero = photos.find((x) => x.stage === "after") || photos[0]; if (hero) img(hero, M, 124, W - 2 * M, 130);
  doc.setTextColor(110, 120, 116); doc.setFontSize(10); doc.text([p.prepared && `Prepared by ${p.prepared}`, new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" })].filter(Boolean).join("  ·  "), M, H - 14);
  // details
  doc.addPage(); let y = 26; doc.setTextColor(...acc); doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text("Project details", M, y); y += 4; doc.setDrawColor(201, 154, 46); doc.setLineWidth(0.7); doc.line(M, y, M + 34, y); y += 10;
  const facts: [string, string][] = [["Client", p.client], ["Location", p.place], ["Start", p.start], ["Completion", p.end], ["Contract value", p.value], ["Status", p.status]]; doc.setFontSize(11);
  facts.filter(([, v]) => v.trim()).forEach(([k, v]) => { doc.setFont("helvetica", "bold"); doc.setTextColor(90, 100, 96); doc.text(k, M, y); doc.setFont("helvetica", "normal"); doc.setTextColor(30, 40, 36); doc.text(doc.splitTextToSize(v, W - 2 * M - 42) as string[], M + 42, y); y += 7.5; });
  const block = (title: string, text: string, bullets = false) => { if (!text.trim()) return; y += 5; if (y > H - 50) { doc.addPage(); y = 26; } doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...acc); doc.text(title, M, y); y += 7; doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(30, 40, 36);
    const lines = bullets ? text.split(/\n+/).map((l) => l.trim()).filter(Boolean).flatMap((l) => (doc.splitTextToSize(l, W - 2 * M - 6) as string[]).map((t, i) => (i ? "   " : "•  ") + t)) : (doc.splitTextToSize(text, W - 2 * M) as string[]);
    lines.forEach((l) => { if (y > H - 22) { doc.addPage(); y = 26; } doc.text(l, M, y); y += 5.6; }); };
  block("Summary", p.summary); block("Scope of work", p.scope, true); block("Result and handover", p.result);
  // photos, two per page, in the order before, during, completed
  const per = 2; for (let i = 0; i < photos.length; i += per) {
    doc.addPage(); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...acc); doc.text("Photographs", M, 22);
    photos.slice(i, i + per).forEach((ph, k) => { const top = 30 + k * 125; img(ph, M, top, W - 2 * M, 98); doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...acc); doc.text(STAGE[ph.stage].toUpperCase(), M, top + 104); doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(30, 40, 36); doc.text(doc.splitTextToSize(ph.caption || "", W - 2 * M) as string[], M, top + 110); });
  }
  // sign-off
  if (p.signer.trim()) { doc.addPage(); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...acc); doc.text("Completion sign-off", M, 26); doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(30, 40, 36);
    doc.text(doc.splitTextToSize(`This confirms that the work described in this document on "${p.name}" was carried out and handed over.`, W - 2 * M) as string[], M, 38);
    doc.setDrawColor(120, 130, 126); doc.setLineWidth(0.3); doc.line(M, 90, M + 70, 90); doc.line(W - M - 70, 90, W - M, 90); doc.setFontSize(10); doc.text(p.signer + (p.role ? `, ${p.role}` : ""), M, 96); doc.text("Date", W - M - 70, 96); doc.text("Signature", M, 86); }
  const n = doc.getNumberOfPages(); for (let i = 2; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(130, 140, 136); doc.text(`${p.name}  ·  ${i} / ${n}`, W / 2, H - 7, { align: "center" }); }
  return doc.output("blob");
}
