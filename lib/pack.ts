// Branded company pack: cover page, contents, letterhead pages and an optional stamp, all in one PDF.
// Built with jsPDF in the browser from the company's own profile, so nothing is uploaded anywhere.
import QRCode from "qrcode";

export type PackData = {
  name: string; tagline?: string; logo?: string | null; primary: string; secondary: string; font?: string;
  founded?: string; industry?: string; size?: string; rc?: string; address?: string; phone?: string; email?: string; website?: string; url?: string;
  about?: string; mission?: string; vision?: string;
  leaders?: { name: string; role?: string }[]; services?: { title: string; text?: string }[]; projects?: { title: string; client?: string; year?: string; text?: string }[];
  awards?: { title: string; text?: string }[]; clients?: string[]; documents?: { title: string; kind?: string; number?: string; expires?: string | null }[];
  stamp?: string | null;
};
export type PackOpts = { sections: Record<string, boolean>; preparedFor: string };
export const PACK_SECTIONS: [string, string][] = [["about", "About us"], ["services", "Services"], ["projects", "Projects done"], ["leaders", "Leadership"], ["awards", "Awards"], ["clients", "Clients"], ["documents", "Registration and documents"]];

const rgb = (h: string): [number, number, number] => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0x0f6b56; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const face = (f?: string) => (/fraunces|georgia|times/i.test(f || "") ? "times" : /courier/i.test(f || "") ? "courier" : "helvetica");

async function picture(src?: string | null): Promise<{ url: string; w: number; h: number } | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image(); if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => { try { const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext("2d")!.drawImage(img, 0, 0); resolve({ url: c.toDataURL("image/png"), w: c.width, h: c.height }); } catch { resolve(null); } };
    img.onerror = () => resolve(null); img.src = src;
  });
}
const fit = (p: { w: number; h: number }, maxW: number, maxH: number) => { const k = Math.min(maxW / p.w, maxH / p.h); return { w: p.w * k, h: p.h * k }; };

export async function buildPack(d: PackData, o: PackOpts) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 18, TOP = 26, BOT = 272;
  const P = rgb(d.primary), S = rgb(d.secondary), font = face(d.font);
  const logo = await picture(d.logo); const stamp = await picture(d.stamp);
  const qr = d.url ? await QRCode.toDataURL(d.url, { width: 300, margin: 1 }) : null;
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const contact = [d.address, d.phone, d.email, d.website].filter(Boolean).join("   |   ");

  // ---- cover ----
  doc.setFillColor(...P); doc.rect(0, 0, W, H, "F"); doc.setFillColor(...S); doc.rect(0, 205, W, 3, "F");
  let y = 50;
  if (logo) { const s = fit(logo, 60, 50); doc.addImage(logo.url, "PNG", (W - s.w) / 2, y, s.w, s.h); y += s.h + 14; } else y += 20;
  doc.setTextColor(255, 255, 255); doc.setFont(font, "bold"); doc.setFontSize(30);
  const nameLines = doc.splitTextToSize(d.name, W - 2 * M); doc.text(nameLines, W / 2, y + 10, { align: "center" }); y += 10 + nameLines.length * 12;
  doc.setFont(font, "normal"); doc.setFontSize(12); doc.setTextColor(...S); doc.text("COMPANY PROFILE", W / 2, y + 6, { align: "center" });
  if (d.tagline) { doc.setTextColor(235, 242, 239); doc.setFontSize(11); doc.text(doc.splitTextToSize(d.tagline, W - 2 * M), W / 2, y + 16, { align: "center" }); }
  doc.setTextColor(255, 255, 255); doc.setFontSize(11);
  if (o.preparedFor.trim()) doc.text(`Prepared for ${o.preparedFor.trim()}`, W / 2, 222, { align: "center" });
  doc.text(today, W / 2, o.preparedFor.trim() ? 230 : 222, { align: "center" });
  doc.setFontSize(9); doc.setTextColor(214, 228, 222); if (contact) doc.text(doc.splitTextToSize(contact, W - 2 * M), W / 2, 270, { align: "center" });
  if (d.rc) doc.text(`CAC ${d.rc}`, W / 2, 281, { align: "center" });

  // ---- contents (page 2, filled at the end) ----
  doc.addPage();
  const toc: [string, number][] = [];

  // ---- content pages ----
  let pageY = TOP;
  const newPage = () => { doc.addPage(); pageY = TOP; };
  const ensure = (h: number) => { if (pageY + h > BOT) newPage(); };
  const text = (t: string, size = 10.5, style: "normal" | "bold" = "normal", color: [number, number, number] = [30, 43, 38], indent = 0, gap = 1.6) => {
    doc.setFont(font, style); doc.setFontSize(size); doc.setTextColor(...color);
    const lh = size * 0.5; for (const line of doc.splitTextToSize(t, W - 2 * M - indent) as string[]) { ensure(lh); doc.text(line, M + indent, pageY); pageY += lh; } pageY += gap;
  };
  const heading = (t: string) => {
    newPage(); toc.push([t, doc.getNumberOfPages()]);
    doc.setFont(font, "bold"); doc.setFontSize(18); doc.setTextColor(...P); doc.text(t, M, pageY); pageY += 3; doc.setDrawColor(...S); doc.setLineWidth(0.8); doc.line(M, pageY, M + 24, pageY); pageY += 9;
  };
  const sec = (k: string) => o.sections[k];
  const facts = [d.industry, d.size && `${d.size} staff`, d.founded && `Founded ${d.founded}`, d.rc && `CAC ${d.rc}`].filter(Boolean).join("   ·   ");
  const list = (rows: string[][]) => rows.forEach(([a, b, c]) => { text(a, 11.5, "bold", [30, 43, 38], 0, 0.6); if (b) text(b, 9.5, "normal", [90, 107, 101], 0, 0.6); if (c) text(c, 10.5, "normal", [30, 43, 38], 0, 1.4); pageY += 2.5; });

  if (sec("about") && (d.about || d.mission || d.vision || facts)) {
    heading("About us"); if (facts) text(facts, 10, "bold", P, 0, 4);
    if (d.about) text(d.about, 11, "normal", [30, 43, 38], 0, 4);
    if (d.mission) { text("Our mission", 12, "bold", P, 0, 0.6); text(d.mission, 11, "normal", [30, 43, 38], 0, 4); }
    if (d.vision) { text("Our vision", 12, "bold", P, 0, 0.6); text(d.vision, 11, "normal", [30, 43, 38], 0, 4); }
  }
  if (sec("services") && d.services?.length) { heading("Services"); list(d.services.map((s) => [s.title, "", s.text || ""])); }
  if (sec("projects") && d.projects?.length) { heading("Projects done"); list(d.projects.map((s) => [s.title, [s.client, s.year].filter(Boolean).join(", "), s.text || ""])); }
  if (sec("leaders") && d.leaders?.length) { heading("Leadership"); list(d.leaders.map((s) => [s.name, s.role || "", ""])); }
  if (sec("awards") && d.awards?.length) { heading("Awards and recognition"); list(d.awards.map((s) => [s.title, s.text || "", ""])); }
  if (sec("clients") && d.clients?.length) { heading("Our clients"); text(d.clients.join("   ·   "), 11, "normal", [30, 43, 38], 0, 4); }
  if (sec("documents") && (d.documents?.length || d.rc)) {
    heading("Registration and documents"); if (d.rc) text(`CAC (RC) number: ${d.rc}`, 11, "bold", [30, 43, 38], 0, 4);
    list((d.documents || []).map((x) => [x.title, [x.number && `No. ${x.number}`, x.expires && `valid to ${x.expires}`].filter(Boolean).join("   "), ""]));
  }

  // ---- last page: contact, QR, stamp ----
  heading("Contact us");
  [["Address", d.address], ["Phone", d.phone], ["Email", d.email], ["Website", d.website]].forEach(([a, b]) => b && list([[a as string, b as string, ""]]));
  if (qr) { ensure(50); doc.addImage(qr, "PNG", M, pageY + 4, 34, 34); doc.setFont(font, "normal"); doc.setFontSize(9); doc.setTextColor(90, 107, 101); doc.text("Scan to see our live Officials page", M + 38, pageY + 22); pageY += 44; }
  if (stamp) { const s = fit(stamp, 40, 40); ensure(s.h + 14); doc.addImage(stamp.url, "PNG", W - M - s.w, pageY, s.w, s.h); doc.setFontSize(9); doc.setTextColor(90, 107, 101); doc.text(`Issued ${today}`, W - M - s.w, pageY + s.h + 5); }

  // ---- contents page ----
  doc.setPage(2); let ty = TOP;
  doc.setFont(font, "bold"); doc.setFontSize(20); doc.setTextColor(...P); doc.text("Contents", M, ty); ty += 4; doc.setDrawColor(...S); doc.setLineWidth(0.8); doc.line(M, ty, M + 24, ty); ty += 12;
  doc.setFontSize(12); for (const [t, pg] of toc) { doc.setFont(font, "normal"); doc.setTextColor(30, 43, 38); doc.text(t, M, ty); doc.text(String(pg), W - M, ty, { align: "right" }); doc.setDrawColor(200, 212, 207); doc.setLineWidth(0.2); doc.line(M, ty + 2, W - M, ty + 2); ty += 11; }

  // ---- letterhead on every page after the cover ----
  const n = doc.getNumberOfPages();
  for (let i = 2; i <= n; i++) {
    doc.setPage(i);
    doc.setFillColor(...P); doc.rect(0, 0, W, 9, "F"); doc.setFillColor(...S); doc.rect(0, 9, W, 1.2, "F");
    if (logo) { const s = fit(logo, 9, 9); doc.addImage(logo.url, "PNG", W - M - s.w, 11.5, s.w, s.h); }
    doc.setFont(font, "bold"); doc.setFontSize(9); doc.setTextColor(...P); doc.text(d.name, M, 15);
    doc.setDrawColor(...S); doc.setLineWidth(0.4); doc.line(M, 281, W - M, 281);
    doc.setFont(font, "normal"); doc.setFontSize(7.5); doc.setTextColor(90, 107, 101);
    if (contact) doc.text(doc.splitTextToSize(contact, W - 2 * M - 14)[0], M, 286);
    doc.text(`Page ${i} of ${n}`, W - M, 286, { align: "right" });
  }
  return doc;
}
