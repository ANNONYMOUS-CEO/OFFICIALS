import { idbAll, idbDel, idbGet, idbPut } from "./idb";

/** A typed document saved in My files. */
export type DocFile = { id: string; name: string; updated: number; words: number; snippet: string; pages: string[]; header: unknown; hdrOn: boolean; layers: unknown[]; title: string };
/** A picture copied from a document or a design, ready to paste into another one. */
export type Clip = { id: string; name: string; src: string; w: number; h: number; from: string; created: number };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const newId = uid;
export const saveDocFile = (d: DocFile) => idbPut("docs", d);
export const getDocFile = (id: string) => idbGet<DocFile>("docs", id);
export const deleteDocFile = (id: string) => idbDel("docs", id);
export async function listDocFiles(): Promise<DocFile[]> { try { return (await idbAll<DocFile>("docs")).sort((a, b) => b.updated - a.updated); } catch { return []; } }

export async function addClip(name: string, src: string, w: number, h: number, from: string): Promise<Clip> { const c: Clip = { id: uid(), name: name.slice(0, 60), src, w, h, from, created: Date.now() }; await idbPut("clips", c); return c; }
export async function listClips(): Promise<Clip[]> { try { return (await idbAll<Clip>("clips")).sort((a, b) => b.created - a.created); } catch { return []; } }
export const deleteClip = (id: string) => idbDel("clips", id);
export const when = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
