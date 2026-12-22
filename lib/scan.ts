/** Scanner tools that run on the phone itself: nothing is uploaded, so there is no limit, no watermark and no account. */
export type Filter = "original" | "clean" | "bw" | "bright";

export const FILTERS: { id: Filter; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "clean", label: "Clean" },
  { id: "bw", label: "Black & white" },
  { id: "bright", label: "Bright" },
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

export function applyFilter(src: HTMLCanvasElement, f: Filter): HTMLCanvasElement {
  if (f === "original") return src;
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
