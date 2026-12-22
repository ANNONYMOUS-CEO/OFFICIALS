import { api } from "./api";
import { clearSpaceState } from "./spaces";

// Logins remembered on this device, so switching between them takes one tap. Stored only on this device or browser.
export type Remembered = { u: string; n: string; t: string };
const KEY = "officials_accounts";
export const ASK = "officials_qs_ask";
export const OPEN = "officials_qs_open";
/** Opens the Quick start sheet from anywhere (the big card on the feed uses this). */
export function openQuickStart() { window.dispatchEvent(new Event("officials:quickstart")); }

export function remembered(): Remembered[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function save(list: Remembered[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 5))); } catch { /* storage blocked */ }
}
export function forgetAccount(username: string) { save(remembered().filter((a) => a.u !== username)); }

/** Remembers the account that is signed in right now. */
export async function rememberCurrent(): Promise<boolean> {
  try {
    const t = localStorage.getItem("token");
    if (!t) return false;
    const me = await api("/me");
    save([{ u: me.username, n: me.profile?.full_name || me.username, t }, ...remembered().filter((a) => a.u !== me.username)]);
    return true;
  } catch { return false; }
}

/** Signs in as a remembered account. False when its saved sign-in has run out. */
export async function switchTo(a: Remembered): Promise<boolean> {
  let prev: string | null = null;
  try { prev = localStorage.getItem("token"); localStorage.setItem("token", a.t); } catch { return false; }
  clearSpaceState();
  try { await api("/me"); return true; }
  catch {
    forgetAccount(a.u);
    try { if (prev) localStorage.setItem("token", prev); else localStorage.removeItem("token"); } catch { /* storage blocked */ }
    return false;
  }
}
/** Call right after a successful sign-in or sign-up: asks the quick start question once. */
export function askQuickStart() { try { localStorage.setItem(ASK, "1"); localStorage.setItem(OPEN, "1"); } catch { /* storage blocked */ } }
