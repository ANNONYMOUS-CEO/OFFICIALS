import { api } from "./api";
import { activeSpaceId } from "./spaces";
export type Mine = { name: string; address: string; phone: string; email: string };
/** The saved details of the account you are in. Only used when the person taps "Use my details"; never filled in by itself. */
export async function loadMine(): Promise<Mine | null> {
  try { const b = await api(`/brand/${encodeURIComponent(activeSpaceId())}`); if (!b || !b.name) return null; return { name: b.name || "", address: b.address || "", phone: b.phone || "", email: b.email || "" }; } catch { return null; }
}
