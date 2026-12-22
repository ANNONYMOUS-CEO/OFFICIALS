/** Background remover maths. A "mask" is one number per dot: 255 keep, 0 remove, in between partly. Works on plain arrays, so it is the same on every device. */
export const dist = (d: Uint8ClampedArray, i: number, r: number, g: number, b: number) => { const dr = d[i] - r, dg = d[i + 1] - g, db = d[i + 2] - b; return Math.sqrt(dr * dr + dg * dg + db * db); };

/** Paper-style removal: whatever is as light as the paper goes, ink (dark or coloured) stays. For signatures and stamps photographed on white paper. */
export function paperMask(d: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const n = w * h, a = new Uint8ClampedArray(n); const hist = new Array(256).fill(0);
  for (let i = 0; i < n; i++) hist[Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2])]++;
  let acc = 0, paper = 255; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.1) { paper = v; break; } }
  const hi = paper * 0.92, lo = paper * 0.62;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; const lum = 0.299 * r + 0.587 * g + 0.114 * b; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const sat = mx ? (mx - mn) / mx : 0;
    const dark = Math.min(1, Math.max(0, (hi - lum) / (hi - lo))), col = Math.min(1, Math.max(0, (sat - 0.18) / 0.3)); a[i] = Math.round(Math.max(dark, col) * 255) * (d[i * 4 + 3] / 255);
  }
  return a;
}
/** The colour most of the picture's border has: that is the background. */
export function borderColour(d: Uint8ClampedArray, w: number, h: number): [number, number, number] {
  const cnt = new Map<number, { n: number; r: number; g: number; b: number }>(); const add = (x: number, y: number) => { const i = (y * w + x) * 4; const k = (d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4); const e = cnt.get(k) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += d[i]; e.g += d[i + 1]; e.b += d[i + 2]; cnt.set(k, e); };
  for (let x = 0; x < w; x++) { add(x, 0); add(x, h - 1); } for (let y = 1; y < h - 1; y++) { add(0, y); add(w - 1, y); }
  let best = { n: 0, r: 255, g: 255, b: 255 }; cnt.forEach((e) => { if (e.n > best.n) best = e; }); return [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
}
/** Solid-background removal, like Word's: starting from the edges, take away everything close to the background colour. White or colour inside the logo is kept because it is not reached from the edge. */
export function edgeKeyMask(d: Uint8ClampedArray, w: number, h: number, tol: number): Uint8ClampedArray {
  const a = new Uint8ClampedArray(w * h).fill(255); const [br, bg, bb] = borderColour(d, w, h); const seen = new Uint8Array(w * h); const st = new Int32Array(w * h); let sp = 0;
  const push = (x: number, y: number) => { const p = y * w + x; if (seen[p]) return; if (dist(d, p * 4, br, bg, bb) > tol) return; seen[p] = 1; st[sp++] = p; };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (sp) { const p = st[--sp]; a[p] = 0; const x = p % w, y = (p / w) | 0; if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
  // the dots right next to the removed area that are only a little different get half removed, so the edge is not jagged
  const soft = tol * 1.35; const copy = a.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (copy[p] === 0) continue; if (copy[p - 1] && copy[p + 1] && copy[p - w] && copy[p + w]) continue; const dd = dist(d, p * 4, br, bg, bb); if (dd < soft) a[p] = Math.round(255 * Math.min(1, Math.max(0, (dd - tol) / (soft - tol)))); }
  return a;
}
/** The dots that look like the tapped one. Only the connected part, or everywhere. */
export function wandMask(d: Uint8ClampedArray, w: number, h: number, x: number, y: number, tol: number, contiguous: boolean): Uint8Array {
  const out = new Uint8Array(w * h); const s = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4; const r = d[s], g = d[s + 1], b = d[s + 2];
  if (!contiguous) { for (let p = 0; p < w * h; p++) if (dist(d, p * 4, r, g, b) <= tol) out[p] = 1; return out; }
  const st = new Int32Array(w * h); let sp = 0; const push = (px: number, py: number) => { const p = py * w + px; if (out[p] || dist(d, p * 4, r, g, b) > tol) return; out[p] = 1; st[sp++] = p; }; push(Math.min(w - 1, Math.max(0, x)), Math.min(h - 1, Math.max(0, y)));
  while (sp) { const p = st[--sp]; const px = p % w, py = (p / w) | 0; if (px > 0) push(px - 1, py); if (px < w - 1) push(px + 1, py); if (py > 0) push(px, py - 1); if (py < h - 1) push(px, py + 1); }
  return out;
}
/** Grow (positive) or shrink (negative) the kept area by some dots, then soften the edge. */
export function refineAlpha(a: Uint8ClampedArray, w: number, h: number, grow: number, feather: number): Uint8ClampedArray {
  let cur = a; const pass = (src: Uint8ClampedArray, max: boolean) => { const o = new Uint8ClampedArray(src.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; let v = src[p]; if (x > 0) v = max ? Math.max(v, src[p - 1]) : Math.min(v, src[p - 1]); if (x < w - 1) v = max ? Math.max(v, src[p + 1]) : Math.min(v, src[p + 1]); if (y > 0) v = max ? Math.max(v, src[p - w]) : Math.min(v, src[p - w]); if (y < h - 1) v = max ? Math.max(v, src[p + w]) : Math.min(v, src[p + w]); o[p] = v; } return o; };
  for (let k = 0; k < Math.abs(grow); k++) cur = pass(cur, grow > 0);
  if (feather > 0) { for (let k = 0; k < 2; k++) { const t = new Float32Array(cur.length), o = new Uint8ClampedArray(cur.length); const r = feather;
    for (let y = 0; y < h; y++) { let acc = 0, c = 0; for (let x = -r; x <= r; x++) if (x >= 0 && x < w) { acc += cur[y * w + x]; c++; } for (let x = 0; x < w; x++) { t[y * w + x] = acc / c; const l = x - r, rr = x + r + 1; if (l >= 0) { acc -= cur[y * w + l]; c--; } if (rr < w) { acc += cur[y * w + rr]; c++; } } }
    for (let x = 0; x < w; x++) { let acc = 0, c = 0; for (let y = -r; y <= r; y++) if (y >= 0 && y < h) { acc += t[y * w + x]; c++; } for (let y = 0; y < h; y++) { o[y * w + x] = acc / c; const l = y - r, rr = y + r + 1; if (l >= 0) { acc -= t[l * w + x]; c--; } if (rr < h) { acc += t[rr * w + x]; c++; } } }
    cur = o; } }
  return cur;
}
/** Smooth curve through the tapped points (like a pen or Bezier tool), as a list of drawing steps. */
export function curvePath(pts: [number, number][], close: boolean, round: boolean): { type: "M" | "L" | "C"; v: number[] }[] {
  const o: { type: "M" | "L" | "C"; v: number[] }[] = []; if (!pts.length) return o; o.push({ type: "M", v: [...pts[0]] });
  if (!round || pts.length < 3) { for (let i = 1; i < pts.length; i++) o.push({ type: "L", v: [...pts[i]] }); return o; }
  const n = pts.length; const at = (i: number) => pts[close ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]; const segs = close ? n : n - 1;
  for (let i = 0; i < segs; i++) { const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2); o.push({ type: "C", v: [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]] }); }
  return o;
}
