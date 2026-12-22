import { api } from "./api";
import type { Clip, DocFile } from "./myfiles";

export type CloudItem = { kind: "doc" | "clip"; id: string; name: string; updated: string; size: number };
export type CloudList = { items: CloudItem[]; used: number; quota: number };
const SYNC = "officials_cloud_sync"; const AUTO = "officials_cloud_auto";
export const signedIn = () => { try { return !!localStorage.getItem("token"); } catch { return false; } };
export const cloudList = (): Promise<CloudList> => api("/cloud/files");
export const cloudDel = (kind: string, id: string) => api(`/cloud/files/${kind}/${id}`, "DELETE");
export const cloudGet = async (kind: "doc" | "clip", id: string) => JSON.parse((await api(`/cloud/files/${kind}/${id}`)).data);
function synced(): Record<string, number> { try { return JSON.parse(localStorage.getItem(SYNC) || "{}"); } catch { return {}; } }
export const syncedAt = (id: string) => synced()[id];
const mark = (id: string, t: number) => { const s = synced(); s[id] = t; try { localStorage.setItem(SYNC, JSON.stringify(s)); } catch { /* fine */ } };
export const autoOn = () => { try { return localStorage.getItem(AUTO) === "1"; } catch { return false; } };
export const setAuto = (on: boolean) => { try { on ? localStorage.setItem(AUTO, "1") : localStorage.removeItem(AUTO); } catch { /* fine */ } };
export async function pushDoc(d: DocFile) { const r = await api(`/cloud/files/doc/${d.id}`, "PUT", { name: d.name, data: JSON.stringify(d) }); mark(d.id, d.updated); return r as { used: number; quota: number }; }
export async function pushClip(c: Clip) { const r = await api(`/cloud/files/clip/${c.id}`, "PUT", { name: c.name, data: JSON.stringify(c) }); mark(c.id, c.created); return r as { used: number; quota: number }; }
export const markPulled = (id: string, t: number) => mark(id, t);
export const mb = (n: number) => (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
