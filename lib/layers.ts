/** Attachments (logo, signature, stamp) kept aside as layers. They sit on the paper only when ticked, at a place measured in mm from the paper's top left. */
export type LayerKind = "logo" | "signature" | "stamp" | "table" | "pen" | "item";
export type Shape = "none" | "round" | "box";
export type Layer = {
  id: string; kind: LayerKind; name: string;
  orig: string; src: string; nw: number; nh: number; // original picture, picture after the shape is applied, and its pixel size
  on: boolean; z: "back" | "front"; shape: Shape;
  x: number; y: number; w: number; // mm on the paper; height follows the picture
  pg: number; all: boolean; // which page of the document it is on (0 is the first), or on every page
  tdoc?: unknown; // for a table: its cells and settings, so it can be opened and edited again
  placed: boolean; // true once it has been put somewhere (so ticking again keeps the place)
};
export const KIND_NAME: Record<LayerKind, string> = { logo: "Logo", signature: "Signature", stamp: "Stamp", table: "Table", pen: "Handwriting", item: "Picture" };
export const DEFAULT_W: Record<LayerKind, number> = { logo: 28, signature: 42, stamp: 34, table: 170, pen: 60, item: 40 };
export const hOf = (l: Layer) => l.w * (l.nh / (l.nw || 1));

export function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("That picture could not be opened")); i.src = src; });
}

/** Applies a shape by cutting the picture: round or rounded box, filling the shape (centre of the picture). */
export async function shapeImage(orig: string, shape: Shape): Promise<{ src: string; nw: number; nh: number }> {
  const im = await loadImg(orig); const w = im.naturalWidth, h = im.naturalHeight;
  if (shape === "none") return { src: orig, nw: w, nh: h };
  const s = Math.min(w, h, 600); const c = document.createElement("canvas"); c.width = s; c.height = s; const x = c.getContext("2d")!;
  x.beginPath(); if (shape === "round") x.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); else { const r = s * 0.14; x.moveTo(r, 0); x.arcTo(s, 0, s, s, r); x.arcTo(s, s, 0, s, r); x.arcTo(0, s, 0, 0, r); x.arcTo(0, 0, s, 0, r); x.closePath(); }
  x.clip(); const k = Math.max(s / w, s / h); x.drawImage(im, (s - w * k) / 2, (s - h * k) / 2, w * k, h * k);
  return { src: c.toDataURL("image/png"), nw: s, nh: s };
}

/** Takes the paper away from a photo of a stamp or signature but keeps its colours (a blue stamp stays blue). */
export function removePaper(file: File, maxW = 700): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      try {
        const sc = Math.min(1, maxW / img.width); const c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        const ctx = c.getContext("2d", { willReadFrequently: true })!; ctx.drawImage(img, 0, 0, c.width, c.height);
        const im = ctx.getImageData(0, 0, c.width, c.height); const d = im.data;
        // the paper colour: the brightest tenth of the picture
        const hist = new Array(256).fill(0); for (let i = 0; i < d.length; i += 4) hist[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++;
        let acc = 0, paper = 255; const total = d.length / 4; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > total * 0.1) { paper = v; break; } }
        const hi = paper * 0.92, lo = paper * 0.62;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const sat = mx ? (mx - mn) / mx : 0; // coloured ink is kept even when it is light
          const dark = Math.min(1, Math.max(0, (hi - lum) / (hi - lo))); const col = Math.min(1, Math.max(0, (sat - 0.18) / 0.3));
          d[i + 3] = Math.round(Math.max(dark, col) * 255);
        }
        ctx.putImageData(im, 0, 0); URL.revokeObjectURL(url);
        // trim to what is left
        let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) throw new Error("We could not find the mark on that paper. Use a clear photo on white paper.");
        const cw = x1 - x0 + 1, ch = y1 - y0 + 1; const o = document.createElement("canvas"); o.width = cw; o.height = ch; o.getContext("2d")!.drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
        resolve(o.toDataURL("image/png"));
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file is not a photo")); };
    img.src = url;
  });
}

export async function makeLayer(kind: LayerKind, orig: string, name: string): Promise<Layer> {
  const im = await loadImg(orig);
  return { id: "l" + Math.random().toString(36).slice(2, 9), kind, name, orig, src: orig, nw: im.naturalWidth, nh: im.naturalHeight, on: false, z: kind === "logo" ? "front" : "front", shape: "none", x: 20, y: 12, w: DEFAULT_W[kind], pg: 0, all: false, placed: false };
}

export type LogoSpot = "top-left" | "top-middle" | "top-right" | "middle" | "bottom";
export const SPOTS: [LogoSpot | "free", string][] = [["top-left", "Top left"], ["top-middle", "Top middle"], ["top-right", "Top right"], ["middle", "Middle of the page"], ["bottom", "Bottom"], ["free", "Anywhere (drag it)"]];
export function spotXY(l: Layer, s: LogoSpot): { x: number; y: number } {
  const h = hOf(l);
  switch (s) { case "top-left": return { x: 20, y: 10 }; case "top-middle": return { x: (210 - l.w) / 2, y: 10 }; case "top-right": return { x: 210 - 20 - l.w, y: 10 };
    case "middle": return { x: (210 - l.w) / 2, y: (297 - h) / 2 }; default: return { x: (210 - l.w) / 2, y: 297 - h - 14 }; }
}

/** Where the closing words and the signature line are, in mm on the paper. */
export function findAnchors(body: HTMLElement, mmPx: number): { closingBottom: number | null; lineBottom: number | null; lineLeft: number; textLeft: number; lastBottom: number; hasLabel: boolean } {
  const pr = (body.parentElement as HTMLElement).getBoundingClientRect(); const mm = (px: number) => px / mmPx;
  const blocks = Array.from(body.querySelectorAll<HTMLElement>("div,p,li,h1,h2,h3")).filter((e) => !e.querySelector("div,p,li,h1,h2,h3") && !e.closest(".mv,.mvh,.ph") && (e.innerText || "").trim());
  const CLOSE = /^\s*(yours\s+(faithfully|sincerely|truly|obediently)|sincerely|regards|kind regards|best regards|respectfully|with thanks)/i;
  let ci = -1; blocks.forEach((e, i) => { if (CLOSE.test(e.innerText)) ci = i; });
  const last = blocks[blocks.length - 1]; const lastBottom = last ? mm(last.getBoundingClientRect().bottom - pr.top) : 40;
  const left = blocks[0] ? mm(blocks[0].getBoundingClientRect().left - pr.left) : 20;
  if (ci < 0) return { closingBottom: null, lineBottom: null, lineLeft: left, textLeft: left, lastBottom, hasLabel: false };
  const cb = mm(blocks[ci].getBoundingClientRect().bottom - pr.top); let line: HTMLElement | null = null;
  for (let j = ci + 1; j < Math.min(blocks.length, ci + 4); j++) if (/^\s*(signed|signature)\b|_{4,}/i.test(blocks[j].innerText)) { line = blocks[j]; break; }
  if (!line) return { closingBottom: cb, lineBottom: null, lineLeft: left, textLeft: left, lastBottom, hasLabel: false };
  const lr = line.getBoundingClientRect(); const label = /^\s*(signed|signature)\b/i.test(line.innerText);
  return { closingBottom: cb, lineBottom: mm(lr.bottom - pr.top), lineLeft: mm(lr.left - pr.left), textLeft: left, lastBottom, hasLabel: label };
}

/** Puts signature and stamp where they belong. Returns the new x/y for each layer id. */
export function autoFit(layers: Layer[], body: HTMLElement, mmPx: number, curPg = 0): Record<string, { x: number; y: number }> {
  const a = findAnchors(body, mmPx); const out: Record<string, { x: number; y: number }> = {};
  layers.filter((l) => (l.kind === "table" || l.kind === "item") && l.on && l.pg === curPg && !l.placed).forEach((l, i) => { out[l.id] = { x: 20, y: a.lastBottom + 6 + i * 4 }; }); // a table goes under the last line of text
  const sig = layers.find((l) => l.kind === "signature" && l.on && l.pg === curPg); const stamp = layers.find((l) => l.kind === "stamp" && l.on && l.pg === curPg);
  let rowY: number; let sx = a.textLeft;
  if (sig) {
    const h = hOf(sig);
    if (a.lineBottom != null) { rowY = a.lineBottom - h + 0.5; sx = a.lineLeft + (a.hasLabel ? 24 : 0); } // sits on the signature line
    else if (a.closingBottom != null) { rowY = a.closingBottom + 1; sx = a.textLeft; } // straight under Yours faithfully
    else { rowY = a.lastBottom + 6; sx = a.textLeft; }
    out[sig.id] = { x: Math.max(5, sx), y: Math.max(5, rowY) };
  } else rowY = (a.lineBottom ?? a.closingBottom ?? a.lastBottom + 6);
  if (stamp) {
    const h = hOf(stamp); const baseY = sig ? out[sig.id].y : rowY; const nx = sig ? out[sig.id].x + sig.w + 6 : 120;
    out[stamp.id] = { x: Math.min(nx, 210 - 15 - stamp.w), y: Math.max(5, baseY - Math.max(0, (h - hOf(sig || stamp)) / 2)) };
  }
  return out;
}

/** The text on page one should start below a logo that sits at the top. */
export function topReserve(layers: Layer[], pg: number): number {
  let r = 0; for (const l of layers) if (l.on && (l.all || (l.pg ?? 0) === pg) && l.kind === "logo" && l.y < 60 && l.y + hOf(l) < 100) r = Math.max(r, l.y + hOf(l) + 5);
  return r;
}
export const pageOf = (y: number) => Math.max(1, Math.floor(y / 297) + 1);
