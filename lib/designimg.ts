import { api } from "./api";
export type DesignRow = { id: string; name: string; size: string; thumb: string | null };
export async function listDesigns(space: string): Promise<DesignRow[]> {
  const r = await api(`/designs?space=${encodeURIComponent(space)}`); return Array.isArray(r) ? r : (r?.designs || r?.items || []);
}
/** Draws page 1 of a saved Studio design as a picture, so it can be used as a letterhead in a document. */
export async function designPicture(id: string): Promise<{ src: string; w: number; h: number; name: string }> {
  const d = await api(`/designs/${id}`); const f = await import("fabric");
  const tmp = document.createElement("canvas"); const t = new f.StaticCanvas(tmp, { width: d.w, height: d.h, backgroundColor: "#ffffff" });
  await t.loadFromJSON(d.pages[0]); t.renderAll(); const src = t.toDataURL({ format: "jpeg", quality: 0.9, multiplier: Math.min(2, 1500 / d.w) }); t.dispose();
  return { src, w: d.w, h: d.h, name: d.name };
}
