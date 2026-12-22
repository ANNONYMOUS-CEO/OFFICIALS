/** Small picture-editing helpers for the Studio photo tools. Everything works on a canvas on the device. */
export function floodFill(c: HTMLCanvasElement, x: number, y: number, rgb: [number, number, number], tol = 36) {
  const g = c.getContext("2d")!; const w = c.width, h = c.height; const img = g.getImageData(0, 0, w, h); const d = img.data;
  x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= w || y >= h) return;
  const i0 = (y * w + x) * 4; const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2]; if (Math.abs(tr - rgb[0]) + Math.abs(tg - rgb[1]) + Math.abs(tb - rgb[2]) < 6) return;
  const near = (i: number) => Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) <= tol * 3 / 2 + 6;
  const seen = new Uint8Array(w * h); const stack: number[] = [x, y];
  while (stack.length) {
    let yy = stack.pop()!; const xx = stack.pop()!; let xl = xx; while (xl >= 0 && !seen[yy * w + xl] && near((yy * w + xl) * 4)) xl--; xl++;
    let up = false, dn = false;
    for (let xi = xl; xi < w && !seen[yy * w + xi] && near((yy * w + xi) * 4); xi++) {
      seen[yy * w + xi] = 1; const k = (yy * w + xi) * 4; d[k] = rgb[0]; d[k + 1] = rgb[1]; d[k + 2] = rgb[2]; d[k + 3] = 255;
      if (yy > 0) { const n = (yy - 1) * w + xi; if (!seen[n] && near(n * 4)) { if (!up) { stack.push(xi, yy - 1); up = true; } } else up = false; }
      if (yy < h - 1) { const n = (yy + 1) * w + xi; if (!seen[n] && near(n * 4)) { if (!dn) { stack.push(xi, yy + 1); dn = true; } } else dn = false; }
    }
  }
  g.putImageData(img, 0, 0);
}
export const pixelAt = (c: HTMLCanvasElement, x: number, y: number): [number, number, number] => { const d = c.getContext("2d")!.getImageData(Math.max(0, Math.min(c.width - 1, Math.floor(x))), Math.max(0, Math.min(c.height - 1, Math.floor(y))), 1, 1).data; return [d[0], d[1], d[2]]; };
export const hexOf = (rgb: number[]) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
export const rgbOf = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
