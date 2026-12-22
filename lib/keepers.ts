/** Things used again and again (logo, letterhead, signature, stamp), kept on this phone until the person removes them. */
export type KeepKind = "logo" | "letterhead" | "signature" | "stamp" | "passport";
export type Keeper = { src: string; w?: number; h?: number; name?: string };
const KEY = "officials_keepers";
export const KEEP_NAME: Record<KeepKind, string> = { logo: "logo", letterhead: "letterhead", signature: "signature", stamp: "stamp", passport: "passport photo" };
export function readKeepers(): Partial<Record<KeepKind, Keeper>> { try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; } }
export function keep(kind: KeepKind, k: Keeper): void {
  const all = readKeepers(); all[kind] = k;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { throw new Error("This phone has no room left to keep that picture. Remove an old saved item first."); }
}
export function unkeep(kind: KeepKind): void { const all = readKeepers(); delete all[kind]; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ } }
