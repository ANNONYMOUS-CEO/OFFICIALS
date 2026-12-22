/** Looks at a letterhead picture (one the person made elsewhere) and finds the empty part of the page, so typed text sits inside it. All values in mm on an A4 sheet. */
export type Area = { top: number; bottom: number; left: number; right: number };
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read the letterhead picture")); i.src = src; });
export async function detectArea(src: string): Promise<Area> {
  const def: Area = { top: 40, bottom: 20, left: 20, right: 20 };
  try {
    const img = await loadImg(src); const W = 300, H = Math.round(W * 297 / 210); const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true })!; x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data; const ink = (px: number, py: number) => { const i = (py * W + px) * 4; return d[i + 3] > 40 && (d[i] + d[i + 1] + d[i + 2]) / 3 < 232; };
    const rowInk = (py: number) => { let n = 0; for (let px = 0; px < W; px++) if (ink(px, py)) n++; return n / W; };
    const mm = H / 297; const gap = Math.round(10 * mm);
    let last = -1, miss = 0; for (let py = 0; py < H * 0.5; py++) { if (rowInk(py) > 0.012) { last = py; miss = 0; } else if (last >= 0 && ++miss > gap) break; }
    let first = H, miss2 = 0; for (let py = H - 1; py > H * 0.5; py--) { if (rowInk(py) > 0.012) { first = py; miss2 = 0; } else if (first < H && ++miss2 > gap) break; }
    const colInk = (px: number) => { let n = 0, tot = 0; for (let py = Math.round(H * 0.25); py < H * 0.75; py++) { tot++; if (ink(px, py)) n++; } return n / tot; };
    let l = -1, m1 = 0; for (let px = 0; px < W * 0.3; px++) { if (colInk(px) > 0.02) { l = px; m1 = 0; } else if (l >= 0 && ++m1 > 12) break; }
    let r = W, m2 = 0; for (let px = W - 1; px > W * 0.7; px--) { if (colInk(px) > 0.02) { r = px; m2 = 0; } else if (r < W && ++m2 > 12) break; }
    // Ink right up to the middle means a full-page background or watermark: keep ordinary margins
    if (last > H * 0.38) last = -1; if (first < H * 0.62) first = H; if (l > W * 0.25) l = -1; if (r < W * 0.75) r = W;
    const clamp = (v: number, a: number, b: number) => Math.round(Math.max(a, Math.min(b, v)));
    return {
      top: last >= 0 ? clamp(last / mm + 8, 20, 120) : def.top,
      bottom: first < H ? clamp((H - first) / mm + 8, 20, 90) : 20,
      left: l >= 0 ? clamp(l / (W / 210) + 8, 20, 60) : 20,
      right: r < W ? clamp((W - r) / (W / 210) + 8, 20, 60) : 20,
    };
  } catch { return def; }
}
