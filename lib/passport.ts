export type Look = { zoom: number; x: number; y: number; bg: string; brightness: number; contrast: number; saturation: number };

export function drawPassport(out: HTMLCanvasElement, src: HTMLCanvasElement, W: number, H: number, o: Look) {
  out.width = W; out.height = H;
  const tmp = document.createElement("canvas");
  tmp.width = W; tmp.height = H;
  const t = tmp.getContext("2d", { willReadFrequently: true })!;
  const base = Math.max(W / src.width, H / src.height) * o.zoom;
  const dw = src.width * base, dh = src.height * base;
  const dx = (W - dw) / 2 - o.x * Math.max(0, dw - W) / 2;
  const dy = (H - dh) / 2 - o.y * Math.max(0, dh - H) / 2;
  t.imageSmoothingQuality = "high";
  t.drawImage(src, dx, dy, dw, dh);

  const img = t.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * o.brightness, g = d[i + 1] * o.brightness, b = d[i + 2] * o.brightness;
    r = (r - 128) * o.contrast + 128; g = (g - 128) * o.contrast + 128; b = (b - 128) * o.contrast + 128;
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    d[i] = gray + (r - gray) * o.saturation;
    d[i + 1] = gray + (g - gray) * o.saturation;
    d[i + 2] = gray + (b - gray) * o.saturation;
  }
  t.putImageData(img, 0, 0);

  const ctx = out.getContext("2d")!;
  ctx.fillStyle = o.bg === "none" ? "#ffffff" : o.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(tmp, 0, 0);
}

/** A 6 x 4 inch print sheet at 300 dpi, filled with as many copies as fit. */
export function printSheet(photo: HTMLCanvasElement): HTMLCanvasElement {
  const SW = 1800, SH = 1200, gap = 20;
  const cols = Math.max(1, Math.floor((SW + gap) / (photo.width + gap)));
  const rows = Math.max(1, Math.floor((SH + gap) / (photo.height + gap)));
  const sheet = document.createElement("canvas");
  sheet.width = SW; sheet.height = SH;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, SW, SH);
  const x0 = (SW - (cols * photo.width + (cols - 1) * gap)) / 2;
  const y0 = (SH - (rows * photo.height + (rows - 1) * gap)) / 2;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      ctx.drawImage(photo, x0 + c * (photo.width + gap), y0 + r * (photo.height + gap));
  return sheet;
}
