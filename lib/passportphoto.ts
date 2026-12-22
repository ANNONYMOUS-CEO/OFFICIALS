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

/** Clean the cut-out's edge: pull it in by one dot and soften it, so no ring of the old background shows round the hair and shoulders. */
export function cleanEdge(img: ImageData) {
  const { data: d, width: W, height: H } = img; const a = new Uint8Array(W * H), e = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) a[i] = d[i * 4 + 3];
  const at = (x: number, y: number) => a[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) e[y * W + x] = Math.min(at(x, y), at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1));
  const E = (x: number, y: number) => e[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[(y * W + x) * 4 + 3] = (E(x, y) * 2 + E(x - 1, y) + E(x + 1, y) + E(x, y - 1) + E(x, y + 1)) / 6;
}
const boxBlur = (src: Uint8ClampedArray, W: number, H: number, r: number) => { const t = new Float32Array(src.length), o = new Uint8ClampedArray(src.length);
  for (let y = 0; y < H; y++) for (let c = 0; c < 3; c++) { let acc = 0, cnt = 0; for (let x = -r; x <= r; x++) if (x >= 0 && x < W) { acc += src[(y * W + x) * 4 + c]; cnt++; } for (let x = 0; x < W; x++) { t[(y * W + x) * 4 + c] = acc / cnt; const a = x - r, b = x + r + 1; if (a >= 0) { acc -= src[(y * W + a) * 4 + c]; cnt--; } if (b < W) { acc += src[(y * W + b) * 4 + c]; cnt++; } } }
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) { let acc = 0, cnt = 0; for (let y = -r; y <= r; y++) if (y >= 0 && y < H) { acc += t[(y * W + x) * 4 + c]; cnt++; } for (let y = 0; y < H; y++) { o[(y * W + x) * 4 + c] = acc / cnt; const a = y - r, b = y + r + 1; if (a >= 0) { acc -= t[(a * W + x) * 4 + c]; cnt--; } if (b < H) { acc += t[(b * W + x) * 4 + c]; cnt++; } } }
  return o; };
export type Fix = { bright: number; smooth: number; auto: boolean };
/** Clean-up on the person only. "auto" does what a good photographer's editing would: a little colour-cast fix, light stretched to the full range, dark or washed-out faces brought to normal, noise and shine softened on the skin, and the picture sharpened. It never moves or redraws a feature. */
export function enhance(img: ImageData, o: Fix) {
  const { data: d, width: W, height: H } = img; const lum = (i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  let n = 0, sr = 0, sg = 0, sb = 0; const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; hist[Math.min(255, Math.round(lum(i)))]++; }
  if (!n) return;
  const lut = new Uint8Array(256); let gr = 1, gg = 1, gb = 1;
  if (o.auto) {
    const m = (sr + sg + sb) / (3 * n); const k = (x: number) => Math.min(1.08, Math.max(0.92, 1 + (m / Math.max(1, x / n) - 1) * 0.35)); gr = k(sr); gg = k(sg); gb = k(sb); // only a part of the way to grey, so skin stays warm
    let c = 0, lo = 0, hi = 255; for (let v = 0; v < 256; v++) { c += hist[v]; if (c >= n * 0.01) { lo = v; break; } } c = 0; for (let v = 255; v >= 0; v--) { c += hist[v]; if (c >= n * 0.01) { hi = v; break; } }
    lo = Math.min(lo, 25); hi = Math.max(hi, 230); let mean = 0; for (let v = 0; v < 256; v++) mean += (hist[v] * Math.max(0, Math.min(1, (v - lo) / (hi - lo)))); mean = mean / n;
    const target = Math.min(0.6, Math.max(0.4, mean)); const gam = Math.min(1.7, Math.max(0.45, Math.log(target) / Math.log(Math.max(0.05, Math.min(0.95, mean)))));
    for (let v = 0; v < 256; v++) lut[v] = Math.max(0, Math.min(255, Math.round(255 * Math.pow(Math.max(0, Math.min(1, (v - lo) / (hi - lo))), gam) * o.bright)));
  } else for (let v = 0; v < 256; v++) lut[v] = Math.max(0, Math.min(255, Math.round(v * o.bright)));
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[Math.min(255, Math.round(d[i] * gr))]; d[i + 1] = lut[Math.min(255, Math.round(d[i + 1] * gg))]; d[i + 2] = lut[Math.min(255, Math.round(d[i + 2] * gb))]; }
  const smooth = o.auto ? Math.max(o.smooth, 0.25) : o.smooth;
  if (smooth > 0) { // soften noise and shine on the skin; edges (eyes, brows, lips, hair) are taken back so they stay sharp
    const r = Math.max(2, Math.round(W / 200)); const bl = boxBlur(d, W, H, r); const T = 18;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; for (let c = 0; c < 3; c++) { const diff = Math.abs(d[i + c] - bl[i + c]); const w = Math.max(0, 1 - diff / T) * smooth; d[i + c] = d[i + c] + (bl[i + c] - d[i + c]) * w; } }
  }
  if (o.auto) { // sharpen a little, ignoring tiny noise
    const bl = boxBlur(d, W, H, 1); const copy = new Uint8ClampedArray(d);
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; for (let c = 0; c < 3; c++) { const df = copy[i + c] - bl[i + c]; if (Math.abs(df) > 2) d[i + c] = copy[i + c] + df * 0.6; } }
  }
}

/** Draw the finished photo: the cut-out, framed by the plan, on a plain colour. */
export function renderPhoto(cut: HTMLCanvasElement, plan: Plan, size: Size, bg: string, fix: Fix, outW: number, outH: number): HTMLCanvasElement {
  const lay = document.createElement("canvas"); lay.width = outW; lay.height = outH; const g = lay.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high";
  g.translate(plan.dx + plan.cx * plan.s, plan.dy + plan.cy * plan.s); g.rotate(plan.rot); g.scale(plan.s, plan.s); g.drawImage(cut, -plan.cx, -plan.cy);
  const id = g.getImageData(0, 0, outW, outH); if (fix.auto) cleanEdge(id); enhance(id, fix); g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(id, 0, 0);
  const out = document.createElement("canvas"); out.width = outW; out.height = outH; const c = out.getContext("2d")!; c.fillStyle = bg; c.fillRect(0, 0, outW, outH); c.drawImage(lay, 0, 0); void size; return out;
}

export type Paper = { id: string; label: string; w: number; h: number };
export const PAPERS: Paper[] = [{ id: "a4", label: "A4 paper", w: 210, h: 297 }, { id: "4r", label: "Photo paper 4 × 6 inch", w: 102, h: 152 }];
export type Grid = { cols: number; rows: number; gap: number; margin: number; x0: number; y0: number };
/** Most photos that fit across and down with no spaces. */
export const maxGrid = (paper: { w: number; h: number }, size: { w: number; h: number }) => ({ cols: Math.max(1, Math.floor(paper.w / size.w)), rows: Math.max(1, Math.floor(paper.h / size.h)) });
/** The photos always keep their exact size. For the chosen number across and down, I leave the biggest gap (up to 5 mm) and the widest page margin that still fit, and centre the block. */
export function gridFor(paper: { w: number; h: number }, size: { w: number; h: number }, cols: number, rows: number): Grid | null {
  for (let gap = 5; gap >= 0; gap--) for (let m = 10; m >= 0; m--) {
    const nw = cols * size.w + (cols - 1) * gap, nh = rows * size.h + (rows - 1) * gap;
    if (nw <= paper.w - 2 * m + 1e-6 && nh <= paper.h - 2 * m + 1e-6) return { cols, rows, gap, margin: m, x0: (paper.w - nw) / 2, y0: (paper.h - nh) / 2 };
  }
  return null;
}
/** For a wanted number of photos: the arrangement that holds them with the fewest empty places and the most room to cut. */
export function bestGrid(paper: { w: number; h: number }, size: { w: number; h: number }, n: number): Grid | null {
  const mx = maxGrid(paper, size); let best: Grid | null = null, bs = [Infinity, 0, 0];
  for (let c = 1; c <= mx.cols; c++) for (let r = 1; r <= mx.rows; r++) { if (c * r < n) continue; const g = gridFor(paper, size, c, r); if (!g) continue; const sc = [c * r - n, -g.gap, Math.abs(c - r) + (c < r ? 0.5 : 0)]; if (sc[0] < bs[0] || (sc[0] === bs[0] && (sc[1] < bs[1] || (sc[1] === bs[1] && sc[2] < bs[2])))) { best = g; bs = sc; } }
  return best;
}
/** Which photo goes in which place, row by row. With copies given (16 of one, 4 of another) they fill in that order; without, the photos share the sheet in blocks of columns. */
export function cellOrder(g: Grid, nPhotos: number, fill: number | "all", copies?: number[]): { r: number; c: number; p: number }[] {
  const cap = g.cols * g.rows; const total = copies ? Math.min(cap, copies.reduce((a, b) => a + b, 0)) : fill === "all" ? cap : Math.min(cap, fill); const out: { r: number; c: number; p: number }[] = []; let k = 0;
  const seq: number[] = []; if (copies) copies.forEach((n, i) => { for (let j = 0; j < n; j++) seq.push(i); });
  for (let r = 0; r < g.rows && k < total; r++) for (let c = 0; c < g.cols && k < total; c++, k++) out.push({ r, c, p: copies ? seq[k] : Math.min(nPhotos - 1, Math.floor((c * nPhotos) / g.cols)) });
  return out;
}
export async function sheetPdf(photos: string[], paper: Paper, size: Size, g: Grid, order: { r: number; c: number; p: number }[], lines: boolean): Promise<Blob> {
  const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ unit: "mm", format: [paper.w, paper.h], orientation: paper.w > paper.h ? "l" : "p" });
  for (const o of order) { const x = g.x0 + o.c * (size.w + g.gap), y = g.y0 + o.r * (size.h + g.gap); doc.addImage(photos[o.p], "JPEG", x, y, size.w, size.h, "p" + o.p); if (lines) { doc.setDrawColor(190); doc.setLineWidth(0.1); doc.rect(x, y, size.w, size.h); } }
  return doc.output("blob");
}
export function sheetPicture(photos: HTMLCanvasElement[], paper: Paper, size: Size, g: Grid, order: { r: number; c: number; p: number }[], lines: boolean, pxPerMm = 11.81): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = Math.round(paper.w * pxPerMm); c.height = Math.round(paper.h * pxPerMm); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high";
  for (const o of order) { const px = (g.x0 + o.c * (size.w + g.gap)) * pxPerMm, py = (g.y0 + o.r * (size.h + g.gap)) * pxPerMm; x.drawImage(photos[o.p], px, py, size.w * pxPerMm, size.h * pxPerMm); if (lines) { x.strokeStyle = "#bdbdbd"; x.lineWidth = 1; x.strokeRect(px + 0.5, py + 0.5, size.w * pxPerMm - 1, size.h * pxPerMm - 1); } }
  return c;
}
