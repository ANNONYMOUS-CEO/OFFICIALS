/** Scanner tools that run on the device itself: nothing is uploaded, so there is no limit, no watermark and no account. */
export type Filter = "original" | "clean" | "bw" | "bright" | "magic";

export const FILTERS: { id: Filter; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "clean", label: "Clean" },
  { id: "bw", label: "Black & white" },
  { id: "bright", label: "Bright" },
  { id: "magic", label: "Magic (no shadows)" },
];

/** Reads a picture file and shrinks it so a phone does not run out of memory (a camera photo can be 12 million pixels). */
export async function loadScaled(file: File | Blob, maxSide = 2000): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img: HTMLImageElement = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("That file is not a picture")); i.src = url; });
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

export function rotate(src: HTMLCanvasElement, quarter: number): HTMLCanvasElement {
  const q = ((quarter % 4) + 4) % 4; if (!q) return src;
  const c = document.createElement("canvas"); const swap = q % 2 === 1;
  c.width = swap ? src.height : src.width; c.height = swap ? src.width : src.height;
  const g = c.getContext("2d")!; g.translate(c.width / 2, c.height / 2); g.rotate((q * Math.PI) / 2); g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/** Evens out shadows and uneven light by dividing each pixel by the paper colour around it (the paper becomes white, the ink stays dark). */
function flatten(src: HTMLCanvasElement): ImageData {
  const w = src.width, h = src.height;
  const small = document.createElement("canvas"); small.width = Math.max(8, Math.round(w / 24)); small.height = Math.max(8, Math.round(h / 24));
  const sg = small.getContext("2d")!; sg.imageSmoothingQuality = "high"; sg.drawImage(src, 0, 0, small.width, small.height);
  // the paper colour is the bright side of each neighbourhood, so take a maximum filter before blurring
  const sd = sg.getImageData(0, 0, small.width, small.height); const mx = new Uint8ClampedArray(sd.data);
  const R = 2;
  for (let y = 0; y < small.height; y++) for (let x = 0; x < small.width; x++) for (let ch = 0; ch < 3; ch++) {
    let m = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= small.height || xx >= small.width) continue;
      const v = sd.data[(yy * small.width + xx) * 4 + ch]; if (v > m) m = v;
    }
    mx[(y * small.width + x) * 4 + ch] = m;
  }
  sg.putImageData(new ImageData(mx, small.width, small.height), 0, 0);
  const bgc = document.createElement("canvas"); bgc.width = w; bgc.height = h;
  const bg = bgc.getContext("2d")!; bg.imageSmoothingQuality = "high"; bg.drawImage(small, 0, 0, w, h);
  const a = src.getContext("2d")!.getImageData(0, 0, w, h); const b = bg.getImageData(0, 0, w, h);
  for (let i = 0; i < a.data.length; i += 4) for (let ch = 0; ch < 3; ch++) {
    const p = Math.max(40, b.data[i + ch]);
    a.data[i + ch] = Math.min(255, (a.data[i + ch] / p) * 255);
  }
  return a;
}

/** Brightness from -50 to +50: 0 leaves the picture as it is. */
export function brighten(src: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  if (!amount) return src; const out = document.createElement("canvas"); out.width = src.width; out.height = src.height; const g = out.getContext("2d")!; g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, out.width, out.height); const add = amount * 2.2; const k = 1 + amount / 160;
  for (let i = 0; i < d.data.length; i += 4) for (let ch = 0; ch < 3; ch++) d.data[i + ch] = Math.max(0, Math.min(255, (d.data[i + ch] - 128) * k + 128 + add));
  g.putImageData(d, 0, 0); return out;
}
/** Takes out shadows and uneven light: every pixel is compared with the paper around it. */
function magic(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement("canvas"); out.width = src.width; out.height = src.height; const g = out.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, out.width, out.height); g.drawImage(src, 0, 0);
  const sw = Math.max(8, Math.round(src.width / 24)), sh = Math.max(8, Math.round(src.height / 24)); const small = document.createElement("canvas"); small.width = sw; small.height = sh; const sg = small.getContext("2d")!; sg.drawImage(out, 0, 0, sw, sh);
  const sd = sg.getImageData(0, 0, sw, sh); const bgc = document.createElement("canvas"); bgc.width = sw; bgc.height = sh; const bg = bgc.getContext("2d")!; const bd = bg.createImageData(sw, sh); const R = 2;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) for (let ch = 0; ch < 3; ch++) { let m = 0; for (let yy = Math.max(0, y - R); yy <= Math.min(sh - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(sw - 1, x + R); xx++) m = Math.max(m, sd.data[(yy * sw + xx) * 4 + ch]); bd.data[(y * sw + x) * 4 + ch] = m; bd.data[(y * sw + x) * 4 + 3] = 255; }
  bg.putImageData(bd, 0, 0); const big = document.createElement("canvas"); big.width = out.width; big.height = out.height; const bgg = big.getContext("2d")!; bgg.imageSmoothingEnabled = true; bgg.drawImage(bgc, 0, 0, out.width, out.height);
  const d = g.getImageData(0, 0, out.width, out.height), b = bgg.getImageData(0, 0, out.width, out.height);
  for (let i = 0; i < d.data.length; i += 4) for (let ch = 0; ch < 3; ch++) { const v = Math.min(255, (d.data[i + ch] / Math.max(40, b.data[i + ch])) * 255); d.data[i + ch] = v > 225 ? 255 : Math.max(0, (v - 10) * 1.04); }
  g.putImageData(d, 0, 0); return out;
}
export function applyFilter(src: HTMLCanvasElement, f: Filter): HTMLCanvasElement {
  if (f === "original") return src;
  if (f === "magic") return magic(src);
  const out = document.createElement("canvas"); out.width = src.width; out.height = src.height;
  const g = out.getContext("2d")!;
  if (f === "bright") {
    g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, out.width, out.height);
    for (let i = 0; i < d.data.length; i += 4) for (let ch = 0; ch < 3; ch++) d.data[i + ch] = Math.min(255, 255 * Math.pow(d.data[i + ch] / 255, 0.72) * 1.04);
    g.putImageData(d, 0, 0); return out;
  }
  const d = flatten(src);
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
    if (f === "bw") { const v = lum > 150 ? 255 : Math.max(0, (lum - 70) * 1.2); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; }
    else for (let ch = 0; ch < 3; ch++) { // clean: keep colour, whiten the paper, deepen the ink
      const v = d.data[i + ch]; d.data[i + ch] = v > 215 ? 255 : Math.max(0, (v - 20) * 1.08);
    }
  }
  g.putImageData(d, 0, 0); return out;
}

export function toJpeg(c: HTMLCanvasElement, maxSide: number, quality: number): string {
  const k = Math.min(1, maxSide / Math.max(c.width, c.height));
  if (k === 1) return c.toDataURL("image/jpeg", quality);
  const s = document.createElement("canvas"); s.width = Math.round(c.width * k); s.height = Math.round(c.height * k);
  const g = s.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, s.width, s.height);
  return s.toDataURL("image/jpeg", quality);
}

// ---------- a tiny ZIP writer (no compression: JPEGs are already compressed) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function dataUrlBytes(u: string): Uint8Array { const bin = atob(u.split(",")[1]); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }

export function makeZip(files: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  const u16 = (v: number) => [v & 255, (v >> 8) & 255]; const u32 = (v: number) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  for (const f of files) {
    const name = enc.encode(f.name); const crc = crc32(f.data);
    const head = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(f.data.length), ...u32(f.data.length), ...u16(name.length), ...u16(0)]);
    parts.push(head, name, f.data);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(f.data.length), ...u32(f.data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), name);
    offset += head.length + name.length + f.data.length;
  }
  const cdSize = central.reduce((n, p) => n + p.length, 0);
  const end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
  return new Blob([...parts, ...central, end] as BlobPart[], { type: "application/zip" });
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export type Trim = { l: number; t: number; r: number; b: number }; // percent cut from each side
export const NO_TRIM: Trim = { l: 0, t: 0, r: 0, b: 0 };

export function crop(src: HTMLCanvasElement, t: Trim): HTMLCanvasElement {
  if (!t.l && !t.t && !t.r && !t.b) return src;
  const x = Math.round(src.width * t.l / 100), y = Math.round(src.height * t.t / 100);
  const w = Math.max(20, Math.round(src.width * (100 - t.l - t.r) / 100)), h = Math.max(20, Math.round(src.height * (100 - t.t - t.b) / 100));
  const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d")!.drawImage(src, x, y, w, h, 0, 0, w, h); return c;
}

/** Finds where the paper starts: rows and columns that are mostly much darker or different from the paper are table, hands or floor. */
export function autoTrim(src: HTMLCanvasElement): Trim {
  const s = document.createElement("canvas"); const k = Math.min(1, 300 / Math.max(src.width, src.height)); s.width = Math.max(10, Math.round(src.width * k)); s.height = Math.max(10, Math.round(src.height * k));
  const g = s.getContext("2d")!; g.drawImage(src, 0, 0, s.width, s.height); const d = g.getImageData(0, 0, s.width, s.height).data; const W = s.width, H = s.height;
  const lum = (x: number, y: number) => { const i = (y * W + x) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
  const mid: number[] = []; for (let y = Math.floor(H * .3); y < H * .7; y++) for (let x = Math.floor(W * .3); x < W * .7; x++) mid.push(lum(x, y));
  mid.sort((a, b) => a - b); const paper = mid[Math.floor(mid.length * .85)] || 200; const isPaper = (v: number) => v > paper * 0.72;
  const rowOk = (y: number) => { let n = 0; for (let x = 0; x < W; x++) if (isPaper(lum(x, y))) n++; return n / W > .6; };
  const colOk = (x: number) => { let n = 0; for (let y = 0; y < H; y++) if (isPaper(lum(x, y))) n++; return n / H > .6; };
  let t = 0, b = H - 1, l = 0, r = W - 1; while (t < H / 3 && !rowOk(t)) t++; while (b > H * 2 / 3 && !rowOk(b)) b--; while (l < W / 3 && !colOk(l)) l++; while (r > W * 2 / 3 && !colOk(r)) r--;
  const pc = (v: number, n: number) => Math.max(0, Math.min(30, (v / n) * 100));
  return { l: pc(l, W), t: pc(t, H), r: pc(W - 1 - r, W), b: pc(H - 1 - b, H) };
}

/** Four corners of a page in a photo, as percent of the picture: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [number, number][];
export const FULL_QUAD = (): Quad => [[0, 0], [100, 0], [100, 100], [0, 100]];
export const quadOfTrim = (t: Trim): Quad => [[t.l, t.t], [100 - t.r, t.t], [100 - t.r, 100 - t.b], [t.l, 100 - t.b]];
export const isFullQuad = (q: Quad) => q[0][0] < .5 && q[0][1] < .5 && q[1][0] > 99.5 && q[1][1] < .5 && q[2][0] > 99.5 && q[2][1] > 99.5 && q[3][0] < .5 && q[3][1] > 99.5;

/** Straightens a page photographed at an angle: the four corners become a flat rectangle (what phone scanners call perspective correction). */
export function warpQuad(src: HTMLCanvasElement, q: Quad): HTMLCanvasElement {
  const P = q.map(([x, y]) => [(x / 100) * src.width, (y / 100) * src.height]); const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let w = Math.round(Math.max(d(P[0], P[1]), d(P[3], P[2]))), h = Math.round(Math.max(d(P[0], P[3]), d(P[1], P[2]))); const k = Math.min(1, 2000 / Math.max(w, h, 1)); w = Math.max(20, Math.round(w * k)); h = Math.max(20, Math.round(h * k));
  const [x0, y0] = P[0], [x1, y1] = P[1], [x2, y2] = P[2], [x3, y3] = P[3];
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, hh = 0, a: number, b: number, d2: number, e: number;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) { a = x1 - x0; b = x3 - x0; d2 = y1 - y0; e = y3 - y0; }
  else { const den = dx1 * dy2 - dy1 * dx2 || 1e-9; g = (dx3 * dy2 - dy3 * dx2) / den; hh = (dx1 * dy3 - dy1 * dx3) / den; a = x1 - x0 + g * x1; b = x3 - x0 + hh * x3; d2 = y1 - y0 + g * y1; e = y3 - y0 + hh * y3; }
  const sg = src.getContext("2d")!.getImageData(0, 0, src.width, src.height); const sd = sg.data, SW = src.width, SH = src.height;
  const out = document.createElement("canvas"); out.width = w; out.height = h; const og = out.getContext("2d")!; const od = og.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / (w - 1), v = j / (h - 1), z = g * u + hh * v + 1; const sx = (a * u + b * v + x0) / z, sy = (d2 * u + e * v + y0) / z;
    const fx = Math.max(0, Math.min(SW - 1.001, sx)), fy = Math.max(0, Math.min(SH - 1.001, sy)); const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy; const o = (j * w + i) * 4;
    for (let c = 0; c < 4; c++) { const p00 = sd[(iy * SW + ix) * 4 + c], p10 = sd[(iy * SW + ix + 1) * 4 + c], p01 = sd[((iy + 1) * SW + ix) * 4 + c], p11 = sd[((iy + 1) * SW + ix + 1) * 4 + c]; od.data[o + c] = (p00 * (1 - tx) + p10 * tx) * (1 - ty) + (p01 * (1 - tx) + p11 * tx) * ty; }
  }
  og.putImageData(od, 0, 0); return out;
}

/** Two sides of a card or ID, one above the other on one white page. */
export function twoSides(a: HTMLCanvasElement, b: HTMLCanvasElement): HTMLCanvasElement {
  const W = 1240, H = 1754, M = 90; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  const fit = (s: HTMLCanvasElement, y: number, hh: number) => { const k = Math.min((W - 2 * M) / s.width, hh / s.height); const w = s.width * k, h = s.height * k; g.drawImage(s, (W - w) / 2, y + (hh - h) / 2, w, h); g.strokeStyle = "#cfd9d5"; g.strokeRect((W - w) / 2, y + (hh - h) / 2, w, h); };
  const half = (H - 3 * M) / 2; fit(a, M, half); fit(b, M * 2 + half, half); return c;
}
