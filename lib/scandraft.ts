import { idbDel, idbGet, idbPut } from "./idb";
/** Scans in progress are kept on this device, so closing the page or losing signal does not lose them. */
export type DraftPage = { id: string; raw: string; rot: number; trim: { l: number; t: number; r: number; b: number }; quad: [number, number][] | null; filter: string; bright: number; marks?: { id: string; src: string; x: number; y: number; w: number }[] };
export type DraftDoc = { id: string; name: string; pages: DraftPage[] };
export type Draft = { id: string; docs: DraftDoc[]; cur: number; at: number };
const KEY = "current";
export const saveDraft = (docs: DraftDoc[], cur: number) => idbPut<Draft>("scandraft", { id: KEY, docs, cur, at: Date.now() }).catch(() => undefined);
export const loadDraft = async (): Promise<Draft | null> => { try { const d = await idbGet<Draft>("scandraft", KEY); return d && d.docs?.some((x) => x.pages.length) ? d : null; } catch { return null; } };
export const clearDraft = () => idbDel("scandraft", KEY).catch(() => undefined);
