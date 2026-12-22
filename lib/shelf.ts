/** The shelf: many saved pictures of one kind (for example one signature or letterhead for each customer), kept on this phone and, if the person wants, in their cloud. The one in "My things" is the main one. */
import { idbAll, idbDel, idbPut } from "./idb";
import { cloudGet, cloudList } from "./cloud";
import { api } from "./api";
export type ShelfItem = { id: string; kind: string; label: string; src: string; w?: number; h?: number; created: number };
const uid = () => "shelf-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export async function listShelf(kind: string): Promise<ShelfItem[]> { try { return (await idbAll<ShelfItem>("shelf")).filter((x) => x.kind === kind).sort((a, b) => b.created - a.created); } catch { return []; } }
export async function addShelf(kind: string, label: string, src: string, w?: number, h?: number): Promise<ShelfItem> {
  const it: ShelfItem = { id: uid(), kind, label: (label.replace(/\s+/g, " ").trim() || "No name").slice(0, 40), src, w, h, created: Date.now() };
  await idbPut("shelf", it); return it;
}
export async function listAllShelf(): Promise<ShelfItem[]> { try { return (await idbAll<ShelfItem>("shelf")).filter((x) => x.label !== "Earlier main one").sort((a, b) => b.created - a.created); } catch { return []; } }
export const deleteShelf = (id: string) => idbDel("shelf", id);
/** Copies a shelf picture to the person's cloud (stored as a small clip, so it counts in the same free space). */
export async function shelfToCloud(it: ShelfItem) { return api(`/cloud/files/clip/${it.id}`, "PUT", { name: `${it.kind}: ${it.label}`, data: JSON.stringify(it) }); }
/** What is on the cloud shelf for this kind. */
export async function cloudShelf(kind: string): Promise<{ id: string; label: string }[]> {
  const l = await cloudList(); return l.items.filter((x) => x.kind === "clip" && x.id.startsWith("shelf-") && x.name.startsWith(kind + ": ")).map((x) => ({ id: x.id, label: x.name.slice(kind.length + 2) }));
}
export async function cloudShelfPull(id: string): Promise<ShelfItem> { const d = (await cloudGet("clip", id)) as ShelfItem; await idbPut("shelf", d); return d; }
