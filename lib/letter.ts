// A memo or minutes as a one-or-more page PDF on the company letterhead (jsPDF, made in the browser).
export type LetterBrand = { name: string; logo?: string | null; primary: string; secondary: string; font?: string; address?: string; phone?: string; email?: string };
export type Letter = { heading: string; title: string; meta: string[]; body: string; actions?: { text: string; owner: string }[] };
const rgb = (h: string): [number, number, number] => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0x0f6b56; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
async function pic(src?: string | null): Promise<{ url: string; w: number; h: number } | null> {
  if (!src) return null;
  return new Promise((res) => { const i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = "anonymous";
    i.onload = () => { try { const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d")!.drawImage(i, 0, 0); res({ url: c.toDataURL("image/png"), w: c.width, h: c.height }); } catch { res(null); } };
    i.onerror = () => res(null); i.src = src; });
}
export async function buildLetter(b: LetterBrand, l: Letter) {
  const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: "a4" }); const W = 210, M = 20;
  const P = rgb(b.primary), S = rgb(b.secondary); const font = /fraunces|georgia|times/i.test(b.font || "") ? "times" : "helvetica"; const logo = await pic(b.logo);
  const head = () => {
    doc.setFillColor(...P); doc.rect(0, 0, W, 10, "F"); doc.setFillColor(...S); doc.rect(0, 10, W, 1.2, "F");
    let x = M; if (logo) { const k = Math.min(18 / logo.w, 18 / logo.h); doc.addImage(logo.url, "PNG", M, 16, logo.w * k, logo.h * k); x = M + 22; }
    doc.setFont(font, "bold"); doc.setFontSize(15); doc.setTextColor(...P); doc.text(b.name, x, 24);
    doc.setFont(font, "normal"); doc.setFontSize(8.5); doc.setTextColor(90, 107, 101); doc.text([b.address, b.phone, b.email].filter(Boolean).join("  |  "), x, 29.5);
    doc.setDrawColor(...S); doc.setLineWidth(0.5); doc.line(M, 38, W - M, 38);
  };
  head(); let y = 50;
  doc.setFont(font, "bold"); doc.setFontSize(20); doc.setTextColor(...P); doc.text(l.heading.toUpperCase(), M, y); y += 9;
  doc.setFontSize(13); doc.setTextColor(30, 43, 38); for (const t of doc.splitTextToSize(l.title, W - 2 * M) as string[]) { doc.text(t, M, y); y += 6; } y += 1;
  doc.setFont(font, "normal"); doc.setFontSize(10); doc.setTextColor(90, 107, 101); for (const m of l.meta) { doc.text(m, M, y); y += 5; } y += 4;
  const para = (text: string) => { doc.setFont(font, "normal"); doc.setFontSize(11); doc.setTextColor(30, 43, 38);
    for (const line of doc.splitTextToSize(text, W - 2 * M) as string[]) { if (y > 268) { doc.addPage(); head(); y = 50; } doc.text(line, M, y); y += 5.6; } };
  para(l.body);
  if (l.actions?.length) { y += 6; if (y > 255) { doc.addPage(); head(); y = 50; } doc.setFont(font, "bold"); doc.setFontSize(12); doc.setTextColor(...P); doc.text("Action items", M, y); y += 7; l.actions.forEach((a, i) => para(`${i + 1}. ${a.text}${a.owner ? `  (${a.owner})` : ""}`)); }
  const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(90, 107, 101); doc.text(`${b.name} | Page ${i} of ${n}`, W / 2, 288, { align: "center" }); }
  return doc;
}
