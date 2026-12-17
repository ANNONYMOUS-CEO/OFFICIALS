/** Crops a drawing to the ink, shrinks it, and returns a transparent PNG. */
export function trimToPng(src: HTMLCanvasElement, maxW = 500, maxH = 200): string {
  const ctx = src.getContext("2d")!;
  const { width: w, height: h } = src;
  const data = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) throw new Error("We could not find a signature. Sign with a dark pen on white paper.");
  const pad = 8;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const scale = Math.min(1, maxW / cw, maxH / ch);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(cw * scale)); out.height = Math.max(1, Math.round(ch * scale));
  const octx = out.getContext("2d")!;
  octx.imageSmoothingQuality = "high";
  octx.drawImage(src, x0, y0, cw, ch, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

/** Turns a photo of a signature on paper into a transparent PNG. */
export function signatureFromPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, 1000 / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const image = ctx.getImageData(0, 0, c.width, c.height);
        const d = image.data;
        const hist = new Array(256).fill(0);
        for (let i = 0; i < d.length; i += 4) hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++;
        const total = d.length / 4;
        let acc = 0, paper = 255;
        for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > total * 0.1) { paper = v; break; } }
        const cutoff = paper * 0.85, range = paper * 0.45;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const a = Math.min(1, Math.max(0, (cutoff - lum) / range));
          d[i] = 20; d[i + 1] = 30; d[i + 2] = 70; d[i + 3] = Math.round(a * 255);
        }
        ctx.putImageData(image, 0, 0);
        URL.revokeObjectURL(url);
        resolve(trimToPng(c));
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file is not a photo")); };
    img.src = url;
  });
}
