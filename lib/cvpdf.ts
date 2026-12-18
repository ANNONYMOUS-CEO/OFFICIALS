// A plain CV as a PDF, made in the browser from what the person put on Officials (jsPDF, standard fonts only).
export type CvData = { name: string; headline?: string; bio?: string; skills?: string; phone?: string | null; location?: string | null; email?: string;
  experience: { role: string; company: string; period: string; details: string }[]; education: { school: string; qualification: string; period: string }[] };

export async function buildCv(c: CvData) {
  const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: "a4" }); const W = 210, M = 18; let y = 0;
  const G: [number, number, number] = [15, 107, 86];
  doc.setFillColor(...G); doc.rect(0, 0, W, 34, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text(c.name, M, 16);
  doc.setFont("helvetica", "normal"); doc.setFontSize(11); if (c.headline) doc.text(doc.splitTextToSize(c.headline, W - 2 * M) as string[], M, 24);
  y = 44; doc.setTextColor(60, 75, 70); doc.setFontSize(10);
  const contact = [c.phone, c.location, c.email].filter(Boolean).join("   |   "); if (contact) { doc.text(contact, M, y); y += 8; }
  const room = (h: number) => { if (y + h > 285) { doc.addPage(); y = 20; } };
  const head = (t: string) => { room(14); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...G); doc.text(t.toUpperCase(), M, y); doc.setDrawColor(201, 154, 46); doc.setLineWidth(0.6); doc.line(M, y + 1.6, W - M, y + 1.6); y += 8; };
  const para = (t: string, bold = false, size = 10.5) => { doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(30, 43, 38); for (const l of doc.splitTextToSize(t, W - 2 * M) as string[]) { room(6); doc.text(l, M, y); y += 5.2; } };
  if (c.bio) { head("Profile"); para(c.bio); y += 3; }
  if (c.skills) { head("Skills"); para(c.skills); y += 3; }
  if (c.experience.length) { head("Work experience"); for (const j of c.experience) { para([j.role, j.company].filter(Boolean).join(", "), true); if (j.period) { doc.setTextColor(107, 125, 119); para(j.period, false, 9.5); } if (j.details) para(j.details); y += 3; } }
  if (c.education.length) { head("Education"); for (const s of c.education) { para([s.qualification, s.school].filter(Boolean).join(", "), true); if (s.period) para(s.period, false, 9.5); y += 2; } }
  doc.setFontSize(8); doc.setTextColor(150, 160, 156); doc.text("Made with Officials", M, 291);
  return doc;
}

export function saveDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a"); a.href = dataUrl; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
}
