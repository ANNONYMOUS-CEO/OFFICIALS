import { loadScaled, toJpeg } from "./scan";
import { signatureFromPhoto } from "./signature";
import { loadImg, removePaper } from "./layers";
export type Pic = { src: string; w?: number; h?: number };
/** A photo of a letterhead, signature, stamp or logo, made ready to use: paper removed, sized sensibly. */
export async function cleanFor(kind: string, f: File): Promise<Pic> {
  if (kind === "letterhead") { const c = await loadScaled(f, 1600); return { src: toJpeg(c, 1600, 0.85), w: c.width, h: c.height }; }
  const src = kind === "signature" ? await signatureFromPhoto(f) : await removePaper(f);
  try { const im = await loadImg(src); return { src, w: im.naturalWidth, h: im.naturalHeight }; } catch { return { src }; }
}
