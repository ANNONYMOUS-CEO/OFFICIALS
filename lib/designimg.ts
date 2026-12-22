import { api } from "./api";
import { activeSpaceId, loadSpaces } from "./spaces";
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

/** Every Studio design the person can reach: the open account first, then their other accounts (business, company). */
export async function listMyDesigns(): Promise<(DesignRow & { from?: string })[]> {
  let spaces: { id: string; label?: string }[] = [];
  try { const l = await loadSpaces(); if (Array.isArray(l)) spaces = l; } catch { /* fall back to the open one */ }
  const first = activeSpaceId(); const ids = Array.from(new Set([spaces.find((x) => x.id === first)?.id || spaces[0]?.id || first, ...spaces.map((x) => x.id), "personal"]));
  const out: (DesignRow & { from?: string })[] = []; const seen = new Set<string>(); let lastErr: Error | null = null; let reached = false;
  for (const id of ids) {
    try { const rows = await listDesigns(id); reached = true; for (const r of rows) if (!seen.has(r.id)) { seen.add(r.id); out.push({ ...r, from: ids.length > 1 ? spaces.find((x) => x.id === id)?.label : undefined }); } }
    catch (e) { lastErr = e as Error; }
  }
  if (!reached && lastErr) throw lastErr;
  return out;
}
