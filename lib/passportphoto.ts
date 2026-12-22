/** Passport photos: where the head must sit, the look-up of problems, the clean-up, and the sheet of copies. Everything runs on the device. */
export type Size = { id: string; label: string; w: number; h: number; head: number; top: number }; // mm; head = chin to top of hair as a share of the height; top = space above the hair as a share of the height
// Nigeria (NIS): 35 x 45 mm, face 70 to 80% of the photo, plain light background. Head 34.5 mm with 4.5 mm above the hair is what the common checkers use.
export const SIZES: Size[] = [
  { id: "ng", label: "Nigeria passport, 35 × 45 mm", w: 35, h: 45, head: 34.5 / 45, top: 4.5 / 45 },
  { id: "us", label: "Visa or US style, 2 × 2 inch (51 × 51 mm)", w: 51, h: 51, head: 0.62, top: 0.1 },
  { id: "id", label: "Small ID, 25 × 35 mm", w: 25, h: 35, head: 0.72, top: 0.1 },
];
export const BGS: [string, string][] = [["#ffffff", "White"], ["#dbe9f7", "Light blue"], ["#2f6fb3", "Blue"], ["#2e8b57", "Green"], ["#c62828", "Red"], ["#e3e3e3", "Light grey"], ["#111111", "Black"]];

export type Face = { cx: number; chinY: number; tilt: number; h: number }; // in pixels of the cut-out picture; tilt in radians
export type Plan = { s: number; dx: number; dy: number; rot: number; cx: number; cy: number };

/** Where to draw the cut-out so the head has the right size and place. */
export function planCrop(crownY: number, face: Face, size: Size, outW: number, outH: number, adj = { zoom: 1, up: 0, side: 0 }, straighten = true): Plan {
  const head = Math.max(10, face.chinY - crownY); const s = ((size.head * outH) / head) * adj.zoom; const midY = crownY + head / 2;
  const rot = straighten && Math.abs(face.tilt) < 0.26 ? -face.tilt : 0;
  const dx = outW / 2 - face.cx * s + adj.side * outW * 0.2;
  const dy = size.top * outH + (size.head * outH) / 2 - midY * s + adj.up * outH * 0.15; // the middle of the head stays put when zooming
  return { s, dx, dy, rot, cx: face.cx, cy: midY };
}

/** Things the person should fix by snapping again. Plain words. */
export function framingProblems(a: { w: number; h: number; crownY: number; subject: { l: number; r: number; b: number } | null; face: Face | null; headL: number; headR: number }): string[] {
  const out: string[] = [];
  if (!a.face) { out.push("I cannot see your face clearly. Face the camera straight, in good light, and snap again."); return out; }
  if (a.crownY <= a.h * 0.01) out.push("The top of your head or hair is cut off. Hold the camera a little lower or further away, so your forehead and hair show fully, and snap again.");
  if (a.headL <= a.w * 0.005 || a.headR >= a.w * 0.995) out.push("The side of your head or your ear is cut off. Move to the middle of the picture so both ears show, and snap again.");
  if (a.face.h < a.h * 0.07) out.push("You are too far away. Come closer so your head and shoulders fill the picture, and snap again.");
  if (a.subject && a.subject.b < a.h * 0.9 && a.face.chinY > a.h * 0.8) out.push("Your shoulders are cut off at the bottom. Move a little further from the camera so your shoulders show, and snap again.");
  if (Math.abs(a.face.tilt) > 0.26) out.push("Your head is tilted. Keep it straight, look into the camera, and snap again.");
  return out;
}

/** Light clean-up on the person only (pixels with colour). Never moves or changes features, only brightness and skin smoothness. */
export function enhance(img: ImageData, bright: number, smooth: number, auto = true) {
  const { data: d, width: W, height: H } = img; let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
  if (!n) return; const mean = sum / n / 255;
  const g = auto ? Math.min(1.8, Math.max(0.6, Math.log(0.5) / Math.log(Math.max(0.05, Math.min(0.95, mean))))) : 1; // gamma that brings the average to the middle
  const lut = new Uint8Array(256); for (let v = 0; v < 256; v++) lut[v] = Math.max(0, Math.min(255, Math.round(255 * Math.pow(v / 255, g) * bright)));
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  if (smooth <= 0) return;
  // blur twice with a box, then take back the edges (eyes, brows, lips, hair) so only the skin gets soft
  const blur = (src: Uint8ClampedArray, r: number) => { const t = new Float32Array(src.length), o = new Uint8ClampedArray(src.length);
    for (let y = 0; y < H; y++) for (let c = 0; c < 3; c++) { let acc = 0, cnt = 0; for (let x = -r; x <= r; x++) if (x >= 0 && x < W) { acc += src[(y * W + x) * 4 + c]; cnt++; } for (let x = 0; x < W; x++) { t[(y * W + x) * 4 + c] = acc / cnt; const a = x - r, b = x + r + 1; if (a >= 0) { acc -= src[(y * W + a) * 4 + c]; cnt--; } if (b < W) { acc += src[(y * W + b) * 4 + c]; cnt++; } } }
    for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) { let acc = 0, cnt = 0; for (let y = -r; y <= r; y++) if (y >= 0 && y < H) { acc += t[(y * W + x) * 4 + c]; cnt++; } for (let y = 0; y < H; y++) { o[(y * W + x) * 4 + c] = acc / cnt; const a = y - r, b = y + r + 1; if (a >= 0) { acc -= t[(a * W + x) * 4 + c]; cnt--; } if (b < H) { acc += t[(b * W + x) * 4 + c]; cnt++; } } }
    return o; };
  const r = Math.max(2, Math.round(W / 200)); const bl = blur(d, r)!; const T = 18;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; for (let c = 0; c < 3; c++) { const diff = Math.abs(d[i + c] - bl[i + c]); const w = Math.max(0, 1 - diff / T) * smooth; d[i + c] = d[i + c] + (bl[i + c] - d[i + c]) * w; } }
}

/** Draw the finished photo: the cut-out, framed by the plan, on a plain colour. */
export function renderPhoto(cut: HTMLCanvasElement, plan: Plan, size: Size, bg: string, bright: number, smooth: number, outW: number, outH: number): HTMLCanvasElement {
  const lay = document.createElement("canvas"); lay.width = outW; lay.height = outH; const g = lay.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high";
  g.translate(plan.dx + plan.cx * plan.s, plan.dy + plan.cy * plan.s); g.rotate(plan.rot); g.scale(plan.s, plan.s); g.drawImage(cut, -plan.cx, -plan.cy);
  const id = g.getImageData(0, 0, outW, outH); enhance(id, bright, smooth); g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(id, 0, 0);
  const out = document.createElement("canvas"); out.width = outW; out.height = outH; const c = out.getContext("2d")!; c.fillStyle = bg; c.fillRect(0, 0, outW, outH); c.drawImage(lay, 0, 0); void size; return out;
}

export type Paper = { id: string; label: string; w: number; h: number };
export const PAPERS: Paper[] = [{ id: "a4", label: "A4 paper", w: 210, h: 297 }, { id: "4r", label: "Photo paper 4 × 6 inch", w: 102, h: 152 }];
export type Spacing = { id: string; label: string; gap: number; margin: number };
export const SPACINGS: Spacing[] = [
  { id: "tight", label: "Most photos, no spaces (cut along the lines)", gap: 0, margin: 0 },
  { id: "gaps", label: "Small gaps and safe margins (most home printers)", gap: 2, margin: 5 },
];
export function layoutSheet(paper: { w: number; h: number }, size: { w: number; h: number }, gap: number, margin: number) {
  const cols = Math.max(0, Math.floor((paper.w - 2 * margin + gap) / (size.w + gap))), rows = Math.max(0, Math.floor((paper.h - 2 * margin + gap) / (size.h + gap)));
  const gw = cols * size.w + (cols - 1) * gap, gh = rows * size.h + (rows - 1) * gap;
  return { cols, rows, count: cols * rows, x0: (paper.w - gw) / 2, y0: (paper.h - gh) / 2 };
}
/** Which photo goes in which cell: with two photos, the left columns hold the first and the right columns the second. */
export function cellPhoto(col: number, cols: number, n: number) { return Math.min(n - 1, Math.floor((col * n) / cols)); }

export async function sheetPdf(photos: string[], paper: Paper, size: Size, sp: Spacing, count: number | "all", lines: boolean): Promise<Blob> {
  const { jsPDF } = await import("jspdf"); const L = layoutSheet(paper, size, sp.gap, sp.margin); const doc = new jsPDF({ unit: "mm", format: [paper.w, paper.h], orientation: paper.w > paper.h ? "l" : "p" }); const max = count === "all" ? L.count : Math.min(count, L.count); let k = 0;
  for (let r = 0; r < L.rows && k < max; r++) for (let c = 0; c < L.cols && k < max; c++, k++) { const x = L.x0 + c * (size.w + sp.gap), y = L.y0 + r * (size.h + sp.gap); const ph = cellPhoto(c, L.cols, photos.length); doc.addImage(photos[ph], "JPEG", x, y, size.w, size.h, "p" + ph); if (lines) { doc.setDrawColor(190); doc.setLineWidth(0.1); doc.rect(x, y, size.w, size.h); } }
  return doc.output("blob");
}
export function sheetPicture(photos: HTMLCanvasElement[], paper: Paper, size: Size, sp: Spacing, count: number | "all", lines: boolean, pxPerMm = 11.81): HTMLCanvasElement {
  const L = layoutSheet(paper, size, sp.gap, sp.margin); const c = document.createElement("canvas"); c.width = Math.round(paper.w * pxPerMm); c.height = Math.round(paper.h * pxPerMm); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high";
  const max = count === "all" ? L.count : Math.min(count, L.count); let k = 0;
  for (let r = 0; r < L.rows && k < max; r++) for (let q = 0; q < L.cols && k < max; q++, k++) { const x = (L.x0 + q * (size.w + sp.gap)) * pxPerMm, y = (L.y0 + r * (size.h + sp.gap)) * pxPerMm; g.drawImage(photos[cellPhoto(q, L.cols, photos.length)], x, y, size.w * pxPerMm, size.h * pxPerMm); if (lines) { g.strokeStyle = "#bdbdbd"; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, size.w * pxPerMm - 1, size.h * pxPerMm - 1); } }
  return c;
}
