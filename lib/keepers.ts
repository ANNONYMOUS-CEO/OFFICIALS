/** Things used again and again (signature, stamp, letterhead, logo, passport photo and any name I add), kept on this device until the person removes them. */
export type KeepKind = string;
export type Keeper = { src: string; w?: number; h?: number; name?: string };
const KEY = "officials_keepers"; const CKEY = "officials_keep_custom";
export const DEFAULT_KINDS = ["letterhead", "logo", "signature", "stamp", "passport"];
const BASE: Record<string, string> = { logo: "logo", letterhead: "letterhead", signature: "signature", stamp: "stamp", passport: "passport photo" };
export type CustomKind = { id: string; label: string };
export function customKinds(): CustomKind[] { try { const a = JSON.parse(localStorage.getItem(CKEY) || "[]"); return Array.isArray(a) ? a.filter((x) => x && typeof x.id === "string" && typeof x.label === "string") : []; } catch { return []; } }
export function addCustomKind(label: string): string {
  const clean = label.replace(/\s+/g, " ").trim().slice(0, 30); if (!clean) throw new Error("Write a name first.");
  const all = customKinds(); const old = all.find((c) => c.label.toLowerCase() === clean.toLowerCase()) || DEFAULT_KINDS.map((k) => ({ id: k, label: BASE[k] })).find((c) => c.label.toLowerCase() === clean.toLowerCase()); if (old) return old.id;
  const id = "x-" + (clean.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item") + "-" + Math.random().toString(36).slice(2, 5);
  try { localStorage.setItem(CKEY, JSON.stringify([...all, { id, label: clean }])); } catch { throw new Error("This device has no room left."); } return id;
}
export function removeCustomKind(id: string): void { try { localStorage.setItem(CKEY, JSON.stringify(customKinds().filter((c) => c.id !== id))); } catch { /* ignore */ } unkeep(id); }
/** The words used for a kind: the fixed ones, or the name the person gave. */
export const KEEP_NAME: Record<string, string> = new Proxy(BASE, { get: (t, k: string) => t[k] ?? customKinds().find((c) => c.id === k)?.label ?? String(k) });
export const allKinds = (): string[] => [...DEFAULT_KINDS, ...customKinds().map((c) => c.id)];
/** Which kind of picture layer a kept thing becomes on a page. */
export const layerKindOf = (k: string): "logo" | "signature" | "stamp" | "item" => (k === "logo" || k === "signature" || k === "stamp" ? k : "item");
export function readKeepers(): Record<string, Keeper> { try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; } }
export function keep(kind: KeepKind, k: Keeper): void {
  const all = readKeepers(); all[kind] = k;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { throw new Error("This device has no room left to keep that picture. Remove an old saved item first."); }
}
export function unkeep(kind: KeepKind): void { const all = readKeepers(); delete all[kind]; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ } }
