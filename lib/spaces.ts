// One login, many accounts ("spaces"). The list comes from the server; this file remembers which one is open
// and which PINs were entered in this browser session.
export type Space = {
  id: string; kind: "personal" | "business" | "company" | "staff" | "member" | "partner"; label: string; sub: string;
  slug?: string; company_id?: string; link_id?: string; no_pin?: boolean; role?: string; has_pin: boolean; pin_required: boolean;
  details: { display_name?: string; title?: string; phone?: string; email?: string; bio?: string };
};
const ACTIVE = "officials_space";
const TOKENS = "officials_space_tokens"; // sessionStorage: { spaceId: token }, gone when the tab closes

export function activeSpaceId(): string {
  try { return localStorage.getItem(ACTIVE) || "personal"; } catch { return "personal"; }
}
export function setActiveSpaceId(id: string) {
  try { localStorage.setItem(ACTIVE, id); } catch { /* storage blocked */ }
}
export function spaceTokens(): Record<string, string> {
  try { return JSON.parse(sessionStorage.getItem(TOKENS) || "{}"); } catch { return {}; }
}
export function rememberUnlock(id: string, token: string) {
  try { sessionStorage.setItem(TOKENS, JSON.stringify({ ...spaceTokens(), [id]: token })); } catch { /* storage blocked */ }
}
export function clearSpaceState() {
  try { localStorage.removeItem(ACTIVE); sessionStorage.removeItem(TOKENS); } catch { /* storage blocked */ }
}
/** Which space a request belongs to, so the right PIN token is sent with it. */
export function spaceOfPath(path: string): string | null {
  const c = path.match(/^\/companies\/([0-9a-f]{24})(?:[/?]|$)/);
  if (c) return `company:${c[1]}`;
  const b = path.match(/^\/businesses\/([a-z0-9-]+)(?:[/?]|$)/);
  if (b) return `business:${b[1]}`;
  return null;
}
export function homeOf(s: Space): string {
  if (s.kind === "business") return `/business/${s.slug}`;
  if (s.kind === "company" || s.kind === "staff") return `/company/${s.company_id}`;
  if (s.kind === "member" || s.kind === "partner") return `/link/${s.link_id}`;
  return "/account";
}
/** The name of the account itself: your own name for Personal, otherwise the business or company. */
export function shownName(s: Space): string {
  return s.kind === "personal" ? (s.details.display_name || s.label) : s.label;
}
/** How you appear inside that account, e.g. "Bola Adeyemi, Senior Designer". */
export function youAs(s: Space): string {
  const d = s.details;
  return s.kind === "personal" ? "" : [d.display_name, d.title].filter(Boolean).join(", ");
}

let cache: { at: number; list: Space[] } | null = null;
export async function loadSpaces(force = false): Promise<Space[]> {
  const { api } = await import("./api");
  if (!force && cache && Date.now() - cache.at < 60000) return cache.list;
  const r = await api("/spaces");
  cache = { at: Date.now(), list: r.spaces };
  return r.spaces;
}
export function dropSpaceCache() { cache = null; }
export const KIND_ICON: Record<Space["kind"], string> = { personal: "user", business: "store", company: "building", staff: "briefcase", member: "user", partner: "check" };
export function announceSpace() { window.dispatchEvent(new Event("officials:space")); }
